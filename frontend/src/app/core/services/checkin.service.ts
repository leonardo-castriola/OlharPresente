import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  CheckInFallbackManualRequest,
  CheckInResponse
} from '../models/biometria-checkin.model';

@Injectable({ providedIn: 'root' })
export class CheckInService {
  private readonly http = inject(HttpClient);

  checkInFacial(eventoId: string, frameBlob: Blob) {
    const formData = new FormData();
    formData.append('imagem', frameBlob, 'frame-totem.jpg');

    return this.http.post<CheckInResponse>(
      `${environment.apiUrl}/eventos/${eventoId}/check-in/facial`,
      formData
    );
  }

  checkInManual(eventoId: string, request: CheckInFallbackManualRequest) {
    return this.http.post<CheckInResponse>(
      `${environment.apiUrl}/eventos/${eventoId}/check-in/manual`,
      request
    );
  }
}