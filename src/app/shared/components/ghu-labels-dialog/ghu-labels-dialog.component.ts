import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';
import { ScannerService } from '@/core/services/scanner.service';
import { Subscription } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { GhuLabelPrintService } from '@/shared/services/ghu-label-print.service';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';

@Component({
    selector: 'app-ghu-labels-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule, ConfirmDialogModule, PrintPreviewModalComponent, CheckboxModule, DialogModule, ButtonModule, TableModule],
    providers: [ConfirmationService],
    template: `
        <p-dialog [(visible)]="visible" [modal]="true" [draggable]="true" appendTo="body" [style]="{width: '680px', maxWidth: '100vw'}" styleClass="ghu-labels-dialog" (onHide)="close()">
            <ng-template pTemplate="header">
                <span class="p-dialog-title" style="font-weight: 600; font-size: 1.25rem;">{{ title }}</span>
                <div style="margin-left: auto; display: flex; align-items: center; margin-right: 1rem;">
                    <i class="pi pi-print" style="cursor: pointer; font-size: 1.2rem;" (click)="printGHUSerials()" [title]="t('buttons.print', 'Print')"></i>
                </div>
            </ng-template>
            <form [formGroup]="serialForm" class="serial-popup-body" style="padding-top: 10px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                        <div class="serial-info" style="margin-bottom: 0;">
                            Enter labels as singles or ranges. Total must match <span>{{ serialQty }}</span>.
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px;" *ngIf="!readonly">
                            <p-checkbox [(ngModel)]="prePrinted" [ngModelOptions]="{standalone: true}" [binary]="true" [readonly]="true" [disabled]="true" (onChange)="onPrePrintedChange()"></p-checkbox>
                            <label style="margin: 0; font-size: 13px; font-weight: 500;">Pre-printed</label>
                        </div>
                    </div>
                    <div class="serial-actions" *ngIf="!readonly && !prePrinted">
                        <button type="button" (click)="autoGenerate()">+ {{ t('buttons.autoGenerate', 'Auto Generate') }}</button>
                    </div>

                    <div *ngIf="scannerMode && !readonly" style="display: flex; align-items: center; justify-content: flex-start; gap: 15px; margin-bottom: 15px; padding: 8px 12px; background-color: #f0f9ff; border-radius: 6px; border: 1px solid #bae6fd; width: 100%; overflow: hidden;">
                        <span class="serial-label" style="color: #0369a1; font-weight: bold; white-space: nowrap; flex-shrink: 0; width: 90px;">{{ t('label.hidScanner', 'HID Scanner') }}</span>
                        
                        <button type="button" class="btn-save" style="flex-shrink: 0; white-space: nowrap; padding: 6px 16px; font-size: 13px; height: auto; min-height: 32px; line-height: 1.2; display: flex; align-items: center; justify-content: center;" [style.background-color]="isScannerStarted ? '#ef4444' : '#10b981'" (click)="toggleScanner()">
                             <i class="pi" [ngClass]="isScannerStarted ? 'pi-stop-circle' : 'pi-play'" style="margin-right: 6px; font-size: 13px;"></i>
                             {{ isScannerStarted ? t('buttons.stopScanning', 'Stop Scanning') : (isScannerAttached ? t('buttons.startScanning', 'Start Scanning') : t('buttons.connectScanner', 'Connect Scanner')) }}
                        </button>

                        <span *ngIf="lastScannedSerial" style="font-size: 13px; font-weight: 500; color: #4b5563; background-color: #e0f2fe; padding: 6px 12px; border-radius: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;">
                            {{ t('label.lastScanned', 'Last:') }} <span style="font-weight: bold; color: #0369a1;">{{ lastScannedSerial }}</span>
                        </span>
                    </div>

                    <div formArrayName="entries">
                        <div *ngFor="let entry of serialEntryControls; let idx = index" [formGroupName]="idx"
                            [ngClass]="{'serial-row': true, 'single': entry.value.type === 'SINGLE'}">
                            <ng-container *ngIf="randomMode">
                                <input class="serial-input serial-input-random" formControlName="value" placeholder="Serial No"
                                    [attr.tabindex]="idx+1" [readonly]="readonly" />
                            </ng-container>
                            <ng-container *ngIf="!randomMode">
                                <ng-container *ngIf="entry.value.type === 'SINGLE'">
                                    <span class="serial-label">Single<span *ngIf="entry.value.value && entry.value.value !== ''" class="range-count"> (1)</span></span>
                                    <input class="serial-input" formControlName="value" placeholder="Serial No" [readonly]="readonly" />
                                    <button *ngIf="!readonly" type="button" class="icon-btn" (click)="removeSerialEntry(idx)"><i class="pi pi-trash mr-1"></i></button>
                                </ng-container>
                                <ng-container *ngIf="entry.value.type === 'RANGE'">
                                    <span class="serial-label">Range<span *ngIf="isValidRange(entry.value.from, entry.value.to)" class="range-count"> ({{ getRangeCount(entry.value.from, entry.value.to) }})</span></span>
                                    <input class="serial-input" formControlName="from" placeholder="From" [readonly]="readonly" (input)="onFromInput(idx)" />
                                    <input class="serial-input" formControlName="to" placeholder="To" [readonly]="readonly" />
                                    <button *ngIf="!readonly" type="button" class="icon-btn" (click)="removeSerialEntry(idx)"><i class="pi pi-trash mr-1"></i></button>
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
            <ng-template pTemplate="footer">
                <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                    <button *ngIf="!readonly" pButton type="button" severity="danger" [label]="t('buttons.delete', 'Delete')" (click)="onDeleteAll()"></button>
                    <div *ngIf="readonly"></div> 
                    <div style="display: flex; gap: 10px;">
                        <button pButton type="button" class="p-button-text" [label]="readonly ? t('buttons.close', 'Close') : t('buttons.cancel', 'Cancel')" (click)="close()"></button>
                        <button *ngIf="!readonly" pButton type="button" [disabled]="getSerialCount() !== serialQty" [label]="t('buttons.save', 'Save')" (click)="save()"></button>
                    </div>
                </div>
            </ng-template>
        </p-dialog>
        
        <p-confirmDialog key="scannerDisconnect" styleClass="scanner-confirm-dialog" appendTo="body" rejectButtonStyleClass="p-button-text"></p-confirmDialog>
        
        <app-print-preview-modal
            *ngIf="showPrintPreview"
            [(visible)]="showPrintPreview"
            [rawHtml]="rawPrintHtml"
            [config]="{ print: true, dialogHeader: t('buttons.print', 'Print') + ' GHU Labels', endPoint: '' }">
        </app-print-preview-modal>

        <p-dialog *ngIf="showPrintSelection" [(visible)]="showPrintSelection" [header]="t('dialogs.selectLabelsToPrint', 'Select Labels to Print')" [modal]="true" appendTo="body" [style]="{width: '500px', zIndex: 99999}" [baseZIndex]="99999">
            <div style="margin-bottom: 15px;">
               <p-table [value]="printSerialsList" styleClass="p-datatable-sm p-datatable-gridlines" [scrollable]="true" scrollHeight="300px">
                   <ng-template pTemplate="header">
                       <tr>
                           <th style="width: 3rem; text-align: center;">
                               <p-checkbox [binary]="true" [(ngModel)]="selectAllPrint" [ngModelOptions]="{standalone: true}" (onChange)="toggleAllPrint()"></p-checkbox>
                           </th>
                           <th>Serial No</th>
                           <th>GHU Name</th>
                       </tr>
                   </ng-template>
                   <ng-template pTemplate="body" let-item>
                       <tr>
                           <td style="text-align: center;">
                               <p-checkbox [binary]="true" [(ngModel)]="item.selected" [ngModelOptions]="{standalone: true}" (onChange)="checkAllPrintStatus()"></p-checkbox>
                           </td>
                           <td>{{item.serial}}</td>
                           <td>{{printData?.ghuName || ''}}</td>
                       </tr>
                   </ng-template>
               </p-table>
            </div>
            <ng-template pTemplate="footer">
                <button pButton type="button" [label]="t('buttons.cancel', 'Cancel')" class="p-button-text" (click)="showPrintSelection = false"></button>
                <button pButton type="button" [label]="t('buttons.print', 'Print')" (click)="confirmPrint()"></button>
            </ng-template>
        </p-dialog>
`,
    styleUrls: ['./ghu-labels-dialog.component.scss']
})
export class GhuLabelsDialogComponent implements OnInit, OnChanges, OnDestroy {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    @Input() visible: boolean = false;
    @Input() title: string = 'GHU Labels Generation';
    @Input() serialQty: number = 0;
    @Input() initialSerials: string[] = [];
    @Input() readonly: boolean = false;
    @Input() prePrinted: boolean = false;
    @Input() printData: any;
    @Output() onClose = new EventEmitter<void>();
    @Output() onSave = new EventEmitter<{serials: string[], prePrinted: boolean}>();

    serialForm: FormGroup;
    randomMode: boolean = false;
    scannerMode: boolean = false;
    serialError: string = '';

    private scannerService = inject(ScannerService);
    private confirmationService = inject(ConfirmationService);
    isScannerAttached = false;
    isScannerStarted = false;
    lastScannedSerial: string = '';
    private scannerSubscription: Subscription | null = null;
    private deviceAttachedSubscription: Subscription | null = null;
    private ghuLabelPrintService = inject(GhuLabelPrintService);
    
    showPrintPreview = false;
    rawPrintHtml = '';
    
    showPrintSelection = false;
    printSerialsList: {serial: string, selected: boolean}[] = [];
    selectAllPrint = true;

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
        });
    }

    ngOnChanges() {
        this.resetForm();
        if (this.visible && this.prePrinted && !this.readonly) {
            this.activateScannerMode();
        } else {
            this.stopScanner();
            this.scannerMode = false;
        }
    }

    onPrePrintedChange() {
        if (this.prePrinted) {
            this.activateScannerMode();
        } else {
            this.stopScanner();
            this.scannerMode = false;
            this.randomMode = false;
        }
    }

    ngOnDestroy() {
        this.stopScanner();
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
        this.scannerMode = false;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.push(this.createSerialEntry('SINGLE'));
    }

    autoGenerate() {
        this.stopScanner();
        this.scannerMode = false;
        const arr = this.serialForm.get('entries') as FormArray;
        arr.clear();
        for (let i = 1; i <= this.serialQty; i++) {
            const labelStr = 'GHU' + i.toString().padStart(4, '0');
            arr.push(this.fb.group({ type: 'SINGLE', value: labelStr }));
        }
    }

    removeSerialEntry(idx: number) {
        const arr = this.serialForm.get('entries') as FormArray;
        arr.removeAt(idx);
    }

    activateScannerMode() {
        this.stopScanner();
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
        if (this.scannerSubscription) {
            this.scannerSubscription.unsubscribe();
            this.scannerSubscription = null;
        }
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
        this.onSave.emit({ serials, prePrinted: this.prePrinted });
        this.resetForm();
    }

    printGHUSerials() {
        const serials = this.generateSerials().map((s: any) => String(s));
        if (serials.length > 0) {
            this.printSerialsList = serials.map(s => ({ serial: s, selected: true }));
            this.selectAllPrint = true;
            this.showPrintSelection = true;
        }
    }

    toggleAllPrint() {
        this.printSerialsList.forEach(item => item.selected = this.selectAllPrint);
    }

    checkAllPrintStatus() {
        this.selectAllPrint = this.printSerialsList.every(item => item.selected);
    }

    confirmPrint() {
        const selectedSerials = this.printSerialsList.filter(item => item.selected).map(item => item.serial);
        if (selectedSerials.length > 0) {
            this.rawPrintHtml = this.ghuLabelPrintService.generateHtml(selectedSerials, this.printData);
            this.showPrintSelection = false;
            this.showPrintPreview = true;
        }
    }
}
