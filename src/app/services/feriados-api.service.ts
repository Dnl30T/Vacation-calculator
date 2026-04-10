import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Holiday } from '../models/models';
import { catchError, map, tap } from 'rxjs/operators';
import { of } from 'rxjs';

interface FeriadoApiItem {
  id: string;
  data: string; // DD/MM/YYYY
  nome: string;
  tipo: string;
}

interface FeriadosApiResponse {
  feriados: FeriadoApiItem[];
}

export const UF_LIST: { uf: string; nome: string }[] = [
  { uf: 'AC', nome: 'Acre' },
  { uf: 'AL', nome: 'Alagoas' },
  { uf: 'AP', nome: 'Amapá' },
  { uf: 'AM', nome: 'Amazonas' },
  { uf: 'BA', nome: 'Bahia' },
  { uf: 'CE', nome: 'Ceará' },
  { uf: 'DF', nome: 'Distrito Federal' },
  { uf: 'ES', nome: 'Espírito Santo' },
  { uf: 'GO', nome: 'Goiás' },
  { uf: 'MA', nome: 'Maranhão' },
  { uf: 'MT', nome: 'Mato Grosso' },
  { uf: 'MS', nome: 'Mato Grosso do Sul' },
  { uf: 'MG', nome: 'Minas Gerais' },
  { uf: 'PA', nome: 'Pará' },
  { uf: 'PB', nome: 'Paraíba' },
  { uf: 'PR', nome: 'Paraná' },
  { uf: 'PE', nome: 'Pernambuco' },
  { uf: 'PI', nome: 'Piauí' },
  { uf: 'RJ', nome: 'Rio de Janeiro' },
  { uf: 'RN', nome: 'Rio Grande do Norte' },
  { uf: 'RS', nome: 'Rio Grande do Sul' },
  { uf: 'RO', nome: 'Rondônia' },
  { uf: 'RR', nome: 'Roraima' },
  { uf: 'SC', nome: 'Santa Catarina' },
  { uf: 'SP', nome: 'São Paulo' },
  { uf: 'SE', nome: 'Sergipe' },
  { uf: 'TO', nome: 'Tocantins' },
];

@Injectable({ providedIn: 'root' })
export class FeriadosApiService {
  private readonly http = inject(HttpClient);

  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  private get headers(): HttpHeaders {
    const key = environment.feriadosApi.key;
    return new HttpHeaders({ Authorization: `Bearer ${key}` });
  }

  loadNational(year: number) {
    this.isLoading.set(true);
    this.error.set(null);
    return this.http
      .get<FeriadosApiResponse>(
        `${environment.feriadosApi.baseUrl}/api/v1/feriados/nacionais?ano=${year}`,
        { headers: this.headers }
      )
      .pipe(
        map((res) => this.mapToHolidays(res.feriados)),
        tap(() => this.isLoading.set(false)),
        catchError((err: HttpErrorResponse) => {
          this.error.set(this.formatError(err));
          this.isLoading.set(false);
          return of<Omit<Holiday, 'id'>[]>([]);
        })
      );
  }

  loadByState(year: number, uf: string) {
    this.isLoading.set(true);
    this.error.set(null);
    return this.http
      .get<FeriadosApiResponse>(
        `${environment.feriadosApi.baseUrl}/api/v1/feriados/estado/${uf}?ano=${year}`,
        { headers: this.headers }
      )
      .pipe(
        map((res) => this.mapToHolidays(res.feriados)),
        tap(() => this.isLoading.set(false)),
        catchError((err: HttpErrorResponse) => {
          this.error.set(this.formatError(err));
          this.isLoading.set(false);
          return of<Omit<Holiday, 'id'>[]>([]);
        })
      );
  }

  private mapToHolidays(items: FeriadoApiItem[]): Omit<Holiday, 'id'>[] {
    return items
      .map((item) => ({
        date: this.parseApiDate(item.data),
        name: item.nome,
      }))
      .filter((h) => h.date !== '');
  }

  /** Converts DD/MM/YYYY → YYYY-MM-DD */
  private parseApiDate(apiDate: string): string {
    const parts = apiDate.split('/');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return '';
  }

  private formatError(err: HttpErrorResponse): string {
    if (err.status === 401 || err.status === 403)
      return 'Chave de API inválida ou não configurada. Verifique src/environments/environment.ts.';
    if (err.status === 429)
      return 'Limite de requisições atingido. Aguarde um momento e tente novamente.';
    if (err.status === 0)
      return 'Sem conexão com a internet ou CORS bloqueado.';
    return `Erro ao buscar feriados (HTTP ${err.status}).`;
  }
}
