import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  AtualizarEventoAulaRequest,
  AtualizarVisualTotemRequest,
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

  listarTodosAdmin() {
    return this.http.get<EventoAulaResponse[]>(`${this.baseUrl}/gerenciar`);
  }

  criar(request: CriarEventoAulaRequest) {
    return this.http.post<EventoAulaResponse>(this.baseUrl, request);
  }

  atualizar(eventoId: string, request: AtualizarEventoAulaRequest) {
    return this.http.put<EventoAulaResponse>(`${this.baseUrl}/${eventoId}`, request);
  }

  atualizarVisualTotem(eventoId: string, request: AtualizarVisualTotemRequest) {
    return this.http.put<EventoAulaResponse>(`${this.baseUrl}/${eventoId}/visual-totem`, request);
  }

  atualizarVisualTotemTodos(request: AtualizarVisualTotemRequest) {
    return this.http.put<EventoAulaResponse[]>(`${this.baseUrl}/visual-totem/todos`, request);
  }

  excluir(eventoId: string) {
    return this.http.delete<void>(`${this.baseUrl}/${eventoId}`);
  }

  iniciar(eventoId: string) {
    return this.http.patch<void>(`${this.baseUrl}/${eventoId}/iniciar`, {});
  }

  encerrar(eventoId: string) {
    return this.http.patch<void>(`${this.baseUrl}/${eventoId}/encerrar`, {});
  }

  reabrir(eventoId: string) {
    return this.http.patch<void>(`${this.baseUrl}/${eventoId}/reabrir`, {});
  }

  reabrirTemporariamente(eventoId: string, minutosAdicionais: number) {
    return this.http.patch<EventoAulaResponse>(
      `${this.baseUrl}/${eventoId}/reabrir-temporariamente`,
      { minutosAdicionais }
    );
  }

  inscrever(eventoId: string) {
    return this.http.post<{ inscricaoId: string; mensagem: string }>(
      `${this.baseUrl}/${eventoId}/inscrever`,
      {}
    );
  }

  cancelarInscricao(eventoId: string) {
    return this.http.delete<{ mensagem: string }>(`${this.baseUrl}/${eventoId}/inscrever`);
  }

  obterDetalhesPresenca(eventoId: string) {
    return this.http.get<InscritoPresencaDto[]>(`${this.baseUrl}/${eventoId}/presencas`);
  }

  baixarRelatorioPdf(eventoId: string) {
    return this.http.get(`${this.baseUrl}/${eventoId}/relatorio-pdf`, {
      responseType: 'blob'
    });
  }
}