import { inject, Injectable } from '@angular/core';
import { NavigationExtras, Router } from '@angular/router';
import { MessageService } from 'primeng/api';

interface SidebarNavigationRetryOptions {
    label?: string;
    maxAttempts?: number;
    recoveryUrl?: string | null;
}

@Injectable({
    providedIn: 'root'
})
export class SidebarNavigationRetryService {
    private readonly router = inject(Router);
    private readonly messageService = inject(MessageService);

    private readonly defaultMaxAttempts = 10;
    private readonly attemptTimeoutMs = 2000;
    private readonly retryDelayMs = 500;
    private readonly offlineRetryDelayMs = 2000;
    private readonly routeSettleTimeoutMs = 1500;
    private readonly routeSettlePollMs = 100;
    private readonly recoveryStorageKey = 'sidebar-lazy-route-recovery';
    private readonly recoveryWindowMs = 60_000;
    private readonly maxAutoReloadsPerRoute = 1;
    private readonly earlyRecoveryAttempt = 2;
    private readonly cacheBustQueryParam = 'lazyRetry';

    private latestRequestId = 0;

    constructor() {
        this.clearStaleRecoveryState();
    }

    async navigate(commands: readonly unknown[], extras: NavigationExtras = {}, options: SidebarNavigationRetryOptions = {}): Promise<boolean> {
        const requestId = ++this.latestRequestId;
        const maxAttempts = options.maxAttempts ?? this.defaultMaxAttempts;
        const targetUrl = this.getTargetUrl(commands, extras, options.recoveryUrl ?? null);

        if (this.isCurrentUrl(targetUrl)) {
            return true;
        }

        let lastError: unknown = null;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            if (requestId !== this.latestRequestId) {
                return false;
            }

            if (this.isCurrentUrl(targetUrl)) {
                return true;
            }

            try {
                const didNavigate = await this.navigateOnce(targetUrl);
                if (didNavigate || this.isCurrentUrl(targetUrl)) {
                    return true;
                }

                lastError = new Error('Navigation returned false before route activation.');
            } catch (error) {
                lastError = error;

                if (this.isCurrentUrl(targetUrl) || (await this.waitForRouteActivation(targetUrl, requestId))) {
                    return true;
                }
            }

            if (
                attempt >= this.earlyRecoveryAttempt &&
                this.tryRecoverWithReload(targetUrl, options.label || 'the selected page', this.getErrorText(lastError))
            ) {
                return false;
            }

            if (attempt < maxAttempts) {
                this.logRetryAttempt(targetUrl, attempt, maxAttempts, lastError);
                await this.waitBeforeRetry(lastError, requestId, targetUrl);
            }
        }

        if (this.isCurrentUrl(targetUrl)) {
            return true;
        }

        const pageLabel = options.label || 'the selected page';
        const errorText = this.getErrorText(lastError);

        if (this.tryRecoverWithReload(targetUrl, pageLabel, errorText)) {
            return false;
        }

        const errorMessage = this.buildErrorMessage(lastError, pageLabel, maxAttempts);
        this.messageService.add({
            severity: 'error',
            summary: errorMessage.summary,
            detail: errorMessage.detail
        });

        console.error('Sidebar navigation failed after retries:', {
            commands,
            extras,
            maxAttempts,
            lastError
        });

        return false;
    }

    private buildErrorMessage(lastError: unknown, pageLabel: string, maxAttempts: number): { summary: string; detail: string } {
        const message = this.getErrorText(lastError);

        if (this.isNotFoundError(message)) {
            return {
                summary: 'Page not found',
                detail: `${pageLabel} could not be opened because the page or route was not found after ${maxAttempts} attempts.`
            };
        }

        if (this.isNetworkError(message)) {
            return {
                summary: 'Network error',
                detail: `${pageLabel} could not be loaded because of a network or lazy-load download issue after ${maxAttempts} attempts. Please check your connection and try again.`
            };
        }

        return {
            summary: 'Page load failed',
            detail: `Unable to open ${pageLabel} after ${maxAttempts} attempts. Please try again.`
        };
    }

    private navigateOnce(targetUrl: string): Promise<boolean> {
        return Promise.race([
            this.router.navigateByUrl(targetUrl),
            new Promise<boolean>((_, reject) => {
                setTimeout(() => reject(new Error(`Navigation timed out after ${this.attemptTimeoutMs}ms.`)), this.attemptTimeoutMs);
            })
        ]);
    }

    private delay(ms: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, ms);
        });
    }

    private async waitBeforeRetry(lastError: unknown, requestId: number, targetUrl: string): Promise<void> {
        const errorText = this.getErrorText(lastError);

        if (this.isNetworkError(errorText) && typeof navigator !== 'undefined' && !navigator.onLine) {
            const reconnected = await Promise.race([
                this.waitForOnline(requestId),
                this.delay(this.offlineRetryDelayMs).then(() => false)
            ]);

            if (reconnected) {
                await this.delay(this.retryDelayMs);
                return;
            }
        }

        if (errorText.includes('timed out') && await this.waitForRouteActivation(targetUrl, requestId)) {
            return;
        }

        await this.delay(this.retryDelayMs);
    }

    private getErrorText(error: unknown): string {
        if (typeof error === 'string') {
            return error.toLowerCase();
        }

        if (error instanceof Error) {
            return error.message.toLowerCase();
        }

        return '';
    }

    private isNetworkError(message: string): boolean {
        const networkIndicators = [
            'loading chunk',
            'failed to fetch dynamically imported module',
            'fetch',
            'networkerror',
            'network error',
            'err_internet_disconnected',
            'err_network_changed',
            'err_connection_reset',
            'chunkloaderror'
        ];

        return networkIndicators.some((indicator) => message.includes(indicator));
    }

    private isLazyLoadRecoveryCandidate(message: string): boolean {
        const recoveryIndicators = [
            'loading chunk',
            'failed to fetch dynamically imported module',
            'chunkloaderror',
            'timed out'
        ];

        return recoveryIndicators.some((indicator) => message.includes(indicator));
    }

    private isNotFoundError(message: string): boolean {
        const notFoundIndicators = [
            'cannot match any routes',
            'not found',
            '404'
        ];

        return notFoundIndicators.some((indicator) => message.includes(indicator));
    }

    private async waitForOnline(requestId: number): Promise<boolean> {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') {
            return false;
        }

        if (navigator.onLine) {
            return true;
        }

        return new Promise<boolean>((resolve) => {
            const handleOnline = () => {
                cleanup();
                resolve(true);
            };

            const cleanup = () => {
                window.removeEventListener('online', handleOnline);
            };

            window.addEventListener('online', handleOnline, { once: true });

            if (requestId !== this.latestRequestId) {
                cleanup();
                resolve(false);
            }
        });
    }

    private async waitForRouteActivation(targetUrl: string, requestId: number): Promise<boolean> {
        if (typeof window === 'undefined') {
            return false;
        }

        const startedAt = Date.now();

        while (Date.now() - startedAt < this.routeSettleTimeoutMs) {
            if (requestId !== this.latestRequestId) {
                return false;
            }

            if (this.isCurrentUrl(targetUrl)) {
                return true;
            }

            await this.delay(this.routeSettlePollMs);
        }

        return this.isCurrentUrl(targetUrl);
    }

    private tryRecoverWithReload(targetUrl: string, pageLabel: string, errorText: string): boolean {
        if (!this.isLazyLoadRecoveryCandidate(errorText)) {
            return false;
        }

        const currentState = this.getRecoveryState();
        const now = Date.now();
        const isSameRecentRoute = currentState?.targetUrl === targetUrl && now - currentState.timestamp < this.recoveryWindowMs;
        const nextCount = isSameRecentRoute ? currentState.count + 1 : 1;

        if (nextCount > this.maxAutoReloadsPerRoute) {
            return false;
        }

        this.setRecoveryState({
            targetUrl,
            timestamp: now,
            count: nextCount
        });

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Waiting for network',
                detail: `${pageLabel} will reopen automatically when the connection is restored.`
            });

            if (typeof window !== 'undefined') {
                window.addEventListener('online', () => this.reloadToTarget(targetUrl), { once: true });
            }

            return true;
        }

        this.messageService.add({
            severity: 'info',
            summary: 'Recovering page',
            detail: `${pageLabel} is being reopened to recover the interrupted lazy load.`
        });

        this.reloadToTarget(targetUrl);
        return true;
    }

    private reloadToTarget(targetUrl: string): void {
        if (typeof window === 'undefined') {
            return;
        }

        setTimeout(() => {
            window.location.assign(this.toAbsoluteBrowserUrl(this.withCacheBust(targetUrl)));
        }, 150);
    }

    private clearStaleRecoveryState(): void {
        if (typeof window === 'undefined') {
            return;
        }

        const state = this.getRecoveryState();
        if (!state) {
            return;
        }

        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const isExpired = Date.now() - state.timestamp > this.recoveryWindowMs;
        const isRecoveredTarget = this.normalizeComparableUrl(currentUrl) === this.normalizeComparableUrl(state.targetUrl);

        if (isExpired || isRecoveredTarget) {
            sessionStorage.removeItem(this.recoveryStorageKey);
        }
    }

    private getRecoveryState(): { targetUrl: string; timestamp: number; count: number } | null {
        if (typeof sessionStorage === 'undefined') {
            return null;
        }

        const rawState = sessionStorage.getItem(this.recoveryStorageKey);
        if (!rawState) {
            return null;
        }

        try {
            return JSON.parse(rawState) as { targetUrl: string; timestamp: number; count: number };
        } catch {
            sessionStorage.removeItem(this.recoveryStorageKey);
            return null;
        }
    }

    private setRecoveryState(state: { targetUrl: string; timestamp: number; count: number }): void {
        if (typeof sessionStorage === 'undefined') {
            return;
        }

        sessionStorage.setItem(this.recoveryStorageKey, JSON.stringify(state));
    }

    private getTargetUrl(commands: readonly unknown[], extras: NavigationExtras, recoveryUrl: string | null): string {
        const normalizedRecoveryUrl = this.normalizeTargetUrl(recoveryUrl ?? '');
        if (normalizedRecoveryUrl !== '/') {
            return normalizedRecoveryUrl;
        }

        const commandPath = this.extractPathFromCommands(commands);
        if (commandPath) {
            return this.applyNavigationExtras(commandPath, extras);
        }

        const urlTree = this.router.createUrlTree([...commands], {
            fragment: extras.fragment,
            queryParams: extras.queryParams,
            queryParamsHandling: extras.queryParamsHandling,
            preserveFragment: extras.preserveFragment
        });

        return this.normalizeTargetUrl(this.router.serializeUrl(urlTree));
    }

    private extractPathFromCommands(commands: readonly unknown[]): string | null {
        for (const command of commands) {
            if (typeof command === 'string') {
                const trimmedCommand = command.trim();
                if (!trimmedCommand) {
                    continue;
                }

                if (/^https?:\/\//i.test(trimmedCommand)) {
                    return trimmedCommand;
                }

                return this.normalizeTargetUrl(trimmedCommand);
            }

            if (typeof command === 'number') {
                return this.normalizeTargetUrl(String(command));
            }
        }

        return null;
    }

    private applyNavigationExtras(path: string, extras: NavigationExtras): string {
        const normalizedPath = this.normalizeTargetUrl(path);
        const queryString = this.toQueryString(extras.queryParams);
        const fragment = extras.fragment ? `#${encodeURIComponent(extras.fragment)}` : '';

        return `${normalizedPath}${queryString}${fragment}`;
    }

    private toQueryString(queryParams: NavigationExtras['queryParams']): string {
        if (!queryParams) {
            return '';
        }

        const searchParams = new URLSearchParams();

        Object.entries(queryParams).forEach(([key, value]) => {
            if (value === null || value === undefined) {
                return;
            }

            if (Array.isArray(value)) {
                value.forEach((item) => {
                    if (item !== null && item !== undefined) {
                        searchParams.append(key, String(item));
                    }
                });
                return;
            }

            searchParams.set(key, String(value));
        });

        const serialized = searchParams.toString();
        return serialized ? `?${serialized}` : '';
    }

    private isCurrentUrl(targetUrl: string): boolean {
        if (typeof window === 'undefined') {
            return false;
        }

        return this.normalizeComparableUrl(window.location.pathname + window.location.search + window.location.hash) === this.normalizeComparableUrl(targetUrl);
    }

    private normalizeTargetUrl(targetUrl: string): string {
        if (!targetUrl) {
            return '/';
        }

        if (/^https?:\/\//i.test(targetUrl)) {
            return targetUrl;
        }

        return targetUrl.startsWith('/') ? targetUrl : `/${targetUrl}`;
    }

    private normalizeComparableUrl(targetUrl: string): string {
        const normalizedTargetUrl = this.normalizeTargetUrl(targetUrl);

        if (/^https?:\/\//i.test(normalizedTargetUrl)) {
            const parsedUrl = new URL(normalizedTargetUrl);
            return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}` || '/';
        }

        return normalizedTargetUrl;
    }

    private toAbsoluteBrowserUrl(targetUrl: string): string {
        const normalizedTargetUrl = this.normalizeTargetUrl(targetUrl);
        return new URL(normalizedTargetUrl, window.location.origin).toString();
    }

    private withCacheBust(targetUrl: string): string {
        const absoluteUrl = new URL(this.toAbsoluteBrowserUrl(targetUrl));

        if (!absoluteUrl.searchParams.has(this.cacheBustQueryParam)) {
            absoluteUrl.searchParams.set(this.cacheBustQueryParam, Date.now().toString());
        }

        return `${absoluteUrl.pathname}${absoluteUrl.search}${absoluteUrl.hash}`;
    }

    private logRetryAttempt(targetUrl: string, attempt: number, maxAttempts: number, lastError: unknown): void {
        console.info('Sidebar navigation retry attempt:', {
            targetUrl,
            nextAttempt: attempt + 1,
            maxAttempts,
            lastError: this.getErrorText(lastError)
        });
    }
}
