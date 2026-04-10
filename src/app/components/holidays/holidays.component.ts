import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SlicePipe } from '@angular/common';
import { HolidayService } from '../../services/holiday.service';
import { FeriadosApiService, UF_LIST } from '../../services/feriados-api.service';

@Component({
  selector: 'app-holidays',
  standalone: true,
  imports: [FormsModule, SlicePipe],
  template: `
    <section class="card">
      <h2>🗓️ Feriados</h2>

      <!-- API Import -->
      <div class="api-section">
        <div class="api-row">
          <select [(ngModel)]="selectedUf" name="uf" class="input input-uf">
            <option value="">Nacional</option>
            @for (uf of ufs; track uf.uf) {
              <option [value]="uf.uf">{{ uf.uf }} — {{ uf.nome }}</option>
            }
          </select>
          <button
            class="btn btn-api"
            (click)="loadFromApi()"
            [disabled]="apiService.isLoading()"
          >
            @if (apiService.isLoading()) {
              <span class="spinner"></span> Carregando...
            } @else {
              ☁️ Importar da API
            }
          </button>
        </div>
        @if (apiService.error()) {
          <p class="api-error">⚠️ {{ apiService.error() }}</p>
        }
        @if (apiSuccess()) {
          <p class="api-success">✅ {{ apiSuccess() }}</p>
        }
        <p class="api-hint">
          Chave configurada em <code>src/environments/environment.ts</code>.
          <a href="https://feriadosapi.com/signup" target="_blank" rel="noopener">Obter chave grátis</a>
        </p>
      </div>

      <!-- Manual form -->
      <form class="input-row" (ngSubmit)="addHoliday()">
        <input
          type="date"
          [(ngModel)]="newDate"
          name="date"
          required
          class="input"
        />
        <input
          type="text"
          [(ngModel)]="newName"
          name="name"
          placeholder="Nome (opcional)"
          class="input"
        />
        <button type="submit" class="btn btn-primary">+</button>
      </form>

      <div class="actions-row">
        <button class="btn btn-sm btn-outline" (click)="importJson()">Importar JSON</button>
        <button class="btn btn-sm btn-danger-soft" (click)="clearAll()">Limpar</button>
      </div>

      @if (holidayService.holidays().length === 0) {
        <p class="empty-state">Nenhum feriado cadastrado.</p>
      } @else {
        <div class="list-header">
          <span class="list-count">{{ holidayService.holidays().length }} feriado(s)</span>
        </div>
        <ul class="list">
          @for (holiday of holidayService.holidays(); track holiday.id) {
            <li class="list-item">
              <span class="date-badge">{{ holiday.date | slice: 0 : 10 }}</span>
              <span class="item-name">{{ holiday.name }}</span>
              <button
                class="btn btn-icon btn-danger"
                (click)="holidayService.removeHoliday(holiday.id)"
                title="Remover"
              >✕</button>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class HolidaysComponent {
  readonly holidayService = inject(HolidayService);
  readonly apiService = inject(FeriadosApiService);
  readonly year = input<number>(new Date().getFullYear());

  readonly ufs = UF_LIST;
  readonly apiSuccess = signal<string | null>(null);

  newDate = '';
  newName = '';
  selectedUf = '';

  addHoliday(): void {
    if (!this.newDate) return;
    this.holidayService.addHoliday(this.newDate, this.newName);
    this.newDate = '';
    this.newName = '';
  }

  clearAll(): void {
    if (confirm('Deseja remover todos os feriados?')) {
      this.holidayService.clearHolidays();
    }
  }

  loadFromApi(): void {
    this.apiSuccess.set(null);
    const year = this.year();
    const obs$ = this.selectedUf
      ? this.apiService.loadByState(year, this.selectedUf)
      : this.apiService.loadNational(year);

    obs$.subscribe((holidays) => {
      if (holidays.length > 0) {
        this.holidayService.importHolidays(holidays);
        const label = this.selectedUf
          ? `${this.selectedUf} + Nacionais`
          : 'Nacionais';
        this.apiSuccess.set(`${holidays.length} feriados importados (${label}).`);
        setTimeout(() => this.apiSuccess.set(null), 4000);
      }
    });
  }

  importJson(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => this.onFileSelected(e);
    input.click();
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const data = JSON.parse(text);
        const holidays = Array.isArray(data) ? data : data.holidays ?? [];
        this.holidayService.importHolidays(
          holidays.map((h: { data?: string; date?: string; nome?: string; name?: string }) => ({
            date: h.data ?? h.date ?? '',
            name: h.nome ?? h.name ?? '',
          }))
        );
      } catch {
        alert('Arquivo JSON inválido.');
      }
    });
  }
}

