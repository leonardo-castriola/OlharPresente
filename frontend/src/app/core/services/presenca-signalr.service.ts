import { Injectable, inject, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { NotificacaoCheckInDto } from '../models/biometria-checkin.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PresencaSignalRService {
  private readonly authService = inject(AuthService);
  private hubConnection: signalR.HubConnection | null = null;

  readonly ultimoCheckInRecebido = signal<NotificacaoCheckInDto | null>(null);
  readonly conectado = signal<boolean>(false);

  async conectarEEntrarNoEvento(eventoId: string): Promise<void> {
    if (!this.hubConnection) {
      this.hubConnection = new signalR.HubConnectionBuilder()
        .withUrl(environment.hubUrl, {
          accessTokenFactory: () => this.authService.obterToken() ?? ''
        })
        .withAutomaticReconnect()
        .build();

      this.hubConnection.on('ReceberNovoCheckIn', (notificacao: NotificacaoCheckInDto) => {
        this.ultimoCheckInRecebido.set(notificacao);
      });
    }

    if (this.hubConnection.state === signalR.HubConnectionState.Disconnected) {
      await this.hubConnection.start();
      this.conectado.set(true);
    }

    await this.hubConnection.invoke('EntrarNoGrupoEvento', eventoId);
  }

  async sairEDesconectar(eventoId: string): Promise<void> {
    if (this.hubConnection && this.hubConnection.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('SairDoGrupoEvento', eventoId);
      await this.hubConnection.stop();
      this.conectado.set(false);
    }
  }
}