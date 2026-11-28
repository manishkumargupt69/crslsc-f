import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterFieldComponent } from '../filters/filter-field.component';
import { FilterGroupDef, ReportDef } from '../models/reports.models';
import { translateGroupLabel } from '../models/reports.util';
import { ReportForm } from '../services/report-form.factory';

@Component({
  selector: 'rpt-filter-form',
  standalone: true,
  imports: [ReactiveFormsModule, FilterFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form()" (ngSubmit)="$event.preventDefault()" class="rpt-form">
      @for (g of groups(); track g.id) {
        <div class="rpt-group">
          @if (g.collapsible) {
            <button
              type="button"
              class="rpt-group__head is-toggle flex items-center gap-1.5 w-full text-left font-semibold text-xs text-slate-700 uppercase tracking-wider mb-2 p-0 border-0 bg-transparent cursor-pointer"
              [attr.aria-expanded]="!isCollapsed(g)"
              (click)="toggle(g)">
              <i class="pi text-xs text-primary" [class.pi-chevron-down]="!isCollapsed(g)" [class.pi-chevron-right]="isCollapsed(g)"></i>
              <span>{{ groupLabel(g) }}</span>
            </button>
          }
          @if (!isCollapsed(g)) {
            <div class="rpt-group__grid" [class.is-dynamic]="isDynamic()">
              @for (f of visibleFilters(g); track f.key) {
                <rpt-filter-field [def]="f" [control]="form().controls[f.key]" />
              }
            </div>
          }
        </div>
      }
    </form>
  `,
  styles: [`
    .rpt-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .rpt-group {
      margin: 0;
      container-type: inline-size;
    }
    .rpt-group__grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      row-gap: 0.6rem;
      column-gap: 0.9rem;
      align-items: start;
    }

    @container (max-width: 320px) {
      .rpt-group__grid {
        grid-template-columns: 1fr;
      }
    }

    @container (min-width: 850px) and (max-width: 1199px) {
      .rpt-group__grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @container (min-width: 1200px) and (max-width: 1549px) {
      .rpt-group__grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    @container (min-width: 1550px) {
      .rpt-group__grid {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
  `],
})
export class DynamicFilterFormComponent {
  private readonly i18n = inject(TranslationService);

  readonly report = input.required<ReportDef>();
  readonly form = input.required<ReportForm>();
  readonly hidden = input.required<ReadonlySet<string>>();
  readonly isDynamic = input<boolean>(false);

  private collapsed = signal<ReadonlySet<string>>(new Set());

  groupLabel(g: FilterGroupDef): string {
    this.i18n.language();
    return translateGroupLabel(this.i18n, g);
  }

  readonly groups = computed<FilterGroupDef[]>(() =>
    this.report().filterGroups.filter(g => g.filters.some(f => !this.hidden().has(f.key))));

  visibleFilters = (g: FilterGroupDef) => g.filters.filter(f => !this.hidden().has(f.key));

  isCollapsed(g: FilterGroupDef): boolean {
    const s = this.collapsed();
    return g.collapsible ? (s.has(g.id) ? !g.collapsed : !!g.collapsed) : false;
  }

  /** collapsed set stores groups whose state was flipped from the configured default */
  toggle(g: FilterGroupDef) {
    const next = new Set(this.collapsed());
    next.has(g.id) ? next.delete(g.id) : next.add(g.id);
    this.collapsed.set(next);
  }
}
