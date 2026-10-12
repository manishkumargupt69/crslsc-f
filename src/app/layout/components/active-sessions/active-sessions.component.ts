import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, inject } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '@/pages/auth/auth.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';

interface ActiveSessionApiResponse {
    status?: string;
    message?: string;
    data?: unknown;
}

interface ActiveSessionViewModel {
    id: string;
    device: string;
    platform: string;
    loginSource: string;
    timestamp: string;
    expiresAt: string;
    ipAddress: string;
    lastActivityAt: string;
    current: boolean;
}

@Component({
    selector: 'app-active-sessions',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    templateUrl: './active-sessions.component.html',
    styleUrl: './active-sessions.component.scss'
})
export class ActiveSessionsComponent {
    private readonly auth = inject(AuthService);
    private readonly router = inject(Router);
    private readonly utilityService = inject(UtilityService);
    private readonly translation = inject(TranslationService);

    @Output() closePanel = new EventEmitter<void>();

    sessions: ActiveSessionViewModel[] = [];
    selectedSessionIds = new Set<string>();
    loading = false;
    logoutAllLoading = false;
    loggingOutSessionId: string | null = null;
    loadedOnce = false;

    loadSessions(force = false): void {
        if (this.loading || (this.loadedOnce && !force)) {
            return;
        }

        this.fetchSessions();
    }

    refreshSessions(): void {
        this.fetchSessions();
    }

    toggleSelectAll(checked: boolean): void {
        if (!checked) {
            this.selectedSessionIds.clear();
            return;
        }

        this.selectedSessionIds = new Set(this.sessions.map((session) => session.id));
    }

    toggleSessionSelection(sessionId: string, checked: boolean): void {
        if (!sessionId) {
            return;
        }

        if (checked) {
            this.selectedSessionIds.add(sessionId);
            return;
        }

        this.selectedSessionIds.delete(sessionId);
    }

    isSelected(sessionId: string): boolean {
        return this.selectedSessionIds.has(sessionId);
    }

    areAllSessionsSelected(): boolean {
        return this.sessions.length > 0 && this.selectedSessionIds.size === this.sessions.length;
    }

    canLogoutAll(): boolean {
        return this.sessions.length > 0 && this.areAllSessionsSelected() && !this.loading && !this.logoutAllLoading && !this.loggingOutSessionId;
    }

    logoutSession(session: ActiveSessionViewModel): void {
        if (!session.id || this.loggingOutSessionId || this.logoutAllLoading) {
            return;
        }

        this.loggingOutSessionId = session.id;
        this.auth.logoutSession(session.id).subscribe({
            next: (response: ActiveSessionApiResponse) => {
                this.utilityService.showSuccess(
                    response?.message || this.translation.translate('common.sessionLoggedOut', 'Session logged out successfully.')
                );

                if (session.current) {
                    this.auth.removeToken();
                    this.closePanel.emit();
                    this.router.navigate(['auth/login']);
                    return;
                }

                this.selectedSessionIds.delete(session.id);
                this.fetchSessions();
            },
            error: (error) => {
                
            }
        });
    }

    logoutAllSessions(): void {
        if (!this.sessions.length) {
            this.utilityService.showWarn(this.translation.translate('navbar.noActiveSessions', 'No active sessions found.'));
            return;
        }

        if (!this.areAllSessionsSelected()) {
            this.utilityService.showWarn(this.translation.translate('common.selectAllSessionsLogout', 'Select all active sessions to logout all.'));
            return;
        }

        this.logoutAllLoading = true;
        this.auth.logoutAllSessions().pipe(
            finalize(() => {
                this.logoutAllLoading = false;
            })
        ).subscribe({
            next: (response: ActiveSessionApiResponse) => {
                this.utilityService.showSuccess(
                    response?.message || this.translation.translate('common.allSessionsLoggedOut', 'All sessions logged out successfully.')
                );
                this.selectedSessionIds.clear();
                this.closePanel.emit();
                this.auth.removeToken();
                this.router.navigate(['auth/login']);
            },
            error: (error) => {
                
            }
        });
    }

    private fetchSessions(): void {
        this.loading = true;
        this.auth.getActiveSessions().pipe(
            finalize(() => {
                this.loading = false;
                this.loadedOnce = true;
            })
        ).subscribe({
            next: (response: ActiveSessionApiResponse) => {
                const rawSessions = this.extractSessions(response?.data);
                this.sessions = rawSessions
                    .map((item, index) => this.normalizeSession(item, index))
                    .filter((session) => !!session.id);

                this.syncSelection();
            },
            error: (error) => {
                this.sessions = [];
                this.selectedSessionIds.clear();
            }
        });
    }

    private extractSessions(data: unknown): Record<string, unknown>[] {
        if (Array.isArray(data)) {
            return data as Record<string, unknown>[];
        }

        if (data && typeof data === 'object') {
            const container = data as Record<string, unknown>;
            const collection = container['sessions'] ?? container['data'] ?? container['rows'] ?? container['items'];

            if (Array.isArray(collection)) {
                return collection as Record<string, unknown>[];
            }
        }

        return [];
    }

    private normalizeSession(item: Record<string, unknown>, index: number): ActiveSessionViewModel {
        const id = this.pickString(item, ['id', 'sessionId', '_id', 'sessionID', 'sid']);
        const current = this.pickBoolean(item, ['isCurrentSession', 'isCurrent', 'current', 'currentSession']);

        return {
            id,
            device: this.pickString(item, ['device']) || `Session ${index + 1}`,
            platform: this.pickString(item, ['platform']),
            loginSource: this.pickString(item, ['loginSource']),
            timestamp: this.formatDateTime(this.pickString(item, ['timestamp'])),
            expiresAt: this.formatDateTime(this.pickString(item, ['expiresAt'])),
            ipAddress: this.pickString(item, ['ipAddress', 'ip']),
            lastActivityAt: this.formatDateTime(this.pickString(item, ['lastActivityAt', 'lastActiveAt'])),
            current,
        };
    }

    private syncSelection(): void {
        const activeIds = new Set(this.sessions.map((session) => session.id));
        this.selectedSessionIds = new Set(
            Array.from(this.selectedSessionIds).filter((sessionId) => activeIds.has(sessionId))
        );
    }

    private pickString(source: Record<string, unknown>, keys: string[]): string {
        for (const key of keys) {
            const value = source[key];
            if (typeof value === 'string' && value.trim()) {
                return value.trim();
            }
        }

        return '';
    }

    private pickBoolean(source: Record<string, unknown>, keys: string[]): boolean {
        for (const key of keys) {
            const value = source[key];
            if (typeof value === 'boolean') {
                return value;
            }
            if (typeof value === 'string') {
                const normalized = value.trim().toLowerCase();
                if (normalized === 'true') {
                    return true;
                }
                if (normalized === 'false') {
                    return false;
                }
            }
        }

        return false;
    }

    private formatDateTime(value: string): string {
        const parsedDate = new Date(value);
        if (Number.isNaN(parsedDate.getTime())) {
            return value;
        }

        return parsedDate.toLocaleString();
    }

    tr(key: string, fallback?: string): string {
        return this.translation.translate(key, fallback ?? key);
    }
}
