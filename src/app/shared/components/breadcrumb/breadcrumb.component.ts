import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
} from '@angular/router';
import { filter } from 'rxjs';
import { TranslatePipe } from '@/core/i18n';
import { BreadcrumbItem } from '@/pages/main/layout.models';

/**
 * Dynamic Breadcrumb Navigation Component.
 * Resolves translated breadcrumb items from active route data.
 */
@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  templateUrl: './breadcrumb.component.html',
  styleUrl: './breadcrumb.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreadcrumbComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly breadcrumbs = signal<BreadcrumbItem[]>([]);

  ngOnInit(): void {
    this.updateBreadcrumbs();

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.updateBreadcrumbs();
      });
  }

  private updateBreadcrumbs(): void {
    const items: BreadcrumbItem[] = [];
    this.collectRouteBreadcrumbs(this.activatedRoute.root, '', items);
    this.breadcrumbs.set(items);
  }

  private collectRouteBreadcrumbs(
    route: ActivatedRoute,
    urlPrefix: string,
    breadcrumbs: BreadcrumbItem[],
  ): void {
    const children = route.children;
    if (!children || children.length === 0) {
      return;
    }

    for (const child of children) {
      const routeURL: string = child.snapshot.url
        .map((segment) => segment.path)
        .join('/');

      let nextPrefix = urlPrefix;
      if (routeURL) {
        nextPrefix = `${urlPrefix}/${routeURL}`;
      }

      const breadcrumbKey =
        child.snapshot.data['breadcrumb'] || child.snapshot.data['title'];

      if (breadcrumbKey) {
        breadcrumbs.push({
          labelKey: breadcrumbKey,
          routerLink: nextPrefix || '/',
        });
      }

      this.collectRouteBreadcrumbs(child, nextPrefix, breadcrumbs);
    }
  }
}
