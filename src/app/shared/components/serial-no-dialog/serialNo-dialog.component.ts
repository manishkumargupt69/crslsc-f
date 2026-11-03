import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';
import { ScannerService } from '@/core/services/scanner.service';
import { Subscription } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { GhuLabelPrintService } from '@/shared/services/ghu-label-print.service';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';

@Component({
    selector: 'app-serial-no-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ConfirmDialogModule, PrintPreviewModalComponent],
    providers: [ConfirmationService],
    template: `
        <div *ngIf="visible" class="modal-backdrop">
            <div class="serial-popup">
                <div class="serial-popup-header">
                    <span>{{ title }}</span>
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <i class="pi pi-print" style="cursor: pointer; font-size: 1.1rem;" (click)="printGHUSerials()" [title]="t('buttons.print', 'Print')"></i>
                        <span class="close-btn" (click)="close()">&times;</span>
                    </div>
                </div>
                <form [formGroup]="serialForm" class="serial-popup-body">
                    <div class="serial-info">
                        Enter serial numbers as singles or ranges. Total must match <span>{{ serialQty }}</span>.
                    </div>
                    <div class="serial-actions" *ngIf="!readonly">
                        <button type="button" [class.active]="currentMode === 'SINGLE'" (click)="addSingleEntry()">+ {{ t('buttons.single', 'Single') }}</button>
                        <button type="button" [class.active]="currentMode === 'RANGE'" (click)="addRangeEntry()">+ {{ t('buttons.range', 'Range') }}</button>
                        <button type="button" [class.active]="currentMode === 'RANDOM'" (click)="activateRandomMode()">+ {{ t('buttons.random', 'Random') }}</button>
                        <button type="button" [class.active]="currentMode === 'SCANNER'" (click)="activateScannerMode()">+ {{ t('buttons.scanner', 'Scanner') }}</button>
                    </div>

                    <div *ngIf="scannerMode && !readonly" style="display: flex; align-items: center; justify-content: flex-start; gap: 15px; margin-bottom: 15px; padding: 8px 12px; background-color: #f0f9ff; border-radius: 6px; border: 1px solid #bae6fd; width: 100%; overflow: hidden;">
                        <span class="serial-label" style="color: #0369a1; font-weight: bold; white-space: nowrap; flex-shrink: 0; width: 90px;">{{ t('label.hidScanner', 'HID Scanner') }}</span>
                        
                        <button type="button" class="btn-save" style="flex-shrink: 0; white-space: nowrap; padding: 6px 16px; font-size: 13px; height: auto; min-height: 32px; line-height: 1.2; display: flex; align-items: center; justify-content: center;" [style.background-color]="isScannerStarted ? '#ef4444' : '#10b981'" (click)="toggleScanner()">
                             <i class="pi" [ngClass]="isScannerStarted ? 'pi-stop-circle' : 'pi-play'" style="margin-right: 6px; font-size: 13px;"></i>
                             {{ isScannerStarted ? t('buttons.stopScanning', 'Stop Scanning') : (isScannerAttached ? t('buttons.startScanning', 'Start Scanning') : t('buttons.connectScanner', 'Connect Scanner')) }}
                        </button>

                        <span *ngIf="scannerBuffer || lastScannedSerial" style="font-size: 13px; font-weight: 500; color: #4b5563; background-color: #e0f2fe; padding: 6px 12px; border-radius: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;">
                            {{ scannerBuffer ? t('label.typing', 'Typing:') : t('label.lastScanned', 'Last:') }} <span style="font-weight: bold; color: #0369a1;">{{ scannerBuffer || lastScannedSerial }}</span>
                        </span>
                    </div>

                    <div formArrayName="entries">
                        <div *ngFor="let entry of serialEntryControls; let idx = index" [formGroupName]="idx"
                            [ngClass]="{'serial-row': true, 'single': entry.value.type === 'SINGLE'}">
                            <ng-container *ngIf="randomMode">
                                <input class="serial-input serial-input-random" formControlName="value" placeholder="Serial No"
                                    [attr.tabindex]="idx+1"
                                    (keydown.enter)="focusNextRandom(idx)" [readonly]="readonly || isScannerStarted" [attr.disabled]="isScannerStarted ? '' : null" />
                            </ng-container>
                            <ng-container *ngIf="!randomMode">
                                <ng-container *ngIf="entry.value.type === 'SINGLE'">
                                    <span class="serial-label">Single<span *ngIf="entry.value.value && entry.value.value !== ''" class="range-count"> (1)</span></span>
                                    <input class="serial-input" formControlName="value" placeholder="Serial No" [readonly]="readonly || isScannerStarted" [attr.disabled]="isScannerStarted ? '' : null" />
                                    <button *ngIf="!readonly" type="button" class="icon-btn" [disabled]="isScannerStarted" (click)="!isScannerStarted && removeSerialEntry(idx)"><i class="pi pi-trash mr-1"></i></button>
                                </ng-container>
                                <ng-container *ngIf="entry.value.type === 'RANGE'">
                                    <span class="serial-label">Range<span *ngIf="isValidRange(entry.value.from, entry.value.to)" class="range-count"> ({{ getRangeCount(entry.value.from, entry.value.to) }})</span></span>
                                    <input class="serial-input" formControlName="from" placeholder="From" [readonly]="readonly || isScannerStarted" [attr.disabled]="isScannerStarted ? '' : null" (input)="onFromInput(idx)" />
                                    <input class="serial-input" formControlName="to" placeholder="To" [readonly]="readonly || isScannerStarted" [attr.disabled]="isScannerStarted ? '' : null" />
                                    <button *ngIf="!readonly" type="button" class="icon-btn" [disabled]="isScannerStarted" (click)="!isScannerStarted && removeSerialEntry(idx)"><i class="pi pi-trash mr-1"></i></button>
                                </ng-container>
                            </ng-container>
                        </div>
                    </div>
                    <div class="serial-total"
                        [ngClass]="{valid: getSerialCount() === serialQty, invalid: getSerialCount() !== serialQty}">
                        Count: {{ getSerialCount() }} / {{ serialQty }}
                        <span *ngIf="serialError" class="ml-2">{{ serialError }}</span>
                    </div>
                </form>
                <div class="serial-popup-footer">
                    <button *ngIf="!readonly" type="button" class="btn-delete" [disabled]="isScannerStarted" (click)="onDeleteAll()">{{ t('buttons.delete', 'Delete') }}</button>
                    <!-- Empty div for alignment if delete is hidden -->
                    <div *ngIf="readonly"></div> 
                    <div style="display: flex; gap: 10px;">
                        <button type="button" class="btn-cancel" (click)="close()">{{ readonly ? t('buttons.close', 'Close') : t('buttons.cancel', 'Cancel') }}</button>
                        <button *ngIf="!readonly" type="button" class="btn-save" [disabled]="getSerialCount() !== serialQty || isScannerStarted" (click)="save()">{{ t('buttons.save', 'Save') }}</button>
                    </div>
                </div>
            </div>
        </div>
        <p-confirmDialog key="scannerDisconnect" styleClass="scanner-confirm-dialog" appendTo="body" rejectButtonStyleClass="p-button-text"></p-confirmDialog>
        
        <app-print-preview-modal
            *ngIf="showPrintPreview"
            [(visible)]="showPrintPreview"
            [rawHtml]="rawPrintHtml"
            [autoPrint]="true"
            [config]="{ print: true, autoPrint: true, dialogHeader: t('buttons.print', 'Print') + ' GHU Labels', endPoint: '' }">
        </app-print-preview-modal>
`,
    styleUrls: ['./serialNo-dialog.component.scss']
})
export class SerialNoDialogComponent implements OnInit, OnChanges, OnDestroy {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    @Input() visible: boolean = false;
    @Input() title: string = 'Serial Number Entry';
    @Input() serialQty: number = 0;
    @Input() initialSerials: string[] = [];
    @Input() readonly: boolean = false;
    @Output() onClose = new EventEmitter<void>();
    @Output() onSave = new EventEmitter<string[]>();

    serialForm: FormGroup;
    randomMode: boolean = false;
    scannerMode: boolean = false;
    currentMode: 'SINGLE' | 'RANGE' | 'RANDOM' | 'SCANNER' = 'RANGE';
    serialError: string = '';

    private scannerService = inject(ScannerService);
    private confirmationService = inject(ConfirmationService);
    isScannerAttached = false;
    isScannerStarted = false;
    lastScannedSerial: string = '';
    scannerBuffer: string = '';
    private scannerSubscription: Subscription | null = null;
    private bufferSubscription: Subscription | null = null;
    private deviceAttachedSubscription: Subscription | null = null;
    private cdr = inject(ChangeDetectorRef);
    private ghuLabelPrintService = inject(GhuLabelPrintService);
    
    showPrintPreview = false;
    rawPrintHtml = '';

    constructor(private fb: FormBuilder) {
        this.serialForm = this.fb.group({ entries: this.fb.array([]) });
    }

    get serialEntryControls() {
        return (this.serialForm.get('entries') as FormArray)?.controls || [];
    }

    ngOnInit() {
        this.resetForm();
        this.deviceAttachedSubscription = this.scannerService.getDeviceAttachedObservable().subscribe(attached => {
            this.isScannerAttached = attached;
            this.cdr.markForCheck();
        });
        this.bufferSubscription = this.scannerService.getBufferObservable().subscribe(buf => {
            this.scannerBuffer = buf;
            this.cdr.markForCheck();
        });
    }

    ngOnChanges() {
        this.resetForm();
    }

    ngOnDestroy() {
        this.stopScanner();
        if (this.bufferSubscription) {
            this.bufferSubscription.unsubscribe();
        }
        if (this.deviceAttachedSubscription) {
            this.deviceAttachedSubscription.unsubscribe();
        }
    }

    onDeleteAll() {
        const arr = this.serialForm.get('entries') as FormArray;
        arr.clear();
        arr.push(this.createSerialEntry('RANGE'));
        this.serialError = '';
    }

    resetForm() {
        this.serialForm = this.fb.group({ entries: this.fb.array([]) });
        this.randomMode = false;
        this.scannerMode = false;
        this.currentMode = 'RANGE';
        const arr = this.serialForm.get('entries') as FormArray;
        if (this.initialSerials && this.initialSerials.length) {
            this.initialSerials.forEach(s => arr.push(this.createSerialEntry('SINGLE')));
            arr.controls.forEach((ctrl, idx) => ctrl.patchValue({ value: this.initialSerials[idx] }));
        } else {
            // By default, open one range entry
            arr.push(this.createSerialEntry('RANGE'));
        }
        this.serialError = '';
    }

    parseAlphanumeric(str: string): { prefix: string, num: number, pad: number } | null {
        if (!str) return null;
        const match = str.match(/^(.*?)(\d+)$/);
        if (match) {
            return { prefix: match[1], num: parseInt(match[2], 10), pad: match[2].length };
        }
        return null;
    }

    isValidRange(from: any, to: any): boolean {
        if (!from || !to) return false;
        if (!isNaN(+from) && !isNaN(+to)) {
            return +to >= +from;
        }
        const fromParsed = this.parseAlphanumeric(from);
        const toParsed = this.parseAlphanumeric(to);
        if (fromParsed && toParsed && fromParsed.prefix === toParsed.prefix) {
            return toParsed.num >= fromParsed.num;
        }
        return false;
    }

    getRangeCount(from: any, to: any): number {
        if (!this.isValidRange(from, to)) return 0;
        if (!isNaN(+from) && !isNaN(+to)) {
            return +to - +from + 1;
        }
        const fromParsed = this.parseAlphanumeric(from);
        const toParsed = this.parseAlphanumeric(to);
        if (fromParsed && toParsed) {
            return toParsed.num - fromParsed.num + 1;
        }
        return 0;
    }

    onFromInput(idx: number) {
        if (this.readonly || !this.serialQty) return;
        const arr = this.serialForm.get('entries') as FormArray;
        const ctrl = arr.at(idx);
        if (ctrl && ctrl.value.type === 'RANGE') {
            const fromValue = ctrl.value.from;
            const remainingQty = this.serialQty - this.getSerialCountExcluding(idx);
            if (fromValue && remainingQty > 0) {
                if (!isNaN(+fromValue)) {
                    ctrl.patchValue({ to: String(+fromValue + remainingQty - 1) }, { emitEvent: false });
                } else {
                    const parsed = this.parseAlphanumeric(fromValue);
                    if (parsed) {
                        const toNum = parsed.num + remainingQty - 1;
                        const toStr = parsed.prefix + toNum.toString().padStart(parsed.pad, '0');
                        ctrl.patchValue({ to: toStr }, { emitEvent: false });
                    }
                }
            }
        }
    }

    getSerialCountExcluding(excludeIdx: number): number {
        const arr = this.serialForm.get('entries') as FormArray;
        let count = 0;
        arr.controls.forEach((ctrl: any, idx: number) => {
            if (idx === excludeIdx) return;
            const val = ctrl.value;
            if (val.type === 'SINGLE' && val.value !== '' && val.value !== null) {
                count += 1;
            } else if (val.type === 'RANGE') {
                count += this.getRangeCount(val.from, val.to);
            }
        });
        return count;
    }

    addSingleEntry() {
        this.stopScanner();
        this.currentMode = 'SINGLE';
        if (this.randomMode) {
            this.randomMode = false;
            const arr = this.serialForm.get('entries') as FormArray;
            arr.clear();
        }
        this.scannerMode = false;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.push(this.createSerialEntry('SINGLE'));
    }

    addRangeEntry() {
        this.stopScanner();
        this.currentMode = 'RANGE';
        if (this.randomMode) {
            this.randomMode = false;
            const arr = this.serialForm.get('entries') as FormArray;
            arr.clear();
        }
        this.scannerMode = false;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.push(this.createSerialEntry('RANGE'));
    }

    removeSerialEntry(idx: number) {
        if (this.randomMode) return;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.removeAt(idx);
    }

    activateRandomMode() {
        this.stopScanner();
        this.currentMode = 'RANDOM';
        this.randomMode = true;
        this.scannerMode = false;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.clear();
        for (let i = 0; i < this.serialQty; i++) {
            arr.push(this.fb.group({ type: 'SINGLE', value: '' }));
        }
        setTimeout(() => {
            const firstInput = document.querySelector('.serial-input-random');
            if (firstInput) (firstInput as HTMLElement).focus();
        }, 50);
    }

    focusNextRandom(idx: number) {
        const next = document.querySelectorAll('.serial-input-random')[idx + 1] as HTMLElement;
        if (next) {
            next.focus();
        }
    }

    activateScannerMode() {
        this.stopScanner();
        this.currentMode = 'SCANNER';
        this.scannerMode = true;
        this.randomMode = false;
        this.lastScannedSerial = '';
        const arr = this.serialForm.get('entries') as FormArray;
        arr.clear();
        this.serialError = '';
    }

    async toggleScanner() {
        if (this.isScannerStarted) {
            if (this.isScannerAttached) {
                this.confirmationService.confirm({
                    key: 'scannerDisconnect',
                    message: this.t('dialogs.confirmDisconnectScanner', 'Do you also want to disconnect the scanner device?'),
                    header: this.t('dialogs.disconnectScanner', 'Disconnect Scanner'),
                    icon: 'pi pi-exclamation-triangle',
                    accept: async () => {
                        this.stopScanner();
                        await this.scannerService.disconnectScanner();
                    },
                    reject: () => {
                        this.stopScanner();
                    }
                });
            } else {
                this.stopScanner();
            }
        } else {
            if (!this.isScannerAttached) {
                const granted = await this.scannerService.requestScannerPermission();
                if (!granted) {
                    this.serialError = 'Scanner connection failed or denied.';
                    return;
                }
            }
            this.scannerService.start();
            this.isScannerStarted = true;
            this.serialError = '';
            
            if (!this.scannerSubscription) {
                this.scannerSubscription = this.scannerService.getScanObservable().subscribe(serial => {
                    this.handleScannedSerial(serial);
                });
            }
        }
    }
    
    stopScanner() {
        if (this.isScannerStarted) {
            this.scannerService.stop();
            this.isScannerStarted = false;
        }
        this.scannerBuffer = '';
        if (this.scannerSubscription) {
            this.scannerSubscription.unsubscribe();
            this.scannerSubscription = null;
        }
        this.cdr.markForCheck();
    }

    handleScannedSerial(serial: string) {
        const value = serial.trim();
        if (value) {
            if (this.getSerialCount() >= this.serialQty) {
                this.serialError = 'Maximum serial quantity reached.';
                return;
            }
            const arr = this.serialForm.get('entries') as FormArray;
            // Insert at the beginning so the latest scan is visible at the top
            arr.insert(0, this.fb.group({ type: 'SINGLE', value: value }));
            this.lastScannedSerial = value;
            this.serialError = '';
        }
    }

    createSerialEntry(type: 'SINGLE' | 'RANGE'): FormGroup {
        if (type === 'SINGLE') {
            return this.fb.group({ type: 'SINGLE', value: '' });
        } else {
            return this.fb.group({ type: 'RANGE', from: '', to: '' });
        }
    }

    getSerialCount(): number {
        return this.generateSerials().length;
    }

    generateSerials(): string[] {
        const arr = this.serialForm.get('entries') as FormArray;
        const serials: string[] = [];
        arr.controls.forEach((ctrl: any) => {
            const val = ctrl.value;
            if (val.type === 'SINGLE' && val.value !== '' && val.value !== null) {
                serials.push(String(val.value));
            }
            if (val.type === 'RANGE' && this.isValidRange(val.from, val.to)) {
                if (!isNaN(+val.from) && !isNaN(+val.to)) {
                    const from = +val.from;
                    const to = +val.to;
                    for (let i = from; i <= to; i++) {
                        serials.push(String(i));
                    }
                } else {
                    const fromParsed = this.parseAlphanumeric(val.from);
                    const toParsed = this.parseAlphanumeric(val.to);
                    if (fromParsed && toParsed) {
                        for (let i = fromParsed.num; i <= toParsed.num; i++) {
                            serials.push(fromParsed.prefix + i.toString().padStart(fromParsed.pad, '0'));
                        }
                    }
                }
            }
        });
        return serials;
    }

    close() {
        this.stopScanner();
        this.onClose.emit();
        this.resetForm();
    }

    save() {
        const serials = this.generateSerials().map((s: any) => String(s));
        if (serials.length !== this.serialQty) {
            this.serialError = `Serial count must be exactly ${this.serialQty}`;
            return;
        }
        // Check for duplicates
        const uniqueSerials = new Set(serials);
        if (uniqueSerials.size !== serials.length) {
            this.serialError = 'Duplicate serial numbers detected.';
            return;
        }
        this.onSave.emit(serials);
        this.resetForm();
    }

    printGHUSerials() {
        const serials = this.generateSerials().map((s: any) => String(s));
        if (serials.length > 0) {
            this.rawPrintHtml = this.ghuLabelPrintService.generateHtml(serials);
            this.showPrintPreview = true;
        }
    }
}
