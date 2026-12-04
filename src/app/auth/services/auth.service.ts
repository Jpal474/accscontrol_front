import { HttpClient } from '@angular/common/http';
import {
  inject,
  Injectable,
  signal,
  computed,
  PLATFORM_ID,
} from '@angular/core';
import { environment } from '../../../environments/environment.development';
import {
  ChangePasswordCredentials,
  LoginCredentials,
  LoginApiResponse,
  User,
} from '../interfaces/login.interface';
import { Observable, finalize, from, map, switchMap } from 'rxjs';
import { ApiStandardResponse } from '../../shared/interfaces/api-response.interface';
import { isPlatformBrowser } from '@angular/common';
import { RoutesService } from '../../shared/services/routes.service';
import { StorageService } from '../../shared/services/storage.service';
import { SelectedStoreService } from '../../shared/services/selected-store.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly routesService = inject(RoutesService);
  private readonly base = `${environment.apiUrl}auth`;
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly storageService = inject(StorageService);
  private readonly selectedStoreService = inject(SelectedStoreService);

  private readonly TOKEN_KEY = 'auth_token';
  private readonly PASSWORD_CHANGE_KEY = 'must_change_password';
  private readonly USER_KEY = 'auth_user';
  private readonly PERMISSIONS_KEY = 'user_permissions';

  private readonly _token = signal<string | null>(null);
  private readonly _currentUser = signal<any | null>(null);

  private readonly _permissions = signal<string[]>(this.getStoredPermissions());

  private readonly _mustChangePassword = signal(false);
  readonly mustChangePassword = this._mustChangePassword.asReadonly();
  readonly isPlatformAdmin = computed(() =>
    this._currentUser()?.globalRole?.trim().toLowerCase() === 'platform admin'
    || this._permissions().includes('manage_platform_admins'),
  );
  readonly token = this._token.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly permissions = this._permissions.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token());
  readonly busy = signal(false);

  readonly sessionRestored = this.cargarSesionAlIniciar();
  readonly isStoreOwner = computed(() => {
    const user: User | null = this.currentUser();
    return user?.globalRole?.trim().toLowerCase() === 'owner'
      || user?.stores?.some(store => store.role?.trim().toLowerCase() === 'owner') === true;
  });

  private async cargarSesionAlIniciar() {
    if (!this.isBrowser) return;

    try {
      // 1. Token síncrono
      const storedToken = sessionStorage.getItem(this.TOKEN_KEY);
      if (storedToken) {
        this._token.set(storedToken);
        this._mustChangePassword.set(sessionStorage.getItem(this.PASSWORD_CHANGE_KEY) === 'true');
      }

      // 2. Usuario cifrado (único que requiere asincronía)
      await this.storageService.getItem<User>(this.USER_KEY).then((storedUser) => {
        if (storedUser && storedToken && this._token() === storedToken) {
          this.syncSelectedStore(storedUser);
          this._currentUser.set(storedUser);
        }
      });
    } catch (error) {
      console.error('Error al cargar la sesión:', error);
      this.logout();
    }
  }

  public login(
    loginCredentials: LoginCredentials,
  ): Observable<ApiStandardResponse<LoginApiResponse>> {
    this.busy.set(true);

    return this.http
      .post<
        ApiStandardResponse<LoginApiResponse>
      >(`${this.base}/signin`, loginCredentials)
      .pipe(
        switchMap((response) => {
          const { access_token, user } = response.data;
          return from(this.guardarSesion(access_token, user)).pipe(
            map(() => response),
          );
        }),
        finalize(() => {
          this.busy.set(false);
        }),
      );
  }

  changePassword(credentials: ChangePasswordCredentials): Observable<ApiStandardResponse<LoginApiResponse>> {
    return this.http.post<ApiStandardResponse<LoginApiResponse>>(`${this.base}/change-password`, credentials)
      .pipe(switchMap(response => from(
        this.guardarSesion(response.data.access_token, response.data.user, false),
      ).pipe(map(() => response))));
  }

  requirePasswordChange(): void {
    this.setPasswordChangeRequired(true);
  }

  private setPasswordChangeRequired(required: boolean): void {
    this._mustChangePassword.set(required);
    if (this.isBrowser) {
      if (required) sessionStorage.setItem(this.PASSWORD_CHANGE_KEY, 'true');
      else sessionStorage.removeItem(this.PASSWORD_CHANGE_KEY);
    }
  }

  private async guardarSesion(token: string, user: User, resetStore = true) {
    if (resetStore) this.selectedStoreService.setSelectedStore(null);
    this.setPasswordChangeRequired(user.mustChangePassword === true);
    const permissions = user.permissions || [];

    if (this.isBrowser) {
      // Guardado síncrono inmediato (sin esperas ni promesas para permisos y token)
      sessionStorage.setItem(this.TOKEN_KEY, token);
      sessionStorage.setItem(this.PERMISSIONS_KEY, JSON.stringify(permissions));

      // El usuario se queda cifrado en segundo plano si lo deseas
      await this.storageService.setItem(this.USER_KEY, user);
    }

    this.syncSelectedStore(user);
    this._token.set(token);
    this._currentUser.set(user);
    this._permissions.set(permissions);
  }

  public async logout() {
    this.selectedStoreService.setSelectedStore(null);
    if (this.isBrowser) {
      sessionStorage.removeItem(this.TOKEN_KEY);
      sessionStorage.removeItem(this.PERMISSIONS_KEY);
      this.storageService.removeItem(this.USER_KEY);
    }
    this._token.set(null);
    this.setPasswordChangeRequired(false);
    this._currentUser.set(null);
    this._permissions.set([]);

    await this.routesService.redirectTo(
      this.routesService.routes.public.login,
      true,
    );
  }

  public hasPermission(permission: string): boolean {
    return this._permissions().includes(permission);
  }

  private syncSelectedStore(user: User): void {
    const storeIds = [...new Set((user.stores || []).flatMap(store => store.storeId ? [store.storeId] : []))];
    if (storeIds.length === 1) {
      this.selectedStoreService.setSelectedStore(storeIds[0]);
      return;
    }

    const selectedId = this.selectedStoreService.selectedStoreId();
    if (!user.globalRole && selectedId && !storeIds.includes(selectedId)) {
      this.selectedStoreService.setSelectedStore(null);
    }
  }

  private getStoredPermissions(): string[] {
    try {
      if (!this.isBrowser) return [];
      const stored = sessionStorage.getItem(this.PERMISSIONS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error('Error al leer permisos planos', e);
      return [];
    }
  }
}
