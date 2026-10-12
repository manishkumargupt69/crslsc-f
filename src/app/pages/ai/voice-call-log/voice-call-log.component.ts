import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { AiService } from '../ai.service';

@Component({
  selector: 'app-voice-call-log',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    TextareaModule,
    ButtonModule
  ],
  templateUrl: './voice-call-log.component.html',
  styleUrl: './voice-call-log.component.scss'
})
export class VoiceCallLogComponent implements OnInit, OnDestroy {
  private aiService = inject(AiService);
  private roleManagementService = inject(RoleManagementService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  private destroy$ = new Subject<void>();

  showFeedbackDialog = false;
  feedbackText = '';
  selectedId = '';
  submittingFeedback = false;
  selectedRow: any = null;
  showViewCallDialog = false;
  selectedCallData: any = null;
  transcriptSegments: { start: string; end: string; speaker: string; text: string }[] = [];
  showRatingDialog = false;
  selectedRatingData: any = null;
  ratingMetrics: { key: string; label: string; rating: number; reason: string }[] = [];
  showEscalationAnalysisDialog = false;
  selectedEscalationAnalysis: Record<string, unknown> = {};
  escalationAnalysisEntries: { key: string; value: string }[] = [];
  get hasEscalationAnalysis(): boolean {
    return this.escalationAnalysisEntries.length > 0;
  }
  get isSingleRowSelected(): boolean {
    if (!this.selectedRow) return false;
    if (Array.isArray(this.selectedRow)) return this.selectedRow.length === 1;
    return true;
  }

  onSelectionChange(selected: any): void {
    this.selectedRow = selected;
  }

  hyperLinkLabels = {
    transcription: this.t('label.viewCall', 'View Call'),
    rating: this.t('label.viewRating', 'View Rating'),
    enquiry_escalation_analysis: this.t('label.viewEscalationAnalysis', 'View Escalation Analysis')
  };

  rowData: any[] = [];
  totalItems: number = 0;
  showView = false;
  moduleName = '';
  componentName = '';
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.aiService.getVoiceLogs(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  t(key: string, fallback: string): string {
    return this.translationService.translate(key, fallback);
  }

  openFeedbackModal(selectedRow: any): void {
    const selected = Array.isArray(selectedRow) ? selectedRow[0] : selectedRow;
    if (!selected) {
      this.utilityService.showError(this.t('errorMessages.selectRow', 'Please select a row first.'));
      return;
    }
    this.selectedId = selected.id || selected._id || '';
    this.feedbackText = selected.feedback || selected.feedbackText || selected.remarks || '';
    this.showFeedbackDialog = true;
  }

  closeFeedbackModal(): void {
    this.showFeedbackDialog = false;
    this.feedbackText = '';
    this.selectedId = '';
    this.submittingFeedback = false;
  }

  submitFeedback(): void {
    if (!this.selectedId) {
      this.utilityService.showError(this.t('errorMessages.idMissing', 'Row ID is missing.'));
      return;
    }

    if (!this.feedbackText || !this.feedbackText.trim()) {
      this.utilityService.showError(this.t('errorMessages.feedbackRequired', 'Please enter feedback.'));
      return;
    }

    this.submittingFeedback = true;
    const payload = {
      feedback: this.feedbackText.trim()
    };

    this.aiService.updateVoiceCallLogFeedback(this.selectedId, payload).subscribe({
      next: (res: any) => {
        this.submittingFeedback = false;
        this.utilityService.showSuccess(res?.message || this.t('info.feedbackUpdated', 'Feedback updated successfully'));
        this.closeFeedbackModal();
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.submittingFeedback = false;
        this.utilityService.showError(err?.error?.message || err?.message || this.t('errorMessages.feedbackFailed', 'Failed to update feedback'));
      }
    });
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
  }

  getData(payload: any) {
    this.aiService.getVoiceLogs(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  onHyperLinkClicked(event: any): void {
    if (event?.field === 'transcription') {
      this.onViewCall(event.row);
    } else if (event?.field === 'rating') {
      this.onViewRating(event.row);
    } else if (event?.field === 'enquiry_escalation_analysis.type') {
      this.onViewEscalationAnalysis(event.row);
    }
  }

  onViewCall(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'No data found.'));
      return;
    }
    this.selectedCallData = selected;
    this.transcriptSegments = this.parseTranscription(selected.transcription);
    this.showViewCallDialog = true;
  }

  closeViewCallDialog(): void {
    this.showViewCallDialog = false;
    this.selectedCallData = null;
    this.transcriptSegments = [];
  }

  private parseTranscription(transcription: string): { start: string; end: string; speaker: string; text: string }[] {
    if (!transcription) return [];
    const regex = /\[([^\]]+)\]\s*([^:]+):\s*([^[]*)/g;
    const segments: { start: string; end: string; speaker: string; text: string }[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(transcription)) !== null) {
      const timeRange = match[1].trim();
      const [start, end] = timeRange.split('-').map(t => t.trim());
      const speaker = match[2].trim();
      const text = match[3].trim();

      if (text) {
        segments.push({ start, end: end || start, speaker, text });
      }
    }

    return segments;
  }

  onViewRating(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'No data found.'));
      return;
    }
    this.selectedRatingData = selected;
    this.ratingMetrics = this.parseRatingMetrics(selected);
    this.showRatingDialog = true;
  }

  closeRatingDialog(): void {
    this.showRatingDialog = false;
    this.selectedRatingData = null;
    this.ratingMetrics = [];
  }

  onViewEscalationAnalysis(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'No data found.'));
      return;
    }

    this.selectedEscalationAnalysis = this.parseEscalationAnalysis(selected.enquiry_escalation_analysis);
    this.escalationAnalysisEntries = Object.entries(this.selectedEscalationAnalysis).map(([key, value]) => ({
      key,
      value: this.formatEscalationAnalysisValue(value)
    }));
    this.showEscalationAnalysisDialog = true;
  }

  closeEscalationAnalysisDialog(): void {
    this.showEscalationAnalysisDialog = false;
    this.selectedEscalationAnalysis = {};
    this.escalationAnalysisEntries = [];
  }

  formatEscalationAnalysisValue(value: unknown): string {
    return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '-');
  }

  private parseEscalationAnalysis(value: unknown): Record<string, unknown> {
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : { value: parsed };
      } catch {
        return { value };
      }
    }

    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : { value: value ?? '-' };
  }

  private parseRatingMetrics(row: any): { key: string; label: string; rating: number; reason: string }[] {
    const fieldLabels: { [key: string]: string } = {
      greeting: this.t('label.greeting', 'Greeting'),
      ownership_resolution: this.t('label.ownershipResolution', 'Ownership & Resolution'),
      sop_adherence: this.t('label.sopAdherence', 'SOP Adherence'),
      communication_tone: this.t('label.communicationTone', 'Communication Tone'),
      closing_followup: this.t('label.closingFollowup', 'Closing & Follow-up')
    };

    return Object.keys(fieldLabels).map(key => {
      const raw = row[key];
      const parsed = this.parseMetricString(raw);
      return {
        key,
        label: fieldLabels[key],
        rating: parsed.rating,
        reason: parsed.reason
      };
    });
  }

  private parseMetricString(raw: string | null | undefined): { rating: number; reason: string } {
    if (!raw) return { rating: 0, reason: '' };

    const ratingMatch = raw.match(/'rating':\s*(\d+(\.\d+)?)/);
    const reasonMatch = raw.match(/'reason':\s*"([^"]*)"/) || raw.match(/'reason':\s*'([^']*)'/);

    return {
      rating: ratingMatch ? Number(ratingMatch[1]) : 0,
      reason: reasonMatch ? reasonMatch[1].trim() : ''
    };
  }

  getStarFill(rating: number, starIndex: number): number {
    const starValue = (rating || 0) / 2; // 0-10 scale -> 0-5 stars
    const diff = starValue - (starIndex - 1);
    if (diff >= 1) return 100;
    if (diff <= 0) return 0;
    return diff * 100; // e.g. 50 for half star
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
