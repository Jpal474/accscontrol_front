import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoutesService } from '../shared/services/routes.service';
import { AuthService } from './services/auth.service';

export const permissionsGuard: CanActivateFn = async (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const navigation = inject(RoutesService);
  const paths = navigation.routes.public;

  if (!auth.isAuthenticated()) {
    const requested = router.parseUrl(state.url);
    if (requested.fragment && /^[a-f0-9]{64}$/.test(requested.fragment)
      && state.url.startsWith(navigation.routes.app.recoverySettings + '#')) {
      return router.createUrlTree([paths.login], { fragment: requested.fragment });
    }
    return route.data['public'] === true || router.parseUrl(paths.login);
  }

  if (auth.mustChangePassword()) {
    return route.data['passwordChange'] === true || router.parseUrl(paths.changePassword);
  }

  if (route.data['passwordChange']) {
    return router.parseUrl(navigation.homeFor(auth.permissions()));
  }

  if (route.data['storeOperationsOnly'] && auth.isPlatformAdmin()) return router.parseUrl(navigation.routes.app.start);

  const storeAccess = route.data['storeAccess'];
  if (storeAccess) {
    await auth.sessionRestored;
    const allowed = auth.isStoreOwner() || (storeAccess === 'list' && auth.isPlatformAdmin());
    if (!allowed) return router.parseUrl(navigation.routes.app.start);
  }

  const required: readonly string[] = route.data['permissions'] ?? [];
  return !required.length || required.some(permission => auth.hasPermission(permission))
    || router.parseUrl(navigation.routes.app.start);
};
