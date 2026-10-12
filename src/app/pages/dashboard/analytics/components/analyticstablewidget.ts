import { Component, inject, signal } from '@angular/core';
import { ProductService } from '@/pages/service/product.service';
import { Product } from '@/types/product';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
    selector: 'analytics-table-widget',
    standalone: true,
    imports: [CommonModule, TableModule, ButtonModule, RippleModule],
    template: `<div class="card">
        <p-table [value]="products()" [paginator]="true" [rows]="4" [tableStyle]="{ 'min-width': '40rem' }">
            <ng-template #header>
                <tr>
                    <th style="width:5rem">{{ t('label.image', 'Image') }}</th>
                    <th pSortableColumn="name" style="min-width:14rem">
                        {{ t('label.name', 'Name') }}
                        <p-sortIcon field="name"></p-sortIcon>
                    </th>
                    <th pSortableColumn="category" style="min-width:8rem">
                        {{ t('label.category', 'Category') }}
                        <p-sortIcon field="category"></p-sortIcon>
                    </th>
                    <th pSortableColumn="price" style="min-width:8rem">
                        {{ t('label.price', 'Price') }}
                        <p-sortIcon field="price"></p-sortIcon>
                    </th>
                    <th style="width:5rem">{{ t('label.view', 'View') }}</th>
                </tr>
            </ng-template>
            <ng-template #body let-product>
                <tr>
                    <td>
                        <img [src]="'/images/product/' + product.image" [alt]="product.image" width="50px" class="shadow-4" />
                    </td>
                    <td>
                        {{ product.name }}
                    </td>
                    <td>
                        {{ product.category }}
                    </td>
                    <td>
                        {{ product.price | currency: 'USD' }}
                    </td>
                    <td>
                        <button pRipple pButton type="button" icon="pi pi-search" rounded text class="mb-1"></button>
                    </td>
                </tr>
            </ng-template>
        </p-table>
    </div>`,
    providers: [ProductService]
})
export class AnalyticsTableWidget {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    products = signal<Product[]>([]);

    constructor(public productService: ProductService) {
        this.productService.getProducts().then((data: any) => {
            this.products.set(data);
        });
    }
}
