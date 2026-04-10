import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VacationService } from '../../services/vacation.service';

@Component({
  selector: 'app-vacation-periods',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card">
      <h2>Períodos de Férias</h2>
      <p class="hint">Os períodos serão utilizados na ordem definida abaixo.</p>

      <form class="input-row" (ngSubmit)="addPeriod()">
        <input
          type="number"
          [(ngModel)]="newDays"
          name="days"
          min="1"
          max="365"
          required
          placeholder="Dias de férias"
          class="input input-sm"
        />
        <button type="submit" class="btn btn-primary">Adicionar Período</button>
      </form>

      @if (vacationService.periods().length === 0) {
        <p class="empty-state">Nenhum período cadastrado.</p>
      } @else {
        <ul class="list">
          @for (period of vacationService.periods(); track period.id; let i = $index) {
            <li class="list-item">
              <span class="period-badge">#{{ i + 1 }}</span>
              @if (editingId === period.id) {
                <input
                  type="number"
                  [(ngModel)]="editDays"
                  min="1"
                  max="365"
                  class="input input-inline"
                  name="editDays"
                  (keydown.enter)="saveEdit(period.id)"
                  (keydown.escape)="cancelEdit()"
                />
                <button class="btn btn-sm btn-primary" (click)="saveEdit(period.id)">✓</button>
                <button class="btn btn-sm btn-outline" (click)="cancelEdit()">✕</button>
              } @else {
                <span class="item-name"><strong>{{ period.days }}</strong> dias</span>
                <button class="btn btn-sm btn-outline" (click)="startEdit(period.id, period.days)" title="Editar">✎</button>
                <button class="btn btn-sm btn-danger" (click)="vacationService.removePeriod(period.id)" title="Remover">✕</button>
              }
            </li>
          }
        </ul>
        <div class="summary">
          Total: <strong>{{ totalDays() }}</strong> dias de férias
        </div>
      }
    </section>
  `,
})
export class VacationPeriodsComponent {
  readonly vacationService = inject(VacationService);

  newDays: number | null = null;
  editingId: number | null = null;
  editDays: number | null = null;

  addPeriod(): void {
    if (!this.newDays || this.newDays <= 0) return;
    this.vacationService.addPeriod(this.newDays);
    this.newDays = null;
  }

  startEdit(id: number, days: number): void {
    this.editingId = id;
    this.editDays = days;
  }

  saveEdit(id: number): void {
    if (this.editDays && this.editDays > 0) {
      this.vacationService.updatePeriod(id, this.editDays);
    }
    this.cancelEdit();
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editDays = null;
  }

  totalDays(): number {
    return this.vacationService.periods().reduce((sum, p) => sum + p.days, 0);
  }
}
