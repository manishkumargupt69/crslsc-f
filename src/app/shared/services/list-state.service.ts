import { Injectable } from '@angular/core';

export interface ListState {
  filterModel: any;
  sortModel: any;
  page: number;
  searchString: string;
  selectedRow: any;
}

@Injectable({ providedIn: 'root' })
export class ListStateService {
  private readonly states = new Map<string, ListState>();
  private readonly extras = new Map<string, any>();

  save(tableKey: string, state: ListState): void {
    this.states.set(tableKey, { ...state });
  }

  get(tableKey: string): ListState | null {
    return this.states.get(tableKey) ?? null;
  }

  clear(tableKey: string): void {
    this.states.delete(tableKey);
  }

  clearAll(): void {
    this.states.clear();
    this.extras.clear();
  }

  saveExtra(key: string, data: any): void {
    this.extras.set(key, data);
  }

  getExtra(key: string): any {
    return this.extras.get(key) ?? null;
  }

  clearExtra(key: string): void {
    this.extras.delete(key);
  }
}
