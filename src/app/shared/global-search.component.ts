import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, OnDestroy, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule],
  template: `
    <div class="global-search">
      <input
        pInputText
        type="text"
        [placeholder]="placeholder || 'Search...'"
        [(ngModel)]="searchString"
        (ngModelChange)="onInputChange($event)"
        class="global-search-input"
      />
      <i
        *ngIf="searchString"
        class="pi pi-times global-search-clear-icon"
        (click)="clearSearch()"
      ></i>
      <i class="pi pi-search global-search-icon" *ngIf="!searchString"></i>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }
    .global-search {
      position: relative;
      width: clamp(11rem, 24vw, 14rem);
      min-width: 9rem;
      max-width: 100%;
    }
    .global-search-input {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      height: 2rem;
      font-size: 13px;
      border-radius: 6px;
      padding-right: 2rem;
    }
    .global-search-icon {
      position: absolute;
      right: 0.65rem;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 12px;
      pointer-events: none;
    }
    .global-search-clear-icon {
      position: absolute;
      right: 0.65rem;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 12px;
      cursor: pointer;
    }
    .global-search-clear-icon:hover {
      color: #334155;
    }
    @media (max-width: 768px) {
      .global-search {
        width: 100%;
        min-width: 0;
      }
    }
  `]
})
export class GlobalSearchComponent implements OnInit, OnChanges, OnDestroy {
  @Input() placeholder: string = 'Search...';
  @Input() searchStringValue: string = '';
  @Output() search = new EventEmitter<string>();
  searchString: string = '';

  private searchSubject = new Subject<string>();
  private subscription: Subscription = new Subscription();

  ngOnInit() {
    this.searchString = this.searchStringValue;
    this.subscription = this.searchSubject.pipe(
      debounceTime(800),
      distinctUntilChanged()
    ).subscribe(value => {
      this.search.emit(value.trim());
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['searchStringValue'] && !changes['searchStringValue'].firstChange) {
      this.searchString = changes['searchStringValue'].currentValue ?? '';
    }
  }

  clearSearch(): void {
    this.searchString = '';
    this.searchSubject.next('');
    this.search.emit('');
  }

  onInputChange(value: string) {
    this.searchSubject.next(value);
    if (value.length === 0) {
      // Emit immediately if cleared
      this.search.emit('');
    }
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }
} 
