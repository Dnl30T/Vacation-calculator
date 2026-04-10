import { Component, inject, signal } from '@angular/core';
import { HolidayService } from './services/holiday.service';
import { VacationService } from './services/vacation.service';
import { OptimizationService } from './services/optimization.service';
import {
  DistributionResult,
  OptimizationResult,
  VacationDistribution,
  DEFAULT_WEIGHTS,
} from './models/models';
import { HolidaysComponent } from './components/holidays/holidays.component';
import { VacationPeriodsComponent } from './components/vacation-periods/vacation-periods.component';
import { ResultsComponent } from './components/results/results.component';
import { CalendarComponent } from './components/calendar/calendar.component';
import { DistributionSelectorComponent } from './components/distribution-selector/distribution-selector.component';
import { DistributionResultsComponent } from './components/distribution-results/distribution-results.component';

export type PlanMode = 'manual' | 'distribution';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    HolidaysComponent,
    VacationPeriodsComponent,
    ResultsComponent,
    CalendarComponent,
    DistributionSelectorComponent,
    DistributionResultsComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly holidayService = inject(HolidayService);
  private readonly vacationService = inject(VacationService);
  private readonly optimizationService = inject(OptimizationService);

  /** Which planning mode is active */
  readonly mode = signal<PlanMode>('manual');

  /** Manual mode state */
  readonly result = signal<OptimizationResult | null>(null);

  /** Distribution mode state */
  readonly distributions = signal<VacationDistribution[]>([]);
  readonly distributionResults = signal<DistributionResult[]>([]);
  readonly selectedDistributionId = signal<string | null>(null);
  readonly selectedResult = signal<OptimizationResult | null>(null);

  readonly isCalculating = signal(false);
  readonly year = signal(new Date().getFullYear());
  readonly errorMessage = signal<string | null>(null);

  setMode(m: PlanMode): void {
    this.mode.set(m);
    this.errorMessage.set(null);
  }

  calculate(): void {
    if (this.mode() === 'manual') {
      this.calculateManual();
    } else {
      this.calculateDistributions();
    }
  }

  private calculateManual(): void {
    const periods = this.vacationService.periods();
    const holidays = this.holidayService.holidays();

    if (periods.length === 0) {
      this.errorMessage.set('Adicione ao menos um período de férias antes de calcular.');
      return;
    }

    this.errorMessage.set(null);
    this.isCalculating.set(true);

    queueMicrotask(() => {
      try {
        const result = this.optimizationService.optimize(
          periods,
          holidays,
          this.year(),
          DEFAULT_WEIGHTS
        );
        this.result.set(result);
      } catch (err) {
        this.errorMessage.set('Erro ao calcular o planejamento. Verifique os dados.');
        console.error(err);
      } finally {
        this.isCalculating.set(false);
      }
    });
  }

  private calculateDistributions(): void {
    const dists = this.distributions();
    const holidays = this.holidayService.holidays();

    if (dists.length === 0) {
      this.errorMessage.set('Adicione ao menos uma distribuição antes de calcular.');
      return;
    }

    this.errorMessage.set(null);
    this.isCalculating.set(true);

    queueMicrotask(() => {
      try {
        const ranked = this.optimizationService.optimizeDistributions(
          dists,
          holidays,
          this.year(),
          DEFAULT_WEIGHTS
        );
        this.distributionResults.set(ranked);
        // Auto-select best
        if (ranked.length > 0) {
          this.selectedDistributionId.set(ranked[0].distribution.id);
          this.selectedResult.set(ranked[0].result);
        }
      } catch (err) {
        this.errorMessage.set('Erro ao calcular. Verifique os dados.');
        console.error(err);
      } finally {
        this.isCalculating.set(false);
      }
    });
  }

  onDistributionSelected(item: DistributionResult): void {
    const newId = this.selectedDistributionId() === item.distribution.id
      ? null
      : item.distribution.id;
    this.selectedDistributionId.set(newId);
    this.selectedResult.set(newId ? item.result : null);
  }

  /** Current result driving the calendar (manual or selected distribution) */
  get calendarResult(): OptimizationResult | null {
    return this.mode() === 'manual' ? this.result() : this.selectedResult();
  }

  exportAll(): void {
    const json = this.optimizationService.exportData(
      this.holidayService.holidays(),
      this.vacationService.periods(),
      this.result()
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vacation-planner-data.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  importAll(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const { holidays, periods } = this.optimizationService.importData(
          e.target?.result as string
        );
        this.holidayService.importHolidays(holidays);
        this.vacationService.importPeriods(periods);
        this.result.set(null);
      } catch {
        alert('Arquivo JSON inválido.');
      }
    };
    reader.readAsText(file);
  }
}
