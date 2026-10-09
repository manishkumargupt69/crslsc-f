import { inject, Injectable } from '@angular/core';
import { BranchContext, ClientContext, CompanyContext, RoleContext } from './session.models';
import { SessionStore } from './session.store';

/**
 * Session Context Service.
 * Provides unified access to persisted and cross-tab context state,
 * backed by the central SessionStore signal store (AGENTS.md Rule 2).
 */
@Injectable({
  providedIn: 'root',
})
export class SessionContextService {
  private readonly sessionStore = inject(SessionStore);

  // Read-only state signals
  readonly activeCompany = this.sessionStore.activeCompany;
  readonly activeClient = this.sessionStore.activeClient;
  readonly activeBranch = this.sessionStore.activeBranch;
  readonly activeRole = this.sessionStore.activeRole;
  readonly year = this.sessionStore.year;
  readonly language = this.sessionStore.language;
  readonly user = this.sessionStore.user;

  // Context ID convenience accessors
  readonly companyId = this.sessionStore.companyId;
  readonly branchId = this.sessionStore.branchId;
  readonly roleId = this.sessionStore.roleId;

  // Mutations
  setActiveCompany(company: CompanyContext | null): void {
    this.sessionStore.setActiveCompany(company);
  }

  setActiveBranch(branch: BranchContext | null): void {
    this.sessionStore.setActiveBranch(branch);
  }

  setActiveRole(role: RoleContext | null): void {
    this.sessionStore.setActiveRole(role);
  }

  setActiveClient(client: ClientContext | null): void {
    this.sessionStore.setActiveClient(client);
  }

  setYear(year: string | null | undefined): void {
    this.sessionStore.setYear(year);
  }

  setLanguage(language: string | null | undefined): void {
    this.sessionStore.setLanguage(language);
  }
}
