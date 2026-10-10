import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class FormAccessGuard implements CanActivate {

  constructor(private router: Router) { }

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    // Check if navigation has extras info (coming from list component)
    const navigation = this.router.getCurrentNavigation();

    if (navigation?.extras?.info) {
      // Navigation came from list component with proper data
      return true;
    }

    // Direct access detected - redirect to list view instead of dashboard
    const urlTree = this.router.parseUrl(state.url);
    const primaryGroup = urlTree.root.children['primary'];
    
    if (primaryGroup && primaryGroup.segments.length > 1) {
      // Remove the last segment to get the list view path
      const segments = primaryGroup.segments.slice(0, -1);
      const listPath = '/' + segments.map(s => s.path).join('/');
      this.router.navigate([listPath]);
    } else {
      this.router.navigate(['/dashboards']);
    }
    return false;
  }
} 