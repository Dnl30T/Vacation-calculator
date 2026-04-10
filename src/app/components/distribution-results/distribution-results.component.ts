import { Component, input, output } from '@angular/core';
import { DistributionResult } from '../../models/models';

const PERIOD_COLORS = [
  '#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6',
  '#06b6d4', '#ef4444', '#14b8a6', '#f97316', '#6366f1',
];

@Component({
  selector: 'app-distribution-results',
  standalone: true,
  template: `
    @if (results().length > 0) {
      <section class="dist-results-section">
        <h3 class="dist-results-title">🏆 Ranking das Distribuições</h3>
        <p class="dist-results-sub">
          {{ results().length }} distribuição(ões) avaliada(s) — ordenadas por eficiência.
          Clique em uma para ver no calendário.
        </p>

        <div class="dist-results-list">
          @for (item of results(); track item.distribution.id; let i = $index) {
            <div
              class="dist-result-card"
              [class.is-best]="i === 0"
              [class.is-selected]="selectedId() === item.distribution.id"
              (click)="select(item)"
            >
              <!-- Rank badge -->
              <div class="rank-badge" [class.gold]="i === 0" [class.silver]="i === 1" [class.bronze]="i === 2">
                {{ i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#' + (i + 1) }}
              </div>

              <!-- Splits -->
              <div class="dist-splits">
                @for (days of item.distribution.splits; track $index; let si = $index) {
                  <span class="split-chip" [style.background]="periodColor(si)">
                    P{{ si + 1 }}: {{ days }}d
                  </span>
                }
                <span class="split-total">= {{ total(item) }}d</span>
              </div>

              <!-- Period dates -->
              <div class="dist-period-dates">
                @for (p of item.result.periods; track p.periodId) {
                  <span class="period-date-chip">
                    {{ formatDate(p.start) }} → {{ formatDate(p.end) }}
                  </span>
                }
              </div>

              <!-- Metrics -->
              <div class="dist-metrics">
                <div class="dist-metric">
                  <span class="dm-value">{{ item.result.efficiency.score }}</span>
                  <span class="dm-label">score</span>
                </div>
                <div class="dist-metric">
                  <span class="dm-value">{{ item.result.efficiency.multiplier }}×</span>
                  <span class="dm-label">retorno</span>
                </div>
                <div class="dist-metric">
                  <span class="dm-value">{{ item.result.totalDaysAtHome }}</span>
                  <span class="dm-label">dias em casa</span>
                </div>
                <div class="dist-metric">
                  <span class="dm-value">+{{ item.result.efficiency.bonusDays }}</span>
                  <span class="dm-label">bônus</span>
                </div>
              </div>

              <!-- Score bar -->
              <div class="score-bar-track">
                <div
                  class="score-bar-fill"
                  [style.width.%]="item.result.efficiency.score"
                  [style.background]="scoreColor(item.result.efficiency.score)"
                ></div>
              </div>
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: [`
    .dist-results-section { display: flex; flex-direction: column; gap: 0.75rem; }

    .dist-results-title { font-size: 1rem; font-weight: 700; margin: 0; color: var(--color-text); }
    .dist-results-sub { font-size: 0.8rem; color: var(--color-text-muted); margin: 0; }

    .dist-results-list { display: flex; flex-direction: column; gap: 0.6rem; max-height: 600px; overflow-y: auto; }

    .dist-result-card {
      background: var(--color-surface);
      border: 2px solid var(--color-border);
      border-radius: 12px;
      padding: 0.75rem 1rem;
      cursor: pointer;
      transition: border-color 0.15s, box-shadow 0.15s;
      display: grid;
      grid-template-columns: 2.5rem 1fr;
      grid-template-rows: auto auto auto auto;
      column-gap: 0.75rem;
      row-gap: 0.4rem;
      align-items: start;
    }

    .dist-result-card:hover { border-color: #93c5fd; box-shadow: 0 2px 8px rgba(37,99,235,0.1); }
    .dist-result-card.is-best { border-color: #f59e0b; background: #fffbeb; }
    .dist-result-card.is-selected { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.2); }

    .rank-badge {
      grid-row: 1 / 3;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      font-weight: 800;
      padding-top: 2px;
    }
    .rank-badge:not(.gold):not(.silver):not(.bronze) {
      font-size: 0.78rem;
      color: var(--color-text-muted);
    }

    .dist-splits {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
      align-items: center;
    }

    .split-chip {
      color: #fff;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 20px;
    }

    .split-total { font-size: 0.72rem; color: var(--color-text-muted); font-weight: 500; }

    .dist-period-dates {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
      grid-column: 2;
    }

    .period-date-chip {
      font-size: 0.72rem;
      background: var(--color-surface-alt);
      border: 1px solid var(--color-border);
      border-radius: 6px;
      padding: 1px 7px;
      color: var(--color-text);
    }

    .dist-metrics {
      display: flex;
      gap: 0.75rem;
      grid-column: 2;
      flex-wrap: wrap;
    }

    .dist-metric { text-align: center; }
    .dm-value { display: block; font-size: 1rem; font-weight: 800; color: var(--color-text); }
    .dm-label { display: block; font-size: 0.62rem; color: var(--color-text-muted); }

    .score-bar-track {
      grid-column: 2;
      height: 6px;
      background: var(--color-surface-alt);
      border-radius: 99px;
      overflow: hidden;
      border: 1px solid var(--color-border);
    }

    .score-bar-fill {
      height: 100%;
      border-radius: 99px;
      transition: width 0.6s ease;
    }
  `],
})
export class DistributionResultsComponent {
  readonly results = input<DistributionResult[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly selectionChange = output<DistributionResult>();

  periodColor(index: number): string {
    return PERIOD_COLORS[index % PERIOD_COLORS.length];
  }

  scoreColor(score: number): string {
    if (score >= 70) return 'linear-gradient(90deg, #22c55e, #16a34a)';
    if (score >= 45) return 'linear-gradient(90deg, #f59e0b, #d97706)';
    if (score >= 20) return 'linear-gradient(90deg, #fb923c, #ea580c)';
    return 'linear-gradient(90deg, #ef4444, #dc2626)';
  }

  total(item: DistributionResult): number {
    return item.distribution.splits.reduce((s, d) => s + d, 0);
  }

  formatDate(dateStr: string): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
    });
  }

  select(item: DistributionResult): void {
    this.selectionChange.emit(item);
  }
}
