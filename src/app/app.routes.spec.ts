import { routes } from './app.routes';
import { authGuard, guestGuard } from '@/core/guards';
import { AppLayoutComponent } from './layout';

describe('AppRoutes Configuration', () => {
  it('should define public home landing route at path: ""', () => {
    const homeRoute = routes.find((r) => r.path === '' && r.pathMatch === 'full');
    expect(homeRoute).toBeDefined();
    expect(homeRoute?.loadComponent).toBeDefined();
  });

  it('should define public auth routes with guestGuard', () => {
    const loginRoute = routes.find((r) => r.path === 'auth/login');
    expect(loginRoute).toBeDefined();
    expect(loginRoute?.canActivate).toContain(guestGuard);

    const authRedirect = routes.find((r) => r.path === 'auth');
    expect(authRedirect?.redirectTo).toBe('auth/login');
    expect(authRedirect?.pathMatch).toBe('full');
  });

  it('should define protected shell route with authGuard and AppLayoutComponent', () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    expect(shellRoute).toBeDefined();
    expect(shellRoute?.component).toBe(AppLayoutComponent);
    expect(shellRoute?.canActivate).toContain(authGuard);
  });

  it('should configure dashboard route with title and breadcrumb', () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const dashboardRoute = shellRoute?.children?.find((r) => r.path === 'dashboard');
    expect(dashboardRoute).toBeDefined();
    expect(dashboardRoute?.loadComponent).toBeDefined();
    expect(dashboardRoute?.data?.['title']).toBe('navbar.dashboard');
    expect(dashboardRoute?.data?.['breadcrumb']).toBe('navbar.dashboard');
  });

  it('should lazily load masters/quick-codes routes', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const quickCodesRoute = shellRoute?.children?.find(
      (r) => r.path === 'masters/quick-codes',
    );
    expect(quickCodesRoute).toBeDefined();
    expect(quickCodesRoute?.loadChildren).toBeDefined();

    if (quickCodesRoute?.loadChildren) {
      const loaded = await (quickCodesRoute.loadChildren as () => Promise<any>)();
      expect(loaded).toBeDefined();
      expect(Array.isArray(loaded)).toBe(true);
    }
  });

  it('should lazily load masters/clients routes', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const clientsRoute = shellRoute?.children?.find(
      (r) => r.path === 'masters/clients',
    );
    expect(clientsRoute).toBeDefined();
    expect(clientsRoute?.loadChildren).toBeDefined();

    if (clientsRoute?.loadChildren) {
      const loaded = await (clientsRoute.loadChildren as () => Promise<any>)();
      expect(loaded).toBeDefined();
      expect(Array.isArray(loaded)).toBe(true);
    }
  });

  it('should lazily load masters/branches routes', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const branchesRoute = shellRoute?.children?.find(
      (r) => r.path === 'masters/branches',
    );
    expect(branchesRoute).toBeDefined();
    expect(branchesRoute?.loadChildren).toBeDefined();

    if (branchesRoute?.loadChildren) {
      const loaded = await (branchesRoute.loadChildren as () => Promise<any>)();
      expect(loaded).toBeDefined();
      expect(Array.isArray(loaded)).toBe(true);
    }
  });

  it('should lazily load settings/roles routes', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const rolesRoute = shellRoute?.children?.find(
      (r) => r.path === 'settings/roles',
    );
    expect(rolesRoute).toBeDefined();
    expect(rolesRoute?.loadChildren).toBeDefined();

    if (rolesRoute?.loadChildren) {
      const loaded = await (rolesRoute.loadChildren as () => Promise<any>)();
      expect(loaded).toBeDefined();
      expect(Array.isArray(loaded)).toBe(true);
    }
  });

  it('should lazily load settings/users routes', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const usersRoute = shellRoute?.children?.find(
      (r) => r.path === 'settings/users',
    );
    expect(usersRoute).toBeDefined();
    expect(usersRoute?.loadChildren).toBeDefined();

    if (usersRoute?.loadChildren) {
      const loaded = await (usersRoute.loadChildren as () => Promise<any>)();
      expect(loaded).toBeDefined();
      expect(Array.isArray(loaded)).toBe(true);
    }
  });

  it('should configure not-found 404 route', async () => {
    const shellRoute = routes.find((r) => r.component === AppLayoutComponent);
    const notFoundRoute = shellRoute?.children?.find((r) => r.path === 'not-found');
    expect(notFoundRoute).toBeDefined();
    expect(notFoundRoute?.loadComponent).toBeDefined();
    expect(notFoundRoute?.data?.['title']).toBe('errorMessages.pageNotFound');

    if (notFoundRoute?.loadComponent) {
      const comp = await (notFoundRoute.loadComponent as () => Promise<any>)();
      expect(comp).toBeDefined();
    }
  });

  it('should configure wildcard route to redirect to not-found', () => {
    const wildcardRoute = routes.find((r) => r.path === '**');
    expect(wildcardRoute).toBeDefined();
    expect(wildcardRoute?.redirectTo).toBe('not-found');
  });
});
