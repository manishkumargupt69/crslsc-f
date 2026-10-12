import { TranslationService } from '@/core/i18n/translation.service';
import {Component, input, output, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { WheelScrollDirective } from '@/shared/directives/wheel-scroll.directive';
import { Ticket } from '../ticket-grid.component';

@Component({
  selector: 'app-ticket-card',
  imports: [CommonModule, DatePipe, TooltipModule, WheelScrollDirective],
  templateUrl: './ticket-card.component.html',
  styleUrl: './ticket-card.component.scss'
})

export class TicketCardComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);

  ticket = input.required<Ticket>();
  isSelected = input<boolean>(false);
  cardClick = output<string>();

  onCardClick() {
    this.cardClick.emit(this.ticket().id);
  }

  onReportedByWheel(event: WheelEvent): void {
    const target = event.currentTarget as HTMLElement;
    if (target && target.scrollWidth > target.clientWidth) {
      event.stopPropagation();
      event.preventDefault();
      target.scrollLeft += event.deltaY * 0.7;
    }
  }

  getTypeStyle(type?: string) {
    const map: Record<string, { bg: string, text: string, border: string }> = {
      BUG: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
      ENHANCEMENT: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
      DATA_REQUEST: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' }
    };
    return map[type ?? ''] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };
  }

  getPriorityColor(priority?: string) {
    const map: Record<string, string> = {
      High: 'text-amber-600',
      Medium: 'text-indigo-600',
      Low: 'text-slate-500'
    };
    return map[priority ?? ''] || 'text-slate-500';
  }

  // getStatusStyle(status?: string): string {
  //   const map: Record<string, string> = {
  //     Draft:      'bg-slate-100 text-slate-600 border-slate-300',
  //     Assigned:   'bg-blue-50 text-blue-700 border-blue-200',
  //     InProgress: 'bg-amber-50 text-amber-700 border-amber-200',
  //     Testing:    'bg-purple-50 text-purple-700 border-purple-200',
  //     Resolved:   'bg-emerald-50 text-emerald-700 border-emerald-200',
  //     Closed:     'bg-red-50 text-red-600 border-red-200',
  //   };
  //   return map[status ?? ''] || 'bg-slate-100 text-slate-500 border-slate-200';
  // }

  getSeverityStyle(severity?: string): string {
    const map: Record<string, string> = {
      Critical: 'bg-red-50 text-red-700 border-red-200',
      High:     'bg-orange-50 text-orange-700 border-orange-200',
      Medium:   'bg-yellow-50 text-yellow-700 border-yellow-200',
      Low:      'bg-slate-50 text-slate-600 border-slate-200',
    };
    return map[severity ?? ''] || 'bg-slate-50 text-slate-500 border-slate-200';
  }

  // In ticket-card.component.ts — add/update these methods:

getInitials(name?: string | null): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

getStatusDot(status?: string): string {
  const map: Record<string, string> = {
    Draft:      'bg-slate-400',
    Open:       'bg-sky-500',
    Assigned:   'bg-blue-500',
    InProgress: 'bg-amber-500',
    ReOpened:   'bg-red-500',
    Testing:    'bg-purple-500',
    Resolved:   'bg-emerald-500',
    Closed:     'bg-red-400',
  };
  return map[status ?? ''] || 'bg-slate-400';
}

getPriorityBadgeStyle(priority?: string): string {
  const map: Record<string, string> = {
    High:   'bg-orange-50 text-orange-700 border-orange-200',
    Medium: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    Low:    'bg-slate-50 text-slate-600 border-slate-200',
  };
  return map[priority ?? ''] || 'bg-slate-50 text-slate-500 border-slate-200';
}

getPriorityDot(priority?: string): string {
  const map: Record<string, string> = {
    High:   'bg-orange-500',
    Medium: 'bg-yellow-500',
    Low:    'bg-slate-400',
  };
  return map[priority ?? ''] || 'bg-slate-400';
}

  getReportedByName(ticket: Ticket): string {
    const rb = ticket?.reportedBy as any;
    if (!rb && !ticket?.createdBy) return '-';
    if (typeof rb === 'string') return rb;
    return rb?.fullName || rb?.nameCode || rb?.name || ticket?.createdBy || '-';
  }

  getAssigneeName(ticket: Ticket): string {
    const at = ticket?.assignedTo as any;
    if (!at) return '';
    if (typeof at === 'string') return at;
    return at?.name || at?.nameCode || '';
  }

  // Update getStatusStyle to add Open + ReOpened:
  getStatusStyle(status?: string): string {
    const map: Record<string, string> = {
      Draft:      'bg-slate-100 text-slate-600 border-slate-300',
      Open:       'bg-sky-50 text-sky-700 border-sky-200',
      Assigned:   'bg-blue-50 text-blue-700 border-blue-200',
      InProgress: 'bg-amber-50 text-amber-700 border-amber-200',
      ReOpened:   'bg-red-50 text-red-600 border-red-200',
      Testing:    'bg-purple-50 text-purple-700 border-purple-200',
      Resolved:   'bg-emerald-50 text-emerald-700 border-emerald-200',
      Closed:     'bg-red-50 text-red-600 border-red-200',
    };
    return map[status ?? ''] || 'bg-slate-100 text-slate-500 border-slate-200';
  }
}





