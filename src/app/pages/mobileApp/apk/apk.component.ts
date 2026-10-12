import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UtilityService } from '@/layout/service/utility.service';

interface ApkOption {
  key: string;
  label: string;
  filename: string;
}

@Component({
  selector: 'app-apk',
  imports: [CommonModule],
  templateUrl: './apk.component.html',
  styleUrl: './apk.component.scss'
})
export class ApkComponent {
  private utilityService = inject(UtilityService);

  downloadingKey: string | null = null;

  apkOptions: ApkOption[] = [
    { key: 'logimind',   label: 'Logimind',         filename: 'logimind.apk'         },
    { key: 'staging',    label: 'APML Staging',      filename: 'apml-staging.apk'     },
    { key: 'production', label: 'APML Production',   filename: 'apml-production.apk'  }
  ];

  downloadApp(option: ApkOption): void {
    this.downloadingKey = option.key;
    this.utilityService.downloadApkFile(option.key, option.filename);
    this.utilityService.showSuccess(`Downloading ${option.label}... Check your downloads folder.`, 'OK');
    setTimeout(() => this.downloadingKey = null, 3000);
  }

  isDownloading(key: string): boolean {
    return this.downloadingKey === key;
  }
}