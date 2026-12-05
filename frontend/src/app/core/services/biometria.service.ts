import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  CadastroBiometriaResponse,
  TermoConsentimentoBiometriaResponse
} from '../models/biometria-checkin.model';

@Injectable({ providedIn: 'root' })
export class BiometriaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/biometria`;

  obterTermoAtual() {
    return this.http.get<TermoConsentimentoBiometriaResponse>(`${this.baseUrl}/termo-atual`);
  }

  cadastrarBiometria(consentimentoLgpdAceito: boolean, imagemBlob: Blob) {
    const formData = new FormData();
    formData.append('consentimentoLgpdAceito', String(consentimentoLgpdAceito));
    formData.append('imagem', imagemBlob, 'captura-biometria.jpg');

    return this.http.post<CadastroBiometriaResponse>(this.baseUrl, formData);
  }

  revogarBiometria() {
    return this.http.delete<void>(this.baseUrl);
  }
}