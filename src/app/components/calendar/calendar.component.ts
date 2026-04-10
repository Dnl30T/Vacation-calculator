import { Component, computed, inject, input } from '@angular/core';
import { HolidayService } from '../../services/holiday.service';
import { OptimizationResult } from '../../models/models';
import { toDateString, fromDateString, isWeekend, addDays } from '../../services/optimization.service';

interface CalendarDay {
  date: string;
  dayNum: number;
  isCurrentMonth: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  isVacation: boolean;
  isVacationStart: boolean;
  isVacationEnd: boolean;
  isToday: boolean;
  holidayName?: string;
  periodId?: number;
}

interface CalendarMonth {
  year: number;
  month: number;
  name: string;
  weeks: (CalendarDay | null)[][];
}

const PT_MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const PT_DAYS_SHORT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const PERIOD_COLORS = [
  '#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6',
  '#06b6d4', '#ef4444', '#14b8a6', '#f97316', '#6366f1',
];

@Component({
  selector: 'app-calendar',
  standalone: true,
  template: `
    <section class="calendar-section">
      <div class="calendar-header">
        <h2 class="calendar-title">📅 Calendário {{ year() }}</h2>

        <div class="calendar-legend">
          <span class="legend-item">
            <span class="legend-chip vacation-chip">Férias</span>
          </span>
          <span class="legend-item">
            <span class="legend-chip holiday-chip">Feriado</span>
          </span>
          <span class="legend-item">
            <span class="legend-chip weekend-chip">Fim de semana</span>
          </span>
          <span class="legend-item">
            <span class="legend-chip today-chip">Hoje</span>
          </span>
          @if (result()) {
            @for (p of result()!.periods; track p.periodId; let i = $index) {
              <span class="legend-item">
                <span class="legend-period" [style.background]="periodColor(i)">
                  P{{ p.periodId }}
                </span>
              </span>
            }
          }
        </div>
      </div>

      <div class="calendar-grid">
        @for (month of calendar(); track month.month) {
          <div class="month-card">
            <div class="month-title">{{ month.name }}</div>
            <div class="day-headers">
              @for (d of dayHeaders; track $index) {
                <span class="day-header">{{ d }}</span>
              }
            </div>
            @for (week of month.weeks; track $index) {
              <div class="week-row">
                @for (day of week; track $index) {
                  @if (day) {
                    <div
                      class="day-cell"
                      [class.is-weekend]="day.isWeekend && !day.isVacation && !day.isHoliday"
                      [class.is-holiday]="day.isHoliday && !day.isVacation"
                      [class.is-vacation]="day.isVacation"
                      [class.is-vacation-holiday]="day.isVacation && day.isHoliday"
                      [class.is-vacation-start]="day.isVacationStart"
                      [class.is-vacation-end]="day.isVacationEnd"
                      [class.is-today]="day.isToday"
                      [style.background]="day.isVacation ? getPeriodBg(day.periodId) : null"
                      [style.color]="day.isVacation ? '#fff' : null"
                      [title]="buildTitle(day)"
                    >
                      <span class="day-num">{{ day.dayNum }}</span>
                      @if (day.isHoliday) {
                        <span class="holiday-marker" [title]="day.holidayName ?? ''">●</span>
                      }
                    </div>
                  } @else {
                    <div class="day-cell empty"></div>
                  }
                }
              </div>
            }
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .calendar-section {
      background: var(--surface);
      border-radius: 16px;
      padding: 1.5rem;
      border: 1px solid var(--border);
    }

    .calendar-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.25rem;
    }

    .calendar-title {
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--text);
      margin: 0;
      white-space: nowrap;
    }

    .calendar-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }

    .legend-item { display: flex; align-items: center; gap: 0.25rem; }

    .legend-chip {
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.02em;
    }

    .vacation-chip { background: #22c55e22; color: #16a34a; border: 1px solid #22c55e55; }
    .holiday-chip { background: #ef444422; color: #dc2626; border: 1px solid #ef444455; }
    .weekend-chip { background: #3b82f622; color: #2563eb; border: 1px solid #3b82f655; }
    .today-chip { background: #f59e0b22; color: #d97706; border: 1px solid #f59e0b55; }

    .legend-period {
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 0.72rem;
      font-weight: 700;
      color: #fff;
    }

    .calendar-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
    }

    @media (max-width: 1400px) {
      .calendar-grid { grid-template-columns: repeat(3, 1fr); }
    }

    @media (max-width: 900px) {
      .calendar-grid { grid-template-columns: repeat(2, 1fr); }
    }

    @media (max-width: 560px) {
      .calendar-grid { grid-template-columns: 1fr; }
    }

    .month-card {
      background: var(--surface-alt);
      border-radius: 12px;
      padding: 0.75rem;
      border: 1px solid var(--border);
    }

    .month-title {
      font-size: 0.85rem;
      font-weight: 700;
      color: var(--text);
      text-align: center;
      margin-bottom: 0.5rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .day-headers {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      margin-bottom: 2px;
    }

    .day-header {
      font-size: 0.65rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
      padding: 2px 0;
    }

    .week-row {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
    }

    .day-cell {
      aspect-ratio: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 500;
      color: var(--text);
      position: relative;
      cursor: default;
      transition: transform 0.1s;
      margin: 1px;
    }

    .day-cell:not(.empty):hover { transform: scale(1.15); z-index: 2; }

    .day-cell.empty { visibility: hidden; }

    .day-num { line-height: 1; }

    .is-weekend { color: #2563eb; background: #eff6ff; }
    .is-holiday { background: #fef2f2; color: #dc2626; font-weight: 700; }
    .is-vacation { font-weight: 700; }
    .is-vacation-holiday { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.6); }
    .is-today { box-shadow: inset 0 0 0 2px #f59e0b; font-weight: 700; }

    .is-vacation-start { border-radius: 8px 4px 4px 8px; }
    .is-vacation-end { border-radius: 4px 8px 8px 4px; }

    .holiday-marker {
      font-size: 0.45rem;
      line-height: 1;
      margin-top: 1px;
      opacity: 0.9;
    }

    .is-vacation .holiday-marker { color: rgba(255,255,255,0.9); }
    .is-holiday:not(.is-vacation) .holiday-marker { color: #dc2626; }
  `],
})
export class CalendarComponent {
  private readonly holidayService = inject(HolidayService);

  readonly year = input<number>(new Date().getFullYear());
  readonly result = input<OptimizationResult | null>(null);

  readonly dayHeaders = PT_DAYS_SHORT;

  private readonly today = toDateString(new Date());

  readonly calendar = computed(() => this.buildCalendar());

  periodColor(index: number): string {
    return PERIOD_COLORS[index % PERIOD_COLORS.length];
  }

  getPeriodBg(periodId: number | undefined): string {
    if (periodId == null) return 'transparent';
    const r = this.result();
    if (!r) return 'transparent';
    const idx = r.periods.findIndex((p) => p.periodId === periodId);
    return this.periodColor(idx);
  }

  buildTitle(day: CalendarDay): string {
    const parts: string[] = [];
    if (day.holidayName) parts.push(day.holidayName);
    if (day.isVacation && day.periodId != null) parts.push(`Férias - Período ${day.periodId}`);
    if (day.isToday) parts.push('Hoje');
    return parts.join(' · ');
  }

  private buildCalendar(): CalendarMonth[] {
    const year = this.year();
    const holidayMap = new Map<string, string>();
    for (const h of this.holidayService.holidays()) {
      holidayMap.set(h.date, h.name);
    }

    const vacationDates = new Map<string, { id: number; start: string; end: string }>();
    const r = this.result();
    if (r) {
      for (const p of r.periods) {
        const start = fromDateString(p.start);
        const end = fromDateString(p.end);
        let d = new Date(start);
        while (d <= end) {
          const ds = toDateString(d);
          vacationDates.set(ds, { id: p.periodId, start: p.start, end: p.end });
          d = addDays(d, 1);
        }
      }
    }

    return Array.from({ length: 12 }, (_, monthIdx) =>
      this.buildMonth(year, monthIdx, holidayMap, vacationDates)
    );
  }

  private buildMonth(
    year: number,
    monthIdx: number,
    holidayMap: Map<string, string>,
    vacationDates: Map<string, { id: number; start: string; end: string }>
  ): CalendarMonth {
    const firstDay = new Date(year, monthIdx, 1);
    const lastDay = new Date(year, monthIdx + 1, 0);
    const startDow = firstDay.getDay();

    const days: (CalendarDay | null)[] = [];

    for (let i = 0; i < startDow; i++) {
      days.push(null);
    }

    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(year, monthIdx, d);
      const ds = toDateString(date);
      const vc = vacationDates.get(ds);

      days.push({
        date: ds,
        dayNum: d,
        isCurrentMonth: true,
        isWeekend: isWeekend(date),
        isHoliday: holidayMap.has(ds),
        isVacation: !!vc,
        isVacationStart: vc?.start === ds,
        isVacationEnd: vc?.end === ds,
        isToday: ds === this.today,
        holidayName: holidayMap.get(ds),
        periodId: vc?.id,
      });
    }

    while (days.length % 7 !== 0) {
      days.push(null);
    }

    const weeks: (CalendarDay | null)[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return { year, month: monthIdx, name: PT_MONTHS[monthIdx], weeks };
  }
}

