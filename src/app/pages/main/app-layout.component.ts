import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbComponent } from '@/shared/components/breadcrumb/breadcrumb.component';
import { FooterComponent } from '@/shared/components/footer/footer.component';
import { SidebarComponent } from '@/shared/components/sidebar/sidebar.component';
import { TopbarComponent } from '@/shared/components/topbar/topbar.component';
import { LayoutService } from './layout.service';

/**
 * Main Application Shell Layout Component.
 * Integrates Topbar, Sidebar, Breadcrumbs, Main Router Outlet, Footer,
 * and global root PrimeNG singletons (<p-toast>, <p-confirmdialog> per AGENTS.md Rule 9).
 */
@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    ToastModule,
    ConfirmDialogModule,
    TopbarComponent,
    SidebarComponent,
    BreadcrumbComponent,
    FooterComponent,
  ],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayoutComponent {
  readonly layoutService = inject(LayoutService);

  readonly isSidebarOpen = computed(() => this.layoutService.sidebarOpen());
}
