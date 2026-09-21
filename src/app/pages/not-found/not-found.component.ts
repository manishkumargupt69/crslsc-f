import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@/core/i18n';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [ButtonModule, TranslatePipe],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {
  private readonly router = inject(Router);

  navigateHome(): void {
    void this.router.navigate(['/dashboard']);
  }
}
