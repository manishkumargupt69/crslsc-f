import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { environment } from 'src/environment/environment';

@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private doc = inject(DOCUMENT);

  download(blob: Blob, filename: string): void {
    try {
      const url = URL.createObjectURL(blob);
      const a = this.doc.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      this.doc.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      throw new Error('Unable to download the generated file.');
    }
  }

  downloadFromUrl(fileUrl: string, filename?: string): void {
    if (!fileUrl) return;
    try {
      const baseUrl = environment.baseUrls.api.replace(/\/$/, '');
      const fullUrl = /^https?:\/\//i.test(fileUrl)
        ? fileUrl
        : baseUrl + (fileUrl.startsWith('/') ? fileUrl : '/' + fileUrl);

      const link = this.doc.createElement('a');
      link.href = fullUrl;
      link.download = filename || '';
      link.target = '_blank';
      this.doc.body.appendChild(link);
      link.click();
      this.doc.body.removeChild(link);
    } catch {
      throw new Error('Unable to download the generated file.');
    }
  }
}
