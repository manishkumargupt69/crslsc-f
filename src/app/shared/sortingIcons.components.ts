import { Component } from '@angular/core';
import { IHeaderAngularComp } from 'ag-grid-angular';
import { IHeaderParams } from 'ag-grid-community';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-sort-always-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="custom-header">
      <div class="header-left" (click)="onSortRequested()" [title]="'Click to sort ' + (params.displayName || '')">
        <span class="header-text" [class.header-text--filtered]="isFilterActive">{{ params.displayName }}</span>
        <i [ngClass]="sortIcon" class="sort-icon"></i>
      </div>
      <div
        *ngIf="isFilterEnabled()"
        class="header-right"
        (click)="onMenuClicked($event)"
        [title]="isFilterActive ? 'Filter active on ' + (params.displayName || '') + ' (Click to modify/clear)' : 'Filter ' + (params.displayName || '')">
        <i [ngClass]="isFilterActive ? 'pi pi-filter-fill filter-icon filter-icon--active' : 'pi pi-filter filter-icon'"></i>
      </div>
    </div>
  `,
  styles: [`
    /* Completely remove AG Grid default flex on label container */
    ::ng-deep .ag-header-cell-label {
      display: block !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }

    .custom-header {
      display: flex !important;
      align-items: center !important;
      width: 100% !important;
      padding: 0 8px !important;
      box-sizing: border-box !important;
      user-select: none;
    }

    .header-left {
      display: flex !important;
      align-items: center !important;
      cursor: pointer !important;
      user-select: none !important;
      /* flex-grow 1 to take all space except filter icon */
      flex-grow: 1 !important;
      overflow: hidden;
    }

    .header-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: font-weight 0.2s ease;
    }

    .header-text--filtered {
      font-weight: 700 !important;
    }

    .sort-icon {
      margin-left: 6px !important;
      font-size: 0.8em !important;
      color: var(--topbar-item-text-color) !important;
      pointer-events: none !important;
      flex-shrink: 0 !important;
    }

    .header-right {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      cursor: pointer !important;
      width: 24px !important;
      min-width: 24px !important;
      height: 24px !important;
      margin-left: auto !important; /* force right edge */
      user-select: none !important;
      flex-shrink: 0 !important;
    }

    .filter-icon {
      font-size: 0.85em !important;
      color: var(--topbar-item-text-color) !important;
      transition: color 0.2s ease;
    }

    .filter-icon--active {
      color: #ef4444 !important;
    }
  `]
})
export class SortAlwaysHeaderComponent implements IHeaderAngularComp {
  params!: IHeaderParams;
  sortIcon = 'pi pi-sort-alt';
  isFilterActive = false;

  private filterListener: (() => void) | null = null;
  private sortListener: (() => void) | null = null;

  agInit(params: IHeaderParams): void {
    this.params = params;
    this.updateSortIcon();
    this.updateFilterState();

    this.sortListener = () => this.updateSortIcon();
    this.filterListener = () => this.updateFilterState();

    this.params.column.addEventListener('sortChanged', this.sortListener);
    this.params.column.addEventListener('filterChanged', this.filterListener);
  }

  refresh(params: IHeaderParams): boolean {
    this.params = params;
    this.updateSortIcon();
    this.updateFilterState();
    return true;
  }

  destroy(): void {
    if (this.params?.column) {
      if (this.sortListener) {
        this.params.column.removeEventListener('sortChanged', this.sortListener);
      }
      if (this.filterListener) {
        this.params.column.removeEventListener('filterChanged', this.filterListener);
      }
    }
  }

  updateSortIcon() {
    const sort = this.params.column.getSort();
    if (sort === 'asc') {
      this.sortIcon = 'pi pi-sort-amount-up';
    } else if (sort === 'desc') {
      this.sortIcon = 'pi pi-sort-amount-down';
    } else {
      this.sortIcon = 'pi pi-sort-alt';
    }
  }

  updateFilterState() {
    if (this.params?.column) {
      this.isFilterActive = this.params.column.isFilterActive();
    }
  }

  onSortRequested() {
    this.params.progressSort();
  }

  onMenuClicked(event: MouseEvent) {
    event.stopPropagation();
    this.params.showColumnMenu(event.currentTarget as HTMLElement);
  }

  isFilterEnabled(): boolean {
    return !!this.params.column.getColDef().filter;
  }
}
