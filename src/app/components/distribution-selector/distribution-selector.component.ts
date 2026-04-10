import { Component, input, output, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VacationDistribution } from '../../models/models';

@Component({
  selector: 'app-distribution-selector',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card">
      <h2>📋 Distribuições de Férias</h2>
      <p class="hint">
        Informe as possíveis divisões de dias (ex: CLT permite 30 dias em 2 ou 3
        períodos). O app calculará qual distribuição rende mais descanso.
      </p>

      <!-- Number of periods -->
      <div class="dist-config">
        <label class="config-label">Nº de períodos:</label>
        <div class="period-count-btns">
          @for (n of [1, 2, 3]; track n) {
            <button
              class="count-btn"
              [class.active]="numPeriods() === n"
              (click)="setNumPeriods(n)"
            >{{ n }}</button>
          }
        </div>
      </div>

      <!-- Add distribution row -->
      <form class="dist-add-form" (ngSubmit)="addDistribution()">
        @for (i of periodIndexes(); track i) {
          <div class="dist-input-group">
            <label class="dist-input-label">P{{ i + 1 }}</label>
            <input
              type="number"
              [(ngModel)]="newSplits[i]"
              [name]="'split' + i"
              min="1"
              max="365"
              required
              placeholder="dias"
              class="input input-days"
            />
          </div>
        }
        <button type="submit" class="btn btn-primary btn-sm">+ Adicionar</button>
      </form>

      <!-- Quick presets -->
      <div class="presets-row">
        <span class="presets-label">Atalhos CLT:</span>
        @for (preset of cltPresets(); track preset.label) {
          <button class="preset-btn" (click)="addPreset(preset.splits)">
            {{ preset.label }}
          </button>
        }
        <button class="btn btn-sm btn-outline" (click)="addAllClt()">Todos CLT</button>
      </div>

      <!-- Distribution table -->
      @if (distributions().length === 0) {
        <p class="empty-state">Nenhuma distribuição cadastrada.</p>
      } @else {
        <div class="dist-table-wrap">
        <table class="dist-table">
          <thead>
            <tr>
              <th>#</th>
              @for (i of periodIndexes(); track i) {
                <th>P{{ i + 1 }}</th>
              }
              <th>Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (dist of distributions(); track dist.id; let idx = $index) {
              <tr [class.selected]="selectedId() === dist.id" (click)="select(dist.id)">
                <td class="row-num">{{ idx + 1 }}</td>
                @for (days of paddedSplits(dist); track $index) {
                  <td class="days-cell">{{ days ?? '—' }}</td>
                }
                <td class="total-cell">{{ total(dist) }}</td>
                <td>
                  <button
                    class="btn btn-icon btn-danger-soft"
                    (click)="remove(dist.id, $event)"
                    title="Remover"
                  >✕</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
        </div>
        <p class="dist-hint">Clique em uma linha para selecioná-la manualmente, ou calcule todas.</p>
      }
    </section>
  `,
  styles: [`
    .dist-config {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.9rem;
    }
    .config-label { font-size: 0.82rem; color: var(--color-text-muted); font-weight: 500; }
    .period-count-btns { display: flex; gap: 0.35rem; }
    .count-btn {
      width: 32px; height: 32px;
      border-radius: 50%;
      border: 2px solid var(--color-border);
      background: var(--color-surface-alt);
      font-weight: 700; font-size: 0.85rem;
      cursor: pointer; transition: all 0.15s;
      color: var(--color-text);
    }
    .count-btn.active {
      background: var(--color-primary);
      border-color: var(--color-primary);
      color: #fff;
    }

    .dist-add-form {
      display: flex;
      align-items: flex-end;
      gap: 0.5rem;
      flex-wrap: wrap;
      margin-bottom: 0.75rem;
    }
    .dist-input-group { display: flex; flex-direction: column; gap: 2px; }
    .dist-input-label { font-size: 0.7rem; color: var(--color-text-muted); font-weight: 600; }
    .input-days {
      width: 72px;
      padding: 0.38rem 0.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      font-size: 0.85rem;
      text-align: center;
    }

    .presets-row {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
      margin-bottom: 0.85rem;
    }
    .presets-label { font-size: 0.72rem; color: var(--color-text-muted); }
    .preset-btn {
      padding: 2px 8px;
      border-radius: 20px;
      border: 1px solid #c7d7ff;
      background: #f0f5ff;
      color: #2563eb;
      font-size: 0.72rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.1s;
    }
    .preset-btn:hover { background: #dbeafe; }

    .dist-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.82rem;
      margin-bottom: 0.5rem;
    }
    .dist-table-wrap {
      max-height: 180px;
      overflow-y: auto;
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      margin-bottom: 0.5rem;
    }
    .dist-table th {
      text-align: center;
      padding: 5px 8px;
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--color-text-muted);
      border-bottom: 2px solid var(--color-border);
    }
    .dist-table td {
      text-align: center;
      padding: 5px 8px;
      border-bottom: 1px solid var(--color-border);
    }
    .dist-table tr { cursor: pointer; transition: background 0.1s; }
    .dist-table tr:hover { background: #f0f5ff; }
    .dist-table tr.selected { background: #dbeafe; font-weight: 700; }
    .days-cell { color: var(--color-text); font-weight: 600; }
    .total-cell { color: var(--color-primary); font-weight: 700; }
    .row-num { color: var(--color-text-muted); font-size: 0.72rem; }
    .dist-hint { font-size: 0.72rem; color: var(--color-text-muted); margin: 0; }
  `],
})
export class DistributionSelectorComponent {
  readonly distributions = input<VacationDistribution[]>([]);
  readonly selectedId = input<string | null>(null);

  readonly distributionsChange = output<VacationDistribution[]>();
  readonly selectedIdChange = output<string | null>();

  readonly numPeriods = signal(2);
  readonly newSplits: number[] = [14, 16];

  readonly periodIndexes = computed(() =>
    Array.from({ length: this.numPeriods() }, (_, i) => i)
  );

  readonly cltPresets = computed(() => {
    if (this.numPeriods() === 2) {
      return [
        { label: '25+5',  splits: [25, 5]  },
        { label: '24+6',  splits: [24, 6]  },
        { label: '23+7',  splits: [23, 7]  },
        { label: '22+8',  splits: [22, 8]  },
        { label: '21+9',  splits: [21, 9]  },
        { label: '20+10', splits: [20, 10] },
        { label: '15+15', splits: [15, 15] },
        { label: '13+17', splits: [13, 17] },
        { label: '12+18', splits: [12, 18] },
      ];
    }
    if (this.numPeriods() === 3) {
      return [
        { label: '20+5+5',  splits: [20, 5,  5]  },
        { label: '19+6+5',  splits: [19, 6,  5]  },
        { label: '18+7+5',  splits: [18, 7,  5]  },
        { label: '17+8+5',  splits: [17, 8,  5]  },
        { label: '16+9+5',  splits: [16, 9,  5]  },
        { label: '15+10+5', splits: [15, 10, 5]  },
        { label: '14+11+5', splits: [14, 11, 5]  },
        { label: '14+10+6', splits: [14, 10, 6]  },
        { label: '14+9+7',  splits: [14, 9,  7]  },
        { label: '14+8+8',  splits: [14, 8,  8]  },
        { label: '14+7+9',  splits: [14, 7,  9]  },
        { label: '14+6+10', splits: [14, 6,  10] },
      ];
    }
    return [];
  });

  setNumPeriods(n: number): void {
    this.numPeriods.set(n);
    // resize splits array preserving existing values
    while (this.newSplits.length < n) this.newSplits.push(5);
    this.newSplits.length = n;
  }

  addDistribution(): void {
    const splits = this.newSplits.slice(0, this.numPeriods());
    if (splits.some((d) => !d || d <= 0)) return;
    const dist: VacationDistribution = {
      id: crypto.randomUUID(),
      splits: [...splits],
    };
    this.distributionsChange.emit([...this.distributions(), dist]);
  }

  addPreset(splits: number[]): void {
    const dist: VacationDistribution = {
      id: crypto.randomUUID(),
      splits: [...splits],
    };
    this.distributionsChange.emit([...this.distributions(), dist]);
  }

  addAllClt(): void {
    const all = this.cltPresets().map((p) => ({
      id: crypto.randomUUID(),
      splits: [...p.splits],
    }));
    const existing = this.distributions();
    this.distributionsChange.emit([...existing, ...all]);
  }

  remove(id: string, event: Event): void {
    event.stopPropagation();
    const updated = this.distributions().filter((d) => d.id !== id);
    this.distributionsChange.emit(updated);
    if (this.selectedId() === id) {
      this.selectedIdChange.emit(null);
    }
  }

  select(id: string): void {
    const newId = this.selectedId() === id ? null : id;
    this.selectedIdChange.emit(newId);
  }

  total(dist: VacationDistribution): number {
    return dist.splits.reduce((s, d) => s + d, 0);
  }

  paddedSplits(dist: VacationDistribution): (number | null)[] {
    const n = this.numPeriods();
    return Array.from({ length: n }, (_, i) => dist.splits[i] ?? null);
  }
}
