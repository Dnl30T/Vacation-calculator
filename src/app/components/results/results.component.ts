import { Component, computed, input } from '@angular/core';
import { OptimizationResult } from '../../models/models';

const PERIOD_COLORS = [
  '#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6',
  '#06b6d4', '#ef4444', '#14b8a6', '#f97316', '#6366f1',
];

@Component({
  selector: 'app-results',
  standalone: true,
  template: `
    @if (result(); as r) {
      <section class="results-section">

        <!-- Efficiency Bar -->
        <div class="efficiency-card">
          <div class="efficiency-header">
            <div class="efficiency-label">
              <span class="eff-icon">⚡</span>
              <span class="eff-title">Eficiência do Planejamento</span>
              <span class="eff-badge" [class]="efficiencyClass()">
                {{ efficiencyLabel() }}
              </span>
            </div>
            <div class="eff-stats">
              <span class="eff-multiplier">{{ r.efficiency.multiplier }}×</span>
              <span class="eff-sub">por dia gasto</span>
            </div>
          </div>

          <div class="efficiency-bar-track">
            <div
              class="efficiency-bar-fill"
              [style.width.%]="r.efficiency.score"
              [style.background]="efficiencyGradient()"
            ></div>
          </div>

          <div class="efficiency-details">
            <span class="eff-detail">
              🏖️ <strong>{{ r.efficiency.effectiveVacationDays }}</strong> dias de férias consumidos
            </span>
            <span class="eff-detail">
              🎁 <strong>+{{ r.efficiency.bonusDays }}</strong> dias bônus (fins de semana / feriados)
            </span>
            <span class="eff-detail eff-score-text">
              Pontuação: <strong>{{ r.efficiency.score }}/100</strong>
            </span>
          </div>
        </div>

        <!-- Period cards -->
        <h3 class="results-title">Períodos Otimizados</h3>
        <div class="results-grid">
          @for (period of r.periods; track period.periodId; let i = $index) {
            <div class="result-card" [style.border-left-color]="periodColor(i)">
              <div class="result-card-header" [style.background]="periodColor(i) + '18'">
                <span class="result-badge" [style.background]="periodColor(i)">
                  Período {{ period.periodId }}
                </span>
                <span class="result-vdays">{{ period.vacationDays }} dias de férias</span>
              </div>
              <div class="result-card-body">
                <div class="result-dates">
                  <span class="date-line">📅 {{ formatDate(period.start) }}</span>
                  <span class="date-arrow">→</span>
                  <span class="date-line">{{ formatDate(period.end) }}</span>
                </div>
                <div class="result-metrics">
                  <div class="metric">
                    <span class="metric-value">{{ period.daysAtHome }}</span>
                    <span class="metric-label">dias em casa</span>
                  </div>
                  <div class="metric">
                    <span class="metric-value">{{ period.continuousDays }}</span>
                    <span class="metric-label">dias contínuos</span>
                  </div>
                  <div class="metric">
                    <span class="metric-value">+{{ period.daysAtHome - period.effectiveVacationDays }}</span>
                    <span class="metric-label">dias bônus</span>
                  </div>
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Totals -->
        <div class="totals-row">
          <div class="total-stat">
            <span class="total-value">{{ r.totalDaysAtHome }}</span>
            <span class="total-label">total em casa</span>
          </div>
          <div class="total-stat">
            <span class="total-value">{{ r.totalContinuousDays }}</span>
            <span class="total-label">dias contínuos totais</span>
          </div>
          <div class="total-stat">
            <span class="total-value">{{ r.periods.length }}</span>
            <span class="total-label">períodos</span>
          </div>
          <button class="btn btn-outline btn-sm" (click)="exportJson()">⬇ Exportar JSON</button>
        </div>
      </section>
    }
  `,
  styles: [`
    .results-section { display: flex; flex-direction: column; gap: 1.25rem; }

    /* ── Efficiency Card ── */
    .efficiency-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 1.25rem 1.5rem;
    }

    .efficiency-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 0.9rem;
    }

    .efficiency-label { display: flex; align-items: center; gap: 0.5rem; }
    .eff-icon { font-size: 1.25rem; }
    .eff-title { font-weight: 700; font-size: 1rem; color: var(--text); }

    .eff-badge {
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 0.72rem;
      font-weight: 700;
    }
    .eff-badge.low    { background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; }
    .eff-badge.medium { background: #fffbeb; color: #d97706; border: 1px solid #fcd34d; }
    .eff-badge.good   { background: #f0fdf4; color: #16a34a; border: 1px solid #86efac; }
    .eff-badge.great  { background: #ecfdf5; color: #059669; border: 1px solid #6ee7b7; }

    .eff-stats { text-align: right; }
    .eff-multiplier { font-size: 2rem; font-weight: 800; color: var(--text); line-height: 1; }
    .eff-sub { font-size: 0.72rem; color: var(--text-muted); display: block; }

    .efficiency-bar-track {
      height: 14px;
      background: var(--surface-alt);
      border-radius: 99px;
      overflow: hidden;
      margin-bottom: 0.75rem;
      border: 1px solid var(--border);
    }

    .efficiency-bar-fill {
      height: 100%;
      border-radius: 99px;
      transition: width 0.8s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .efficiency-details {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .eff-detail { font-size: 0.82rem; color: var(--text-muted); }
    .eff-score-text { margin-left: auto; }

    /* ── Period Cards ── */
    .results-title {
      font-size: 1rem;
      font-weight: 700;
      color: var(--text);
      margin: 0;
    }

    .results-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 1rem;
    }

    .result-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid;
      border-radius: 12px;
      overflow: hidden;
    }

    .result-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.6rem 1rem;
    }

    .result-badge {
      color: #fff;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .result-vdays { font-size: 0.78rem; color: var(--text-muted); font-weight: 500; }

    .result-card-body { padding: 0.75rem 1rem; }

    .result-dates {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin-bottom: 0.75rem;
      flex-wrap: wrap;
    }

    .date-line { font-size: 0.82rem; color: var(--text); font-weight: 500; }
    .date-arrow { color: var(--text-muted); }

    .result-metrics {
      display: flex;
      gap: 0.5rem;
    }

    .metric {
      flex: 1;
      background: var(--surface-alt);
      border-radius: 8px;
      padding: 0.5rem;
      text-align: center;
      border: 1px solid var(--border);
    }

    .metric-value { display: block; font-size: 1.2rem; font-weight: 800; color: var(--text); }
    .metric-label { display: block; font-size: 0.65rem; color: var(--text-muted); font-weight: 500; }

    /* ── Totals ── */
    .totals-row {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      flex-wrap: wrap;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1rem 1.5rem;
    }

    .total-stat { text-align: center; }
    .total-value { display: block; font-size: 1.5rem; font-weight: 800; color: var(--text); }
    .total-label { display: block; font-size: 0.72rem; color: var(--text-muted); }
  `],
})
export class ResultsComponent {
  readonly result = input<OptimizationResult | null>(null);

  efficiencyClass = computed(() => {
    const s = this.result()?.efficiency.score ?? 0;
    if (s >= 70) return 'great';
    if (s >= 45) return 'good';
    if (s >= 20) return 'medium';
    return 'low';
  });

  efficiencyLabel = computed(() => {
    const s = this.result()?.efficiency.score ?? 0;
    if (s >= 70) return '🌟 Excelente';
    if (s >= 45) return '👍 Bom';
    if (s >= 20) return '⚠️ Regular';
    return '❌ Baixo';
  });

  efficiencyGradient(): string {
    const s = this.result()?.efficiency.score ?? 0;
    if (s >= 70) return 'linear-gradient(90deg, #22c55e, #16a34a)';
    if (s >= 45) return 'linear-gradient(90deg, #f59e0b, #d97706)';
    if (s >= 20) return 'linear-gradient(90deg, #fb923c, #ea580c)';
    return 'linear-gradient(90deg, #ef4444, #dc2626)';
  }

  periodColor(index: number): string {
    return PERIOD_COLORS[index % PERIOD_COLORS.length];
  }

  formatDate(dateStr: string): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('pt-BR', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
  }

  exportJson(): void {
    const r = this.result();
    if (!r) return;
    const json = JSON.stringify(
      r.periods.map((p) => ({
        periodoId: p.periodId,
        inicio: p.start,
        fim: p.end,
        diasEmCasa: p.daysAtHome,
        diasContinuos: p.continuousDays,
        diasFeriasConsumidos: p.effectiveVacationDays,
      })),
      null,
      2
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'planejamento-ferias.json';
    a.click();
    URL.revokeObjectURL(url);
  }
}

