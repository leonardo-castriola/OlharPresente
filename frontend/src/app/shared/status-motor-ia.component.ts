import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

interface RespostaSaudeIa {
  motorIaPronto: boolean;
  status: string;
  latenciaMs: number;
}

@Component({
  selector: 'app-status-motor-ia',
  standalone: true,
  template: `
    <button
      type="button"
      class="badge-motor-ia"
      [attr.data-estado]="estado()"
      [title]="tituloTooltip()"
      (click)="verificar()">
      <span class="ponto-ia" aria-hidden="true"></span>
      <span>
        @if (estado() === 'acordando') {
          Acordando motor de IA...
        } @else if (estado() === 'pronto') {
          Sistema Pronto
        } @else {
          Motor de IA indisponível
        }
      </span>
    </button>
  `,
  styles: [`
    .badge-motor-ia {
      display: inline-flex;
      align-items: center;
      gap: 0.42rem;
      padding: 0.36rem 0.72rem;
      border-radius: var(--raio-pill);
      border: 1px solid var(--cor-borda-forte);
      background: var(--cor-superficie-suave);
      color: var(--cor-texto-secundario);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: border-color var(--transicao-rapida), background-color var(--transicao-rapida);
    }
    .badge-motor-ia:hover {
      background: var(--cor-superficie-elevada);
    }
    .ponto-ia {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .badge-motor-ia[data-estado="acordando"] {
      border-color: var(--cor-aviso-borda);
      background: var(--cor-aviso-fundo);
      color: var(--cor-aviso-texto);
    }
    .badge-motor-ia[data-estado="acordando"] .ponto-ia {
      background: #f59e0b;
      animation: pulsarIa 1.2s ease-in-out infinite;
    }
    .badge-motor-ia[data-estado="pronto"] {
      border-color: var(--cor-sucesso-borda);
      background: var(--cor-sucesso-fundo);
      color: var(--cor-sucesso-texto);
    }
    .badge-motor-ia[data-estado="pronto"] .ponto-ia {
      background: #10b981;
    }
    .badge-motor-ia[data-estado="indisponivel"] {
      border-color: var(--cor-erro-borda);
      background: var(--cor-erro-fundo);
      color: var(--cor-erro-texto);
    }
    .badge-motor-ia[data-estado="indisponivel"] .ponto-ia {
      background: #ef4444;
    }
    @keyframes pulsarIa {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.85); }
    }
  `]
})
export class StatusMotorIaComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient, { optional: true });
  private timerRetry: ReturnType<typeof setTimeout> | null = null;
  private tentativas = 0;

  readonly estado = signal<'acordando' | 'pronto' | 'indisponivel'>('acordando');
  readonly latenciaMs = signal<number | null>(null);

  ngOnInit(): void {
    this.verificar();
  }

  ngOnDestroy(): void {
    if (this.timerRetry !== null) {
      clearTimeout(this.timerRetry);
      this.timerRetry = null;
    }
  }

  tituloTooltip(): string {
    if (this.estado() === 'pronto') {
      const ms = this.latenciaMs();
      return ms !== null
        ? `Motor de reconhecimento facial pronto (${ms} ms). Clique para revalidar.`
        : 'Motor de reconhecimento facial pronto. Clique para revalidar.';
    }
    if (this.estado() === 'acordando') {
      return 'Verificando conexão com o microserviço de reconhecimento facial...';
    }
    return 'Motor de IA temporariamente indisponível. Clique para tentar novamente.';
  }

  verificar(): void {
    if (!this.http) {
      this.estado.set('pronto');
      return;
    }

    if (this.timerRetry !== null) {
      clearTimeout(this.timerRetry);
      this.timerRetry = null;
    }

    this.estado.set('acordando');
    this.http.get<RespostaSaudeIa>(`${environment.apiUrl}/saude/ia`).subscribe({
      next: (res) => {
        this.latenciaMs.set(res.latenciaMs ?? null);
        if (res.motorIaPronto) {
          this.tentativas = 0;
          this.estado.set('pronto');
        } else {
          this.tratarIndisponivel();
        }
      },
      error: () => {
        this.tratarIndisponivel();
      }
    });
  }

  private tratarIndisponivel(): void {
    if (this.tentativas < 1) {
      this.tentativas++;
      this.timerRetry = setTimeout(() => {
        this.timerRetry = null;
        this.verificar();
      }, 5000);
      return;
    }
    this.tentativas = 0;
    this.estado.set('indisponivel');
  }
}
