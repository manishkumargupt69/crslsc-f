import { DatePipe, NgClass, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { environment } from 'src/environment/environment';
import { OperationService } from '../../operation.service';
import {
  AssessmentAuditor,
  AssessmentDetail,
  AssessmentParameter,
  AuditorCard,
  ParameterRow,
  StatusFilter,
  TagSeverity
} from './assessment-summary.model';

/** Relations requested along with the assessment. */
const DETAIL_QUERY = {
  include: {
    service: { select: { id: true, nameCode: true } },
    subService: { select: { id: true, name: true } },
    demandedBy: { select: { id: true, companyName: true } },
    assesmentOf: { select: { id: true, companyName: true } },
    domain: { select: { id: true, codeValue: true } },
    geoType: { select: { id: true, codeValue: true } },
    auditors: {
      include: {
        auditor: { select: { id: true, name: true, nameCode: true, email: true, mobile: true, role: true } }
      }
    },
    parameters: { include: { mainParameter: { select: { codeValue: true } } } }
  }
};

@Component({
  selector: 'app-assessment-summary',
  standalone: true,
  imports: [
    DatePipe,
    NgClass,
    NgTemplateOutlet,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    ProgressSpinnerModule,
    TableModule,
    TagModule,
    TooltipModule
  ],
  templateUrl: './assessment-summary.component.html',
  styleUrl: './assessment-summary.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AssessmentSummaryComponent {
  private readonly operationService = inject(OperationService);
  private readonly utilityService = inject(UtilityService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly visible = model<boolean>(false);
  readonly assessmentId = input<string | null>(null);

  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly assessment = signal<AssessmentDetail | null>(null);
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly searchText = signal('');
  /** Index of the first row on the current table page. */
  readonly firstRow = signal(0);

  readonly parameters = computed<ParameterRow[]>(() => {
    const list = this.assessment()?.parameters;
    return Array.isArray(list) ? list.map((p) => this.toParameterRow(p)) : [];
  });

  readonly auditors = computed<AuditorCard[]>(() => {
    const list = this.assessment()?.auditors;
    return Array.isArray(list) ? list.map((a) => this.toAuditorCard(a)) : [];
  });

  readonly totalParameters = computed(() => this.parameters().length);
  readonly auditedCount = computed(() => this.parameters().filter((p) => p.isAudited).length);
  readonly pendingCount = computed(() => this.totalParameters() - this.auditedCount());

  readonly completionPercent = computed(() => {
    const total = this.totalParameters();
    return total ? Math.round((this.auditedCount() / total) * 100) : 0;
  });

  readonly ratedParameters = computed(() => this.parameters().filter((p) => p.ratingValue !== null));

  readonly averageRating = computed<number | null>(() => {
    const rated = this.ratedParameters();
    if (!rated.length) {
      return null;
    }
    const sum = rated.reduce((acc, p) => acc + (p.ratingValue ?? 0), 0);
    return Math.round((sum / rated.length) * 10) / 10;
  });

  readonly totalDocuments = computed(() =>
    this.parameters().reduce((acc, p) => acc + p.documentLinks.length, 0)
  );

  readonly filterButtons = computed(() => [
    {
      key: 'ALL' as const,
      label: `${this.t('label.all', 'All')} (${this.totalParameters()})`,
      severity: undefined
    },
    {
      key: 'AUDITED' as const,
      label: `${this.t('label.auditedParameters', 'Audited')} (${this.auditedCount()})`,
      severity: 'success' as const
    },
    {
      key: 'PENDING' as const,
      label: `${this.t('label.pendingParameters', 'Pending')} (${this.pendingCount()})`,
      severity: 'warn' as const
    }
  ]);

  readonly filteredParameters = computed<ParameterRow[]>(() => {
    const filter = this.statusFilter();
    const query = this.searchText().trim().toLowerCase();

    return this.parameters().filter(
      (p) =>
        (filter === 'ALL' || p.isAudited === (filter === 'AUDITED')) &&
        (!query || p.searchText.includes(query))
    );
  });

  constructor() {
    // Load when the dialog opens or the id changes. switchMap cancels any request
    // still in flight, including when the dialog is closed.
    toObservable(computed(() => (this.visible() ? this.assessmentId() : null)))
      .pipe(
        switchMap((id) => (id ? this.loadAssessment(id) : EMPTY)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((detail) => {
        this.loading.set(false);
        this.assessment.set(detail);
        this.loadFailed.set(!detail);
      });
  }

  closeDialog(): void {
    this.visible.set(false);
  }

  setStatusFilter(filter: StatusFilter): void {
    this.statusFilter.set(filter);
    this.firstRow.set(0);
  }

  setSearchText(text: string): void {
    this.searchText.set(text);
    this.firstRow.set(0);
  }

  getStatusSeverity(status?: string): TagSeverity {
    switch ((status || '').toLowerCase()) {
      case 'audited':
      case 'completed':
        return 'success';
      case 'in progress':
        return 'info';
      case 'pending':
        return 'warn';
      default:
        return 'secondary';
    }
  }

  /** Accepts "yyyy-MM-dd HH:mm:ss" as well as ISO strings. */
  toDateValue(val?: string | null): string | null {
    if (!val) {
      return null;
    }
    return val.includes(' ') && !val.includes('T') ? val.replace(' ', 'T') : val;
  }

  /** Scrolls a long cell sideways, and lets the page scroll once the cell reaches either end. */
  onCellWheel(event: WheelEvent): void {
    const el = event.currentTarget as HTMLElement;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const canScroll =
      (event.deltaY > 0 && el.scrollLeft < maxScroll - 1) || (event.deltaY < 0 && el.scrollLeft > 0);

    if (canScroll) {
      el.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }

  private loadAssessment(id: string): Observable<AssessmentDetail | null> {
    return of(id).pipe(
      tap(() => this.resetState()),
      switchMap(() => this.operationService.getAssesmentRequestDetail(id, DETAIL_QUERY)),
      map((res: any): AssessmentDetail | null => res?.data?.data || res?.data || null),
      catchError((err: any) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToLoadDetails', 'Failed to load details.')
        );
        return EMPTY;
      })
    );
  }

  private resetState(): void {
    this.assessment.set(null);
    this.loading.set(true);
    this.loadFailed.set(false);
    this.statusFilter.set('ALL');
    this.searchText.set('');
    this.firstRow.set(0);
  }

  private toParameterRow(p: AssessmentParameter): ParameterRow {
    const ratingValue = this.toRating(p.rating);
    return {
      ...p,
      statusLabel: p.status || 'Pending',
      isAudited: String(p.status || '').toLowerCase() === 'audited',
      ratingValue,
      ratingClass: this.getRatingClass(ratingValue),
      documentLinks: (Array.isArray(p.documents) ? p.documents : []).map((path) => ({
        url: this.getDocumentUrl(path),
        name: this.getDocumentName(path)
      })),
      searchText: [
        p.parameterCode,
        p.mainParameter?.codeValue,
        p.parameterType?.codeValue,
        p.subParameter,
        p.questions,
        p.answer,
        p.remarks
      ]
        .filter(Boolean)
        .join('\n')
        .toLowerCase()
    };
  }

  private toAuditorCard(item: AssessmentAuditor): AuditorCard {
    const name = item.auditor?.name || item.name;
    return {
      name,
      initials: this.getInitials(name),
      role: item.auditor?.role || item.role,
      email: item.auditor?.email || item.email,
      mobile: item.auditor?.mobile || item.mobile,
      assignedAt: this.toDateValue(item.assignedAt)
    };
  }

  /** Blank or non-numeric ratings count as "not rated". */
  private toRating(rating: AssessmentParameter['rating']): number | null {
    if (rating === null || rating === undefined || String(rating).trim() === '') {
      return null;
    }
    const value = Number(rating);
    return Number.isFinite(value) ? value : null;
  }

  private getRatingClass(rating: number | null): string {
    if (rating === null) {
      return 'rating-pill--none';
    }
    if (rating >= 8) {
      return 'rating-pill--high';
    }
    return rating >= 5 ? 'rating-pill--mid' : 'rating-pill--low';
  }

  private getInitials(name?: string): string {
    const initials = (name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
    return initials || 'A';
  }

  private getDocumentUrl(path: string): string {
    if (!path || /^https?:\/\//i.test(path)) {
      return path || '';
    }
    const base = environment.baseUrls.api.replace(/\/$/, '');
    return `${base}/${path.replace(/^\//, '')}`;
  }

  private getDocumentName(path: string): string {
    if (!path) {
      return '';
    }
    // Signed URLs carry a query string that is not part of the file name.
    const cleanPath = /^https?:\/\//i.test(path) ? path.split(/[?#]/)[0] : path;
    const rawName = cleanPath.split('/').pop() || path;
    try {
      return decodeURIComponent(rawName);
    } catch {
      return rawName;
    }
  }
}