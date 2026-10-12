import { Injectable, OnDestroy } from '@angular/core';
import { Subject, Observable, BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ScannerService implements OnDestroy {
  private scanSubject = new Subject<string>();
  private deviceAttachedSubject = new BehaviorSubject<boolean>(false);
  private buffer = '';
  private isScanning = false;
  // Increased to 500ms to allow manual keyboard testing. For strict scanner-only, use 50-100ms.
  private readonly TIMEOUT_MS = 5000;
  private lastKeyTime = 0;
  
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
    this.buffer = '';
    this.lastKeyTime = 0;
    // Use capture phase to catch before other inputs
    window.addEventListener('keydown', this.keydownListener, true);
  }

  stop(): void {
    if (!this.isScanning) return;
    this.isScanning = false;
    this.buffer = '';
    window.removeEventListener('keydown', this.keydownListener, true);
  }

  isActive(): boolean {
    return this.isScanning;
  }

  getScanObservable(): Observable<string> {
    return this.scanSubject.asObservable();
  }

  private onKeydown(e: KeyboardEvent): void {
    // Ignore modifier keys
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;

    const currentTime = new Date().getTime();
    const timeDiff = currentTime - this.lastKeyTime;

    if (e.key === 'Enter') {
      if (this.buffer.length > 0) {
        // Emit the buffered scan
        this.scanSubject.next(this.buffer);
        this.buffer = '';
        this.lastKeyTime = 0;
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (this.lastKeyTime === 0 || timeDiff < this.TIMEOUT_MS) {
      if (e.key.length === 1) { // Normal character
        this.buffer += e.key;
        this.lastKeyTime = currentTime;
      }
    } else {
      // Too slow, probably human typing
      if (e.key.length === 1) {
        this.buffer = e.key;
        this.lastKeyTime = currentTime;
      } else {
        this.buffer = '';
        this.lastKeyTime = 0;
      }
    }
  }

  ngOnDestroy(): void {
    this.stop();
    this.scanSubject.complete();
  }
}
