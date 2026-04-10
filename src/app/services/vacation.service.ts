import { Injectable, signal } from '@angular/core';
import { VacationPeriod } from '../models/models';

const STORAGE_KEY = 'vacation-planner-periods';

@Injectable({ providedIn: 'root' })
export class VacationService {
  private readonly _periods = signal<VacationPeriod[]>(this.loadFromStorage());

  readonly periods = this._periods.asReadonly();

  addPeriod(days: number): void {
    if (days <= 0) return;
    this._periods.update((list) => {
      const nextId = list.length > 0 ? Math.max(...list.map((p) => p.id)) + 1 : 1;
      const updated = [...list, { id: nextId, days }];
      this.saveToStorage(updated);
      return updated;
    });
  }

  removePeriod(id: number): void {
    this._periods.update((list) => {
      const updated = list.filter((p) => p.id !== id);
      this.saveToStorage(updated);
      return updated;
    });
  }

  updatePeriod(id: number, days: number): void {
    if (days <= 0) return;
    this._periods.update((list) => {
      const updated = list.map((p) => (p.id === id ? { ...p, days } : p));
      this.saveToStorage(updated);
      return updated;
    });
  }

  reorderPeriods(periods: VacationPeriod[]): void {
    this._periods.set(periods);
    this.saveToStorage(periods);
  }

  importPeriods(periods: VacationPeriod[]): void {
    this._periods.set(periods);
    this.saveToStorage(periods);
  }

  clearPeriods(): void {
    this._periods.set([]);
    this.saveToStorage([]);
  }

  private saveToStorage(periods: VacationPeriod[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(periods));
    } catch {
      // localStorage not available
    }
  }

  private loadFromStorage(): VacationPeriod[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as VacationPeriod[];
    } catch {
      return [];
    }
  }
}
