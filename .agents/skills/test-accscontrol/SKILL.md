---
name: test-accscontrol
description: Run or extend Accs Control regression tests across the Angular frontend, NestJS backend, and browser workflows. Use for release checks, full-app testing, and targeted regression verification.
---

Run `powershell -NoProfile -File scripts/test-app.ps1` from the frontend root. The runner locates the sibling backend and runs both build and unit test suites. If Karma needs a browser binary, set `CHROME_BIN`.

Read [the test matrix](references/coverage.md) for a browser run or when extending coverage. Use fresh fixtures on a disposable local stack for scenarios that write data. Run independent checks even if one fails. Report verified scenarios, failing assertions, environment blockers, and remaining coverage gaps.
