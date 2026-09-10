import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ApiClientService } from '@/core/api/api-client.service';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ButtonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly apiClient = inject(ApiClientService);

  protected readonly title = signal('CLSRC Frontend');
  protected readonly isClientReady = signal(!!this.apiClient);
}
