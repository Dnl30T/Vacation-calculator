import { Injectable, signal, computed } from '@angular/core';
import { Holiday } from '../models/models';

const STORAGE_KEY = 'vacation-planner-holidays';

@Injectable({ providedIn: 'root' })
export class HolidayService {
  private readonly _holidays = signal<Holiday[]>(this.loadFromStorage());

  readonly holidays = this._holidays.asReadonly();

  readonly holidayDates = computed(() =>
    new Set(this._holidays().map((h) => h.date))
  );

  addHoliday(date: string, name: string): void {
    if (!date) return;
    const id = crypto.randomUUID();
    this._holidays.update((list) => {
      const updated = [...list, { id, date, name: name || date }].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      this.saveToStorage(updated);
      return updated;
    });
  }

  removeHoliday(id: string): void {
    this._holidays.update((list) => {
      const updated = list.filter((h) => h.id !== id);
      this.saveToStorage(updated);
      return updated;
    });
  }

  isHoliday(date: string): boolean {
    return this.holidayDates().has(date);
  }

  importHolidays(holidays: Omit<Holiday, 'id'>[]): void {
    const mapped = holidays.map((h) => ({ ...h, id: crypto.randomUUID() }));
    const sorted = mapped.sort((a, b) => a.date.localeCompare(b.date));
    this._holidays.set(sorted);
    this.saveToStorage(sorted);
  }

  clearHolidays(): void {
    this._holidays.set([]);
    this.saveToStorage([]);
  }

  private saveToStorage(holidays: Holiday[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(holidays));
    } catch {
      // localStorage not available
    }
  }

  private loadFromStorage(): Holiday[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as Holiday[];
    } catch {
      return [];
    }
  }
}
