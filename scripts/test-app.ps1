param([string]$BackendPath, [switch]$Browser, [switch]$Api)

$ErrorActionPreference = 'Stop'
$frontend = Split-Path -Parent $PSScriptRoot
if (-not $BackendPath) {
    $BackendPath = Join-Path (Split-Path -Parent $frontend) 'accscontrol_back'
}
$backend = (Resolve-Path -LiteralPath $BackendPath).Path
$results = [ordered]@{}

function Invoke-Check([string]$Name, [string]$Directory, [string[]]$Arguments) {
    Write-Host "`n$Name"
    Push-Location -LiteralPath $Directory
    try {
        & npm.cmd @Arguments
        $results[$Name] = $LASTEXITCODE
    } finally {
        Pop-Location
    }
}

Invoke-Check 'Angular unit tests' $frontend @('test', '--', '--watch=false', '--browsers=ChromeHeadless')
Invoke-Check 'NestJS unit tests' $backend @('test')
Invoke-Check 'Angular build' $frontend @('run', 'build')
Invoke-Check 'NestJS build' $backend @('run', 'build')
if ($Api) {
    $required = @('PG_PORT', 'PG_USERNAME', 'PG_PASSWORD', 'PG_DBNAME', 'JWT_SECRET')
    $missing = $required.Where({ -not [Environment]::GetEnvironmentVariable($_) })
    if ($env:PG_HOST -notin @('127.0.0.1', 'localhost') -or $missing.Count) {
        Write-Host 'NestJS HTTP tests require explicit local test PostgreSQL and JWT settings.'
        $results['NestJS HTTP tests (blocked)'] = 1
    } else {
        Invoke-Check 'NestJS HTTP tests' $backend @('run', 'test:e2e')
    }
}
if ($Browser) {
    Invoke-Check 'Browser journeys' $frontend @('run', 'test:browser')
}

$results.GetEnumerator() | Format-Table Name, Value -AutoSize
if ($results.Values.Where({ $_ -ne 0 }).Count -gt 0) { exit 1 }
