import { Injectable, OnDestroy, signal } from '@angular/core';
import { Subject, Observable, BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ScannerService implements OnDestroy {
  private scanSubject = new Subject<string>();
  private deviceAttachedSubject = new BehaviorSubject<boolean>(false);
  private bufferSubject = new BehaviorSubject<string>('');
  readonly currentBuffer = signal<string>('');
  private buffer = '';
  private isScanning = false;
  // Increased to 5000ms to allow manual keyboard testing. For strict scanner-only, use 50-100ms.
  private readonly TIMEOUT_MS = 5000;
  private lastKeyTime = 0;
  private timeoutTimer: any = null;
  
  private keydownListener: (e: KeyboardEvent) => void;

  constructor() {
    this.keydownListener = this.onKeydown.bind(this);
    this.initDeviceTracking();
  }

  private async initDeviceTracking() {
    if ('hid' in navigator) {
      const navHid = (navigator as any).hid;
      try {
        const devices = await navHid.getDevices();
        this.deviceAttachedSubject.next(devices.length > 0);
      } catch (e) {
        console.error('Error getting HID devices', e);
      }

      navHid.addEventListener('connect', () => {
        this.deviceAttachedSubject.next(true);
      });
      navHid.addEventListener('disconnect', async () => {
        try {
          const devices = await navHid.getDevices();
          this.deviceAttachedSubject.next(devices.length > 0);
        } catch (e) {
          this.deviceAttachedSubject.next(false);
        }
      });
    } else {
      // Fallback: assume attached if WebHID is not supported
      this.deviceAttachedSubject.next(true);
    }
  }

  async requestScannerPermission(): Promise<boolean> {
    if ('hid' in navigator) {
      try {
        // Request any HID device
        const devices = await (navigator as any).hid.requestDevice({ filters: [] });
        if (devices && devices.length > 0) {
          this.deviceAttachedSubject.next(true);
          return true;
        }
      } catch (e) {
        console.error('Permission denied or error', e);
      }
    }
    return false;
  }

  async disconnectScanner(): Promise<void> {
    if ('hid' in navigator) {
      try {
        const navHid = (navigator as any).hid;
        const devices = await navHid.getDevices();
        for (const device of devices) {
          if (typeof device.forget === 'function') {
            await device.forget();
          } else if (typeof device.close === 'function') {
            await device.close();
          }
        }
        this.deviceAttachedSubject.next(false);
      } catch (e) {
        console.error('Error disconnecting scanner', e);
      }
    }
  }

  getDeviceAttachedObservable(): Observable<boolean> {
    return this.deviceAttachedSubject.asObservable();
  }

  start(): void {
    if (this.isScanning) return;
    this.isScanning = true;
    this.clearBuffer();
    // Use capture phase to catch before other inputs
    window.addEventListener('keydown', this.keydownListener, true);
  }

  stop(): void {
    if (!this.isScanning) return;
    this.isScanning = false;
    this.clearBuffer();
    window.removeEventListener('keydown', this.keydownListener, true);
  }

  isActive(): boolean {
    return this.isScanning;
  }

  getScanObservable(): Observable<string> {
    return this.scanSubject.asObservable();
  }

  getBufferObservable(): Observable<string> {
    return this.bufferSubject.asObservable();
  }

  private onKeydown(e: KeyboardEvent): void {
    // Ignore modifier keys
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;

    const currentTime = new Date().getTime();
    const timeDiff = currentTime - this.lastKeyTime;

    if (e.key === 'Enter') {
      if (this.buffer.length > 0) {
        const scannedVal = this.buffer;
        this.clearBuffer();
        this.scanSubject.next(scannedVal);
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (e.key === 'Backspace') {
      if (this.buffer.length > 0) {
        this.buffer = this.buffer.slice(0, -1);
        this.lastKeyTime = currentTime;
        this.updateBuffer();
        this.resetTimeoutTimer();
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (e.key === 'Escape') {
      if (this.buffer.length > 0) {
        this.clearBuffer();
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (this.lastKeyTime === 0 || timeDiff < this.TIMEOUT_MS) {
      if (e.key.length === 1) { // Normal character
        this.buffer += e.key;
        this.lastKeyTime = currentTime;
        this.updateBuffer();
        this.resetTimeoutTimer();
      }
    } else {
      // Too slow, probably human typing
      if (e.key.length === 1) {
        this.buffer = e.key;
        this.lastKeyTime = currentTime;
        this.updateBuffer();
        this.resetTimeoutTimer();
      } else {
        this.clearBuffer();
      }
    }
  }

  private updateBuffer(): void {
    this.currentBuffer.set(this.buffer);
    this.bufferSubject.next(this.buffer);
  }

  private clearBuffer(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
    this.buffer = '';
    this.lastKeyTime = 0;
    this.updateBuffer();
  }

  private resetTimeoutTimer(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
    }
    this.timeoutTimer = setTimeout(() => {
      this.clearBuffer();
    }, this.TIMEOUT_MS);
  }

  ngOnDestroy(): void {
    this.stop();
    this.scanSubject.complete();
    this.deviceAttachedSubject.complete();
    this.bufferSubject.complete();
  }
}
