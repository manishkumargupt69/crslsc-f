import { Injectable, inject, signal, Signal } from '@angular/core';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { SessionFacade } from '@/core/session/session.facade';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ProjectNameService {
  private masterDataService = inject(MasterDataService);
  private sessionFacade = inject(SessionFacade);
  private readonly STORAGE_KEY = 'projectName';
  private readonly DEFAULT_PROJECT_NAME = 'LOGIMIND';
  private hasAttemptedReloadFetch = false;

  // Signal for reactive project name
  private projectNameSignal = signal<string>(this.getFromStorage() || this.DEFAULT_PROJECT_NAME);
  public projectName: Signal<string> = this.projectNameSignal.asReadonly();

  // Loading state signal (optional, for UI feedback)
  private loadingSignal = signal<boolean>(false);
  public isLoading: Signal<boolean> = this.loadingSignal.asReadonly();

  constructor() {
    const storedName = this.getFromStorage();
    if (storedName) {
      this.projectNameSignal.set(storedName);
    }
  }

  
  private getFromStorage(): string {
    try {
      return localStorage.getItem(this.STORAGE_KEY) || '';
    } catch (error) {
      console.error('Error reading from localStorage:', error);
      return '';
    }
  }

  
  setProjectName(name: string): void {
    try {
      const projectName = name && name.trim() ? name : this.DEFAULT_PROJECT_NAME;
      localStorage.setItem(this.STORAGE_KEY, projectName);
      this.projectNameSignal.set(projectName);
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  }

  
  getCurrentProjectName(): string {
    return this.projectNameSignal();
  }

  
  clearProjectName(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      this.projectNameSignal.set(this.DEFAULT_PROJECT_NAME);
    } catch (error) {
      console.error('Error clearing localStorage:', error);
    }
  }

  async ensureProjectNameLoaded(): Promise<string> {
    const storedName = this.getFromStorage();

    if (storedName) {
      this.projectNameSignal.set(storedName);
      return storedName;
    }

    const loginResponseName = this.getProjectNameFromLoginInfo();
    if (loginResponseName) {
      this.setProjectName(loginResponseName);
      return loginResponseName;
    }

    return this.loadProjectName();
  }

  async ensureProjectNameOnReload(isReload: boolean, isAuthenticated: boolean): Promise<string> {
    const storedName = this.getFromStorage();

    if (storedName) {
      this.projectNameSignal.set(storedName);
      return storedName;
    }

    const loginResponseName = this.getProjectNameFromLoginInfo();
    if (loginResponseName) {
      this.setProjectName(loginResponseName);
      return loginResponseName;
    }

    if (!isReload || !isAuthenticated || this.loadingSignal() || this.hasAttemptedReloadFetch) {
      return this.projectNameSignal();
    }

    this.hasAttemptedReloadFetch = true;
    return this.loadProjectName();
  }

  async loadProjectName(): Promise<string> {
    const loginResponseName = this.getProjectNameFromLoginInfo();
    if (loginResponseName) {
      this.setProjectName(loginResponseName);
      return loginResponseName;
    }

    this.loadingSignal.set(true);
    
    const payload = { 
      filters: { codeType: 'WebsiteName' }, 
      sortBy: "createdAt", 
      sortOrder: "desc" 
    };

    try {
      // Convert Observable to Promise
      const response = await firstValueFrom(
        this.masterDataService.getQuickCode(payload)
      );

      const name = response?.data?.data?.[0]?.codeValue;
      const projectName = name && name.trim() ? name.trim() : '';

      if (projectName) {
        this.setProjectName(projectName);
      } else {
        this.clearProjectName();
      }
      
      this.loadingSignal.set(false);
      return projectName || this.DEFAULT_PROJECT_NAME;
      
    } catch (error) {
      console.error('Error loading project name:', error);
      this.clearProjectName();
      this.loadingSignal.set(false);
      return this.DEFAULT_PROJECT_NAME;
    }
  }

  hasProjectName(): boolean {
    return !!this.getFromStorage();
  }

  updateProjectNameFromLoginInfo(loginInfo: unknown): string {
    const websiteName = this.extractProjectName(loginInfo);

    if (websiteName) {
      this.setProjectName(websiteName);
      return websiteName;
    }

    return this.getCurrentProjectName();
  }

  private getProjectNameFromLoginInfo(): string {
    return this.extractProjectName(this.sessionFacade.getLoginInfo()) || '';
  }

  private extractProjectName(loginInfo: unknown): string {
    const typedLoginInfo = loginInfo as {
      websiteName?: string | null;
      userData?: {
        websiteName?: string | null;
      } | null;
    } | null;

    const websiteName = typedLoginInfo?.websiteName || typedLoginInfo?.userData?.websiteName || '';
    return websiteName.trim();
  }
}
