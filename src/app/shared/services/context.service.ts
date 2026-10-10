import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface AppContext {
  moduleName: string;
  componentName: string;
}

@Injectable({
  providedIn: 'root'
})
export class ContextService {
  private contextSubject = new BehaviorSubject<AppContext>({
    moduleName: '',
    componentName: ''
  });

  public context$ = this.contextSubject.asObservable();

  constructor() {
    // Try to restore context from session storage on service initialization
    this.restoreContext();
  }

  setContext(moduleName: string, componentName: string) {
    const context: AppContext = { moduleName, componentName };
    this.contextSubject.next(context);
    
    // Store in session storage for persistence
    sessionStorage.setItem('currentModule', moduleName);
    sessionStorage.setItem('currentComponent', componentName);
  }

  getContext(): AppContext {
    return this.contextSubject.value;
  }

  getModuleName(): string {
    return this.contextSubject.value.moduleName;
  }

  getComponentName(): string {
    return this.contextSubject.value.componentName;
  }

  clearContext() {
    this.contextSubject.next({ moduleName: '', componentName: '' });
    sessionStorage.removeItem('currentModule');
    sessionStorage.removeItem('currentComponent');
  }

  private restoreContext() {
    const moduleName = sessionStorage.getItem('currentModule') || '';
    const componentName = sessionStorage.getItem('currentComponent') || '';
    
    if (moduleName && componentName) {
      this.contextSubject.next({ moduleName, componentName });
    }
  }
} 