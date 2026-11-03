import { Injectable, inject } from '@angular/core';
import { CanDeactivate, CanDeactivateFn, ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { Location } from '@angular/common';

export interface CanComponentDeactivate {
  canDeactivate: () => boolean | Promise<boolean> | Observable<boolean> | UrlTree;
}

@Injectable({
  providedIn: 'root'
})
export class CanDeactivateGuard implements CanDeactivate<CanComponentDeactivate> {
  private location = inject(Location);

  canDeactivate(
    component: CanComponentDeactivate,
    currentRoute: ActivatedRouteSnapshot,
    currentState: RouterStateSnapshot,
    nextState?: RouterStateSnapshot
  ): boolean | Promise<boolean> | Observable<boolean> | UrlTree {
    if (component && typeof component.canDeactivate === 'function') {
      const result = component.canDeactivate();

      if (result instanceof Promise) {
        return result.then((allowed) => {
          if (!allowed && typeof window !== 'undefined') {
            this.location.go(currentState.url);
          }
          return allowed;
        });
      }

      if (result instanceof Observable) {
        return new Observable<boolean>((observer) => {
          result.subscribe({
            next: (allowed) => {
              if (!allowed && typeof window !== 'undefined') {
                this.location.go(currentState.url);
              }
              observer.next(allowed);
            },
            error: (err) => observer.error(err),
            complete: () => observer.complete()
          });
        });
      }

      if (typeof result === 'boolean') {
        if (!result && typeof window !== 'undefined') {
          this.location.go(currentState.url);
        }
        return result;
      }

      return result;
    }
    return true;
  }
}

export const canDeactivateGuard: CanDeactivateFn<CanComponentDeactivate> = (
  component,
  currentRoute,
  currentState,
  nextState
) => {
  const guard = inject(CanDeactivateGuard);
  return guard.canDeactivate(component, currentRoute, currentState, nextState);
};

