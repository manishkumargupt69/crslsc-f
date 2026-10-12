import { Component } from '@angular/core';
import { IFilterAngularComp } from 'ag-grid-angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
@Component({
    selector: 'app-custom-dropdown-filter',
    standalone: true,
    imports: [CommonModule, FormsModule, DropdownModule],
    styleUrls: ['./custom-dropdown-filter.component.scss'],
    template: `
        <div style="min-width:220px;max-width:300px;padding:16px;background:#fff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.12);display:flex;flex-direction:column;align-items:stretch;">
            <label style="margin-bottom:8px;">Select Mode</label>
            <p-dropdown 
                [options]="dropdownOptions" 
                [(ngModel)]="selected" 
                (onChange)="onChange()"
                (onShow)="onDropdownShow($event)"
                [showClear]="true"
                [style]="{width: '100%'}"
                placeholder="All"
                optionLabel="label"
                optionValue="value"
                 [appendTo]="'body'"
                 [panelStyle]="{ left: '50%', transform: 'translateX(-50%)' }"
                ></p-dropdown>
        </div>
    `
})
export class CustomDropdownFilterComponent implements IFilterAngularComp {
    params: any;
    values: string[] = [];
    selected: string = '';
    dropdownOptions: { label: string, value: string }[] = [];



    agInit(params: any): void {
        this.params = params;
        this.values = params.filterValues || [];
        this.dropdownOptions = [
            { label: 'All', value: '' },
            ...this.values.map(v => ({ label: v, value: v }))
        ];
     }

    onDropdownShow(event: any): void {
        setTimeout(() => {
            // Try to use event.overlay (PrimeNG 13+), fallback to DOM query
            let panel: HTMLElement | null = null;
            if (event && event.overlay) {
                panel = event.overlay as HTMLElement;
            } else {
                const panels = document.querySelectorAll('.p-dropdown-panel.p-connected');
                if (panels.length > 0) {
                    panel = panels[panels.length - 1] as HTMLElement;
                }
            }
            // Find the dropdown box related to this panel
            let dropdownBox: HTMLElement | null = null;
            if (event && event.originalEvent && event.originalEvent.target) {
                // Try to find the closest .p-dropdown from the trigger
                dropdownBox = (event.originalEvent.target as HTMLElement).closest('.p-dropdown.p-component') as HTMLElement;
            }
            // Fallback: use the first dropdown in the DOM
            if (!dropdownBox) {
                dropdownBox = document.querySelector('.p-dropdown.p-component') as HTMLElement;
            }
            if (dropdownBox && panel) {
                panel.style.width = dropdownBox.offsetWidth + 'px';
                panel.style.minWidth = dropdownBox.offsetWidth + 'px';
                panel.style.maxWidth = dropdownBox.offsetWidth + 'px';
            }
        }, 0);
    }

    isFilterActive(): boolean {
        return !!this.selected;
    }

    doesFilterPass(params: any): boolean {
        return !this.selected || params.data[this.params.colDef.field] === this.selected;
    }

    getModel() {
        return { value: this.selected };
    }

    setModel(model: any): void {
        this.selected = model ? model.value : '';
    }

    onChange() {
        this.params.filterChangedCallback();
    }
}
