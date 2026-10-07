import { inject, Injectable } from '@angular/core';
import * as CryptoJS from 'crypto-js';
import { SessionStore } from '@/core/session';

/**
 * Common Functions & Client-Ownership Helper Service.
 * Matches TMS frontend CommonFunctionService contract:
 * - Enforces canEditByClientId checks before initiating edit operations.
 * - Enforces isCurrentUserClientAdmin for sensitive operations like admin password reset.
 * - Provides getSecretKey AES-CBC encryption matching backend decryption specs.
 */
@Injectable({
  providedIn: 'root',
})
export class CommonFunctionService {
  private readonly sessionStore = inject(SessionStore);

  /**
   * Verifies if the active user is permitted to edit a record with the specified clientId.
   * If clientId is not present, or the active user is an admin/super-admin, editing is permitted.
   */
  canEditByClientId(selectedClientId?: string | number | null): boolean {
    if (selectedClientId === undefined || selectedClientId === null || selectedClientId === '') {
      return true;
    }

    const roleName = (this.sessionStore.roleName() || '').toLowerCase();
    if (roleName.includes('admin') || roleName.includes('super')) {
      return true;
    }

    const currentClientId = this.sessionStore.clientId();
    if (!currentClientId) {
      return true;
    }

    return String(currentClientId) === String(selectedClientId);
  }

  /**
   * Returns current user client ID from session.
   */
  getCurrentUserClientId(): number | null {
    const id = this.sessionStore.clientId();
    return id !== null && id !== undefined ? Number(id) : null;
  }

  /**
   * Determines if the active user has Super Admin authority.
   */
  isSuperAdmin(): boolean {
    const user = this.sessionStore.user();
    if (user?.['isSuperAdmin'] === true) {
      return true;
    }
    const role = (this.sessionStore.roleName() || '').trim().toLowerCase();
    return role === 'super admin' || role === 'superadmin';
  }

  /**
   * Determines if the active user is a Client Admin, Super Admin, or System Admin.
   */
  isCurrentUserClientAdmin(): boolean {
    const user = this.sessionStore.user();
    if (!user) return false;

    if (
      user['isSuperAdmin'] === true ||
      user['isAdmin'] === true ||
      user['isClientAdmin'] === true
    ) {
      return true;
    }

    const roleName = (this.sessionStore.roleName() || '').toLowerCase();
    return (
      roleName.includes('client admin') ||
      roleName.includes('super') ||
      roleName.includes('admin')
    );
  }

  /**
   * Encrypts plaintext password using AES-CBC with PKCS7 padding matching TMS backend.
   * Returns ciphertext and IV in Base64 string format.
   */
  getSecretKey(secretKey: string, password: string): { password: string; ivBase64: string } {
    const keyStr = secretKey || 'b5c721820ba59d6aca1f67b708b61452';
    const key = CryptoJS.enc.Utf8.parse(keyStr.padEnd(32, '0'));
    const iv = CryptoJS.lib.WordArray.random(16);
    const encrypted = CryptoJS.AES.encrypt(password, key, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });
    return {
      password: CryptoJS.enc.Base64.stringify(encrypted.ciphertext),
      ivBase64: CryptoJS.enc.Base64.stringify(iv),
    };
  }
}
