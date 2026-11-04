import { Component, Input, Output, EventEmitter, ElementRef, ViewChild, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { TranslationService } from '@/core/i18n/translation.service';
@Component({
    selector: 'app-export-buttons',
    standalone: true,
    imports: [CommonModule],
    template: `<div class="export-wrapper">
        <!-- Export Limit Dropdown Button -->
        <button pButton type="button" class="dropdown-toggle p-button-sm" (click)="toggleLimitDropdown()" #toggleBtn>{{ t('buttons.exportLimit', 'Export Limit') }}: {{ selectedLabel }}</button>

        <!-- Export Limit Dropdown (opens upwards) -->
        <ul class="dropdown-menu dropdown-up" *ngIf="limitDropdownOpen" [ngStyle]="{ left: dropdownLeft + 'px', top: dropdownTop + 'px' }">
            <li *ngFor="let opt of options" (click)="selectLimit(opt)">
                {{ opt.label }}
            </li>
        </ul>

        <!-- Download Dropdown Button with Icon -->
        <div class="download-dropdown" #downloadBtnWrapper>
            <button pButton type="button" class="export-btn p-button-sm" (click)="toggleDownloadDropdown()">
                {{ t('buttons.download', 'Download') }}
                <svg class="icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <!-- Arrow pointing UP -->
                    <polyline points="6 15 12 9 18 15" />
                </svg>
            </button>

            <!-- Download Dropdown Menu (opens upwards) -->
            <ul class="dropdown-menu dropdown-up" *ngIf="downloadDropdownOpen" [ngStyle]="{ left: downloadLeft + 'px', top: downloadTop + 'px' }">
                <li (click)="exportExcel()">{{ t('buttons.excel', 'Excel') }}</li>
                <li (click)="exportCsv()">{{ t('buttons.csv', 'CSV') }}</li>
                <li (click)="exportPDF()">{{ t('buttons.pdf', 'PDF') }}</li>
            </ul>
        </div>
    </div> `,
    styles: [
        `
            .export-wrapper {
                display: flex;
                align-items: center;
                gap: 4px;
                position: relative;
            }

            /* Export Limit Button */
            .dropdown-toggle {
                font-weight: 500;
                padding: 0.2rem 0.5rem;
                font-size: 12px;
                border-radius: 0.5rem;
                border: 1px solid var(--topbar-menu-button-bg);
                background: var(--topbar-menu-button-bg);
                color: var(--topbar-menu-button-text-color);
                cursor: pointer;
                user-select: none;
                min-height: 1.95rem;
                height: 1.95rem;
                min-width: 1.95rem;
                display: inline-flex;
                align-items: center;
            }

            /* Download Button with Icon */
            .export-btn {
                color: var(--topbar-menu-button-text-color);
                background: var(--topbar-menu-button-bg);
                border: 1px solid var(--topbar-menu-button-bg);
                &:hover {
                    background: var(--topbar-menu-button-hover-bg);
                }
                font-weight: 500;
                padding: 0.2rem 0.5rem;
                font-size: 12px;
                cursor: pointer;
                border-radius: 0.5rem;
                display: flex;
                align-items: center;
                gap: 2px;
                user-select: none;
                min-height: 1.95rem;
                height: 1.95rem;
                min-width: 1.95rem;
            }

            .icon {
                stroke: var(--topbar-menu-button-text-color);
                transition: transform 0.3s ease;
            }

            /* Rotate icon when dropdown is open */
            .download-dropdown.open .icon {
                transform: rotate(180deg);
            }

            /* Dropdown menus */
            .dropdown-menu {
                position: fixed;
                z-index: 9999;
                list-style: none;
                background: white;
                border: 1px solid #ccc;
                border-radius: 6px;
                padding: 0;
                margin: 0;
                width: 120px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                font-size: 12px;
                color: #333;
                user-select: none;
            }

            /* This class makes dropdown open upwards */
            .dropdown-up {
                /* no bottom because we control via top positioning */
                /* We position using top manually calculated in TS */
            }

            .dropdown-menu li {
                padding: 6px 12px;
                cursor: pointer;
                transition:
                    background-color 0.2s ease,
                    color 0.2s ease;
            }

            .dropdown-menu li:hover {
                background-color: #007bff;
                color: white;
            }

            /* Download dropdown wrapper */
            .download-dropdown {
                position: relative;
                /* will update positioning from TS */
            }
        `
    ]
})
export class ExportButtonsComponent {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    @Input() exportFn!: (payload: any) => Observable<any>;

    @Input() sortBy = '';
    @Input() sortOrder = '';
    @Input() filters: any = {};
    @Input() search = '';
    @Input() page = 1;
    @Input() totalItems = 0;

    @Output() limitChange = new EventEmitter<number | 'all'>();

    @ViewChild('toggleBtn', { static: false }) toggleBtn!: ElementRef;
    @ViewChild('downloadBtnWrapper', { static: false }) downloadBtnWrapper!: ElementRef;

    limitDropdownOpen = false;
    downloadDropdownOpen = false;

    dropdownTop = 0;
    dropdownLeft = 0;
    downloadTop = 0;
    downloadLeft = 0;

    private _selectedLimit: number | 'all' = 25;
    selectedLabel = '25';

    @Input()
    set selectedLimit(val: number | 'all') {
        if (val !== undefined && val !== null) {
            this._selectedLimit = val;
            this.selectedLabel = val === 'all' ? 'All' : String(val);
        }
    }
    get selectedLimit(): number | 'all' {
        return this._selectedLimit;
    }

    options = [
        { label: '25', value: 25 },
        { label: '30', value: 30 },
        { label: '50', value: 50 },
        { label: 'All', value: 'all' as const }
    ];

    toggleLimitDropdown() {
        this.limitDropdownOpen = !this.limitDropdownOpen;
        this.downloadDropdownOpen = false;

        if (this.limitDropdownOpen && this.toggleBtn) {
            const rect = this.toggleBtn.nativeElement.getBoundingClientRect();
            this.dropdownLeft = rect.left;
            this.dropdownTop = rect.top - (this.options.length * 36 + 8);
        }
    }

    toggleDownloadDropdown() {
        this.downloadDropdownOpen = !this.downloadDropdownOpen;
        this.limitDropdownOpen = false;

        if (this.downloadDropdownOpen && this.downloadBtnWrapper) {
            const rect = this.downloadBtnWrapper.nativeElement.getBoundingClientRect();
            const dropdownHeight = 3 * 36 + 8;
            this.downloadLeft = rect.left;
            this.downloadTop = rect.top - dropdownHeight;
        }
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent) {
        const target = event.target as HTMLElement;
        if (!this.toggleBtn?.nativeElement.contains(target) && !target.closest('.download-dropdown') && !target.classList.contains('dropdown-toggle') && !target.classList.contains('export-btn')) {
            this.limitDropdownOpen = false;
            this.downloadDropdownOpen = false;
        }
    }

    selectLimit(opt: { label: string; value: number | 'all' }) {
        this.selectedLimit = opt.value;
        this.selectedLabel = opt.label;
        this.limitChange.emit(opt.value);
        this.limitDropdownOpen = false;
    }

    download(format: 'excel' | 'csv' | 'pdf') {
        if (!this.exportFn) return;
        const formatKey = format.charAt(0).toUpperCase() + format.slice(1).toLowerCase(); // Excel, Csv, Pdf

        const payload: any = {
            [formatKey]: true
        };

        const cleanedPayload = Object.fromEntries(
            Object.entries(payload).filter(([_, value]) => {
                if (value === '' || value === null || value === undefined) return false;
                if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return false;
                return true;
            })
        );
        delete cleanedPayload['limit'];

        this.exportFn(cleanedPayload).subscribe({
            next: (response) => {
                if (response?.data?.url) {
                    const baseUrl = environment.baseUrls.api.replace(/\/$/, '');
                    const fileUrl = baseUrl + (response.data.url.startsWith('/') ? response.data.url : '/' + response.data.url);
                    const link = document.createElement('a');
                    link.href = fileUrl;
                    link.download = ''; // or set a default file name
                    link.target = '_blank';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                } else {
                    alert('Export failed: No file URL received from server.');
                }
            },
            error: (err) => {
                console.error('Export failed', err);
                alert('Export failed: ' + (err?.error?.message || 'Unknown error'));
            }
        });

        this.downloadDropdownOpen = false;
    }

    exportExcel() {
        this.download('excel');
    }

    exportCsv() {
        this.download('csv');
    }

    exportPDF() {
        this.download('pdf');
    }
}
