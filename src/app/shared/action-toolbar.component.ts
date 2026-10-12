import { NgIf } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-action-toolbar',
  standalone: true,
  imports: [ButtonModule, TooltipModule, NgIf],
  template: `
  <div class="action-toolbar">
      <div class="toolbar-group toolbar-group-start">
        <button *ngIf="showAdd" pButton class="icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-plus" [pTooltip]="showAddLabel" tooltipPosition="top" [disabled]="!enableAdd" (click)="add.emit()"></button>
        <button *ngIf="showView" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-eye" [pTooltip]="showViewLabel" tooltipPosition="top" (click)="view.emit()"></button>
        <button *ngIf="showEdit" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-pencil" [pTooltip]="showEditLabel" tooltipPosition="top" [disabled]="!enableEdit" (click)="edit.emit()"></button>
        <button *ngIf="showDelete" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-trash" [pTooltip]="showDeleteLabel" tooltipPosition="top" [disabled]="!enableDelete" (click)="delete.emit()"></button>
        <button *ngIf="showPrint" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-print" pTooltip="Print" tooltipPosition="top" [disabled]="!enablePrint" (click)="print.emit()"></button>
        <button *ngIf="showDownload" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-download" pTooltip="Download" tooltipPosition="top" [disabled]="!enableDownload" (click)="download.emit()"></button>
        <button *ngIf="showCustomize" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-table" pTooltip="Customize Table" tooltipPosition="top" [disabled]="!enableCustomize" (click)="customize.emit()"></button>
        <button *ngIf="showClearFilters"
          pButton
          class="p-button-sm icon-only-button bg-gray-300 rounded-lg px-5 py-2 transition-all"
          icon="pi pi-filter-slash"
          pTooltip="Clear Filters"
          tooltipPosition="top"
          [disabled]="!enableClearFilters"
          (click)="clearFilters.emit()">
        </button>
        <button *ngIf="showRetry" pButton class="p-button-sm icon-only-button bg-red-500 rounded-lg px-5 py-2 transition-all" icon="pi pi-refresh" pTooltip="Retry" tooltipPosition="top" [disabled]="!enableRetry" (click)="retry.emit()"></button>
        <!-- Add RFQ, Add PO, Response buttons styled and positioned like Confirm BR, no icon -->
        <button *ngIf="showAddRfq" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Add RFQ" tooltipPosition="top" [disabled]="!enableAddRfq" (click)="addRfq.emit()">
          <i class="pi pi-plus" style="margin-right: 8px;"></i> Add RFQ
        </button>
        <button *ngIf="showAddPo" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="RFQ Response" tooltipPosition="top" [disabled]="!enableAddPo" (click)="addPo.emit()">
          <i class="pi pi-plus" style="margin-right: 8px;"></i> RFQ Response
        </button>
        <button *ngIf="showAddApproval" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Approval" tooltipPosition="top" [disabled]="!enableAddApproval" (click)="addApproval.emit()">
          <i class="pi pi-plus" style="margin-right: 8px;"></i> Approve
        </button>
        <button *ngIf="showRejectApproval" pButton class="p-button-sm bg-red-600 rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Reject" tooltipPosition="top" [disabled]="!enableRejectApproval" (click)="rejectApproval.emit()">
          <i class="pi pi-times" style="margin-right: 8px;"></i> Reject
        </button>
        <button *ngIf="showAddCodeType" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" [pTooltip]="t('buttons.addCodeType', 'Add Code Type')" tooltipPosition="top" [disabled]="!enableAddCodeType" (click)="addCodeType.emit()">
          <i class="pi pi-plus" style="margin-right: 8px;"></i> {{ t('buttons.addCodeType', 'Add Code Type') }}
        </button>

        <button *ngIf="showUpsert" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" [pTooltip]="upsertButtonLabel" tooltipPosition="top" [disabled]="!enableUpsert" (click)="upsert.emit()">
          <i [class]="upsertButtonIcon" style="margin-right: 8px;"></i> {{upsertButtonLabel || ''}}
        </button>
        
        <button *ngIf="button1Show" [label]="button1Label" [icon]="button1Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button1Tooltip" tooltipPosition="top" [disabled]="!button1Enable" (click)="button1Function.emit()">
        </button>

        <button *ngIf="button2Show" [label]="button2Label" [icon]="button2Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button2Tooltip" tooltipPosition="top" [disabled]="!button2Enable" (click)="button2Function.emit()">
        </button>

        <button *ngIf="button3Show" [label]="button3Label" [icon]="button3Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button3Tooltip" tooltipPosition="top" [disabled]="!button3Enable" (click)="button3Function.emit()">
        </button>

        <button *ngIf="button4Show" [label]="button4Label" [icon]="button4Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button4Tooltip" tooltipPosition="top" [disabled]="!button4Enable" (click)="button4Function.emit()">
        </button>

        <button *ngIf="button5Show" [label]="button5Label" [icon]="button5Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button5Tooltip" tooltipPosition="top" [disabled]="!button5Enable" (click)="button5Function.emit()">
        </button>

        <button *ngIf="button6Show" [label]="button6Label" [icon]="button6Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button6Tooltip" tooltipPosition="top" [disabled]="!button6Enable" (click)="button6Function.emit()">
        </button>

        <button *ngIf="button7Show" [label]="button7Label" [icon]="button7Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button7Tooltip" tooltipPosition="top" [disabled]="!button7Enable" (click)="button7Function.emit()">
        </button>

        <button *ngIf="button8Show" [label]="button8Label" [icon]="button8Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button8Tooltip" tooltipPosition="top" [disabled]="!button8Enable" (click)="button8Function.emit()">
        </button>

        <button *ngIf="button9Show" [label]="button9Label" [icon]="button9Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button9Tooltip" tooltipPosition="top" [disabled]="!button9Enable" (click)="button9Function.emit()">
        </button>

        <button *ngIf="button10Show" [label]="button10Label" [icon]="button10Icon" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" style="min-width:120px;" [pTooltip]="button10Tooltip" tooltipPosition="top" [disabled]="!button10Enable" (click)="button10Function.emit()">
        </button>

        <button *ngIf="showResponse" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Response" tooltipPosition="top" [disabled]="!enableResponse" (click)="response.emit()">
          <i class="pi pi-reply" style="margin-right: 8px;"></i> Response
        </button>
        <button *ngIf="showConfirmBr" pButton class="p-button-sm icon-only-button bg-primary rounded-lg px-5 py-2 transition-all" icon="pi pi-check-circle" label="Confirm BR" [pTooltip]="'Confirm selected booking request'" tooltipPosition="top" [disabled]="!enableConfirmBr" (click)="confirmBr.emit()"></button>
        <button *ngIf="showConfirmCn" pButton class="p-button-sm icon-only-button bg-primary rounded-lg px-5 py-2 transition-all" icon="pi pi-check-circle" label="Confirm CN" [pTooltip]="'Confirm selected CN request'" tooltipPosition="top" [disabled]="!enableConfirmCn" (click)="confirmCn.emit()"></button>
      </div>

  <div class="toolbar-group toolbar-group-end">
        <ng-container *ngIf="!isMobile; else mobileBtns">
          <button *ngIf="showDispatch" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Dispatch" tooltipPosition="top" [disabled]="!enableDispatch" (click)="dispatch.emit()">
            <i class="pi pi-send" style="margin-right: 8px;"></i> Dispatch
          </button>
          <button *ngIf="showReceive" pButton class="p-button-sm bg-primary rounded-lg px-5 py-2 font-bold transition-all" style="min-width:120px;" pTooltip="Receive" tooltipPosition="top" [disabled]="!enableReceive" (click)="receive.emit()">
            <i class="pi pi-inbox" style="margin-right: 8px;"></i> Receive
          </button>
        </ng-container>
        <ng-template #mobileBtns>
          <button *ngIf="showDispatch" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-send" [style.background]="'#e53935'" [style.color]="'#fff'" pTooltip="Dispatch" tooltipPosition="top" [disabled]="!enableDispatch" (click)="dispatch.emit()"></button>
          <button *ngIf="showReceive" pButton class="p-button-sm icon-only-button rounded-lg px-5 py-2 transition-all" icon="pi pi-download" [style.background]="'#43a047'" [style.color]="'#fff'" pTooltip="Receive" tooltipPosition="top" [disabled]="!enableReceive" (click)="receive.emit()"></button>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      min-width: 0;
      max-width: 100%;
      flex-shrink: 0;
    }
    :host ::ng-deep .action-toolbar {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      min-width: 0;
      max-width: 100%;
      flex-wrap: nowrap;
      overflow-x: auto;
      overflow-y: hidden;
      white-space: nowrap;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
      scrollbar-color: var(--surface-border, #cbd5e1) transparent;
      padding-bottom: 1px;
    }
    :host ::ng-deep .action-toolbar::-webkit-scrollbar {
      height: 3px;
    }
    :host ::ng-deep .action-toolbar::-webkit-scrollbar-track {
      background: transparent;
    }
    :host ::ng-deep .action-toolbar::-webkit-scrollbar-thumb {
      background: var(--surface-border, #cbd5e1);
      border-radius: 3px;
    }
    :host ::ng-deep .action-toolbar .toolbar-group {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      flex-wrap: nowrap;
      min-width: 0;
      flex-shrink: 0;
    }
    :host ::ng-deep .action-toolbar .toolbar-group:empty {
      display: none;
    }
    :host ::ng-deep .action-toolbar button,
    :host ::ng-deep .action-toolbar .p-button {
      background: var(--topbar-menu-button-bg);
      border: var(--topbar-menu-button-bg);
      color: var(--topbar-menu-button-text-color);
      flex-shrink: 0 !important;
      white-space: nowrap !important;
    }
    :host ::ng-deep .action-toolbar button:hover,
    :host ::ng-deep .action-toolbar .p-button:hover {
      background: var(--topbar-menu-button-hover-bg);
    }
    :host ::ng-deep .action-toolbar .p-button,
    :host ::ng-deep .action-toolbar .p-component {
      font-size: 13px !important;
      min-width: 2rem !important;
      height: 2rem !important;
      border-radius: 6px !important;
    }
    :host ::ng-deep .action-toolbar .icon-only-button {
      padding: 1px 5px !important;
      min-width: 2rem !important;
      height: 2rem !important;
    }
    :host ::ng-deep .action-toolbar i.pi {
      font-size: 13px !important;
      margin-right: 0 !important;
    }
    :host ::ng-deep .action-toolbar .font-bold {
      font-weight: 500 !important;
    }
    @media (max-width: 768px) {
      :host {
        width: 100%;
      }
      :host ::ng-deep .action-toolbar {
        width: 100%;
        flex-wrap: nowrap;
        align-items: center;
      }
      :host ::ng-deep .action-toolbar .toolbar-group {
        width: auto;
        flex-wrap: nowrap;
      }
      :host ::ng-deep .action-toolbar .toolbar-group-end {
        justify-content: flex-start;
      }
    }
  `]
})
export class ActionToolbarComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  @Input() showAddCodeType = false;
  @Input() enableAddCodeType = false;
  @Output() addCodeType = new EventEmitter<void>();

  @Input() showUpsert = false;
  @Input() upsertButtonLabel: string = '';
  @Input() upsertButtonIcon: string = 'pi pi-plus';
  @Input() enableUpsert = false;
  @Output() upsert = new EventEmitter<void>();

  // --- button1 ---
  @Input() button1Show = false;
  @Input() button1Label: string = '';
  @Input() button1Icon: string = 'pi pi-plus';
  @Input() button1Tooltip: string = '';
  @Input() button1Enable = false;
  @Output() button1Function = new EventEmitter<void>();

  // --- button2 ---
  @Input() button2Show = false;
  @Input() button2Label: string = '';
  @Input() button2Icon: string = 'pi pi-plus';
  @Input() button2Tooltip: string = '';
  @Input() button2Enable = false;
  @Output() button2Function = new EventEmitter<void>();

  // --- button3 ---
  @Input() button3Show = false;
  @Input() button3Label: string = '';
  @Input() button3Icon: string = 'pi pi-plus';
  @Input() button3Tooltip: string = '';
  @Input() button3Enable = false;
  @Output() button3Function = new EventEmitter<void>();

  // --- button4 ---
  @Input() button4Show = false;
  @Input() button4Label: string = '';
  @Input() button4Icon: string = 'pi pi-plus';
  @Input() button4Tooltip: string = '';
  @Input() button4Enable = false;
  @Output() button4Function = new EventEmitter<void>();

  // --- button5 ---
  @Input() button5Show = false;
  @Input() button5Label: string = '';
  @Input() button5Icon: string = 'pi pi-plus';
  @Input() button5Tooltip: string = '';
  @Input() button5Enable = false;
  @Output() button5Function = new EventEmitter<void>();

  // --- button6 ---
  @Input() button6Show = false;
  @Input() button6Label: string = '';
  @Input() button6Icon: string = 'pi pi-plus';
  @Input() button6Tooltip: string = '';
  @Input() button6Enable = false;
  @Output() button6Function = new EventEmitter<void>();

  // --- button7 ---
  @Input() button7Show = false;
  @Input() button7Label: string = '';
  @Input() button7Icon: string = 'pi pi-plus';
  @Input() button7Tooltip: string = '';
  @Input() button7Enable = false;
  @Output() button7Function = new EventEmitter<void>();

  // --- button8 ---  
  @Input() button8Show = false;
  @Input() button8Label: string = '';
  @Input() button8Icon: string = 'pi pi-plus';
  @Input() button8Tooltip: string = '';
  @Input() button8Enable = false;
  @Output() button8Function = new EventEmitter<void>();

  // --- button9 ---  
  @Input() button9Show = false;
  @Input() button9Label: string = '';
  @Input() button9Icon: string = 'pi pi-plus';
  @Input() button9Tooltip: string = '';
  @Input() button9Enable = false;
  @Output() button9Function = new EventEmitter<void>();

  // --- button10 ---  
  @Input() button10Show = false;
  @Input() button10Label: string = '';
  @Input() button10Icon: string = 'pi pi-plus';
  @Input() button10Tooltip: string = '';
  @Input() button10Enable = false;
  @Output() button10Function = new EventEmitter<void>();


  @Input() showPrint = false;
  @Input() enablePrint = false;
  @Output() print = new EventEmitter<void>();

  @Input() showDownload = false;
  @Input() enableDownload = false;
  @Output() download = new EventEmitter<void>();

  @Input() showResponse = false;
  @Input() enableResponse = false;
  @Output() response = new EventEmitter<void>();
  

  @Input() showAddPo = false;
  @Input() enableAddPo = false;
  @Output() addPo = new EventEmitter<void>();
  isMobile = window.innerWidth < 768;

  constructor() {
    window.addEventListener('resize', () => {
      this.isMobile = window.innerWidth < 768;
    });
  }
  @Input() showAdd = true;
  @Input() showView = true;
  @Input() showEdit = true;
  @Input() showDelete = true;
  @Input() showAddLabel = 'Add';
  @Input() showViewLabel = 'View';
  @Input() showEditLabel = 'Edit';
  @Input() showDeleteLabel = 'Delete';
  @Input() showCustomize = true;
  @Input() showConfirmBr = false;
  @Input() enableConfirmBr = false;
  @Input() showConfirmCn = false;
  @Input() enableConfirmCn = false;
  @Input() showAddRfq = false;
  @Input() enableAddRfq = false;

  @Input() showDispatch = false;
  @Input() showReceive = false;
  @Input() enableDispatch = true;
  @Input() enableReceive = true;

  @Input() showAddApproval = false;
  @Input() enableAddApproval = false;
  @Output() addApproval = new EventEmitter<void>();
  @Input() showRejectApproval = false;
  @Input() enableRejectApproval = false;
  @Output() rejectApproval = new EventEmitter<void>();

  @Input() enableAdd = false;
  @Input() enableView = true;
  @Input() enableEdit = false;
  @Input() enableDelete = false;
  @Input() enableCustomize = true;

  @Input() showRetry = false;
  @Input() enableRetry = true;
  @Output() retry = new EventEmitter<void>();
  @Input() showClearFilters = true;
  @Input() enableClearFilters = true;


  @Output() add = new EventEmitter<void>();
  @Output() view = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() delete = new EventEmitter<void>();
  @Output() customize = new EventEmitter<void>();

  @Output() confirmBr = new EventEmitter<void>();
  @Output() confirmCn = new EventEmitter<void>();

  @Output() addRfq = new EventEmitter<void>();

  @Output() dispatch = new EventEmitter<void>();
  @Output() receive = new EventEmitter<void>();
  @Output() clearFilters = new EventEmitter<void>();
}

