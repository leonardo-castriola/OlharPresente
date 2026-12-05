import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  CriarEventoAulaRequest,
  EventoAulaResponse,
  InscritoPresencaDto
} from '../models/evento.model';

@Injectable({ providedIn: 'root' })
export class EventosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/eventos`;

  listarAbertos() {
    return this.http.get<EventoAulaResponse[]>(this.baseUrl);
  }

  criar(request: CriarEventoAulaRequest) {
    return this.http.post<EventoAulaResponse>(this.baseUrl, request);
  }

  iniciar(eventoId: string) {
    return this.http.patch<void>(`${this.baseUrl}/${eventoId}/iniciar`, {});
  }

  encerrar(eventoId: string) {
    return this.http.patch<void>(`${this.baseUrl}/${eventoId}/encerrar`, {});
  }

  inscrever(eventoId: string) {
    return this.http.post<{ inscricaoId: string; mensagem: string }>(
      `${this.baseUrl}/${eventoId}/inscrever`,
      {}
    );
  }

  obterDetalhesPresenca(eventoId: string) {
    return this.http.get<InscritoPresencaDto[]>(`${this.baseUrl}/${eventoId}/presencas`);
  }
}