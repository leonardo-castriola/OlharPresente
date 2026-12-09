import { Component, HostListener, computed, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { EventoAulaResponse } from '../../core/models/evento.model';
import { gerarQrCodeSvg } from './qr-svg-generator';

@Component({
  selector: 'app-modal-qr-evento',
  standalone: true,
  imports: [CommonModule, DatePipe],
  template: `
    <div class="qr-backdrop" (click)="fechar.emit()">
      <div
        class="qr-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-dialog-titulo"
        (click)="$event.stopPropagation()">
        <header class="qr-topo">
          <div>
            <span class="qr-etiqueta">Inscrição Rápida de Participantes</span>
            <h3 id="qr-dialog-titulo">{{ evento().titulo }}</h3>
            <p class="qr-meta">
              {{ evento().dataHoraInicio | date: 'dd/MM/yyyy HH:mm' }} às {{ evento().dataHoraFim | date: 'HH:mm' }}
              • {{ evento().local }}
            </p>
          </div>
          <button
            type="button"
            class="qr-btn-fechar"
            aria-label="Fechar modal de QR Code"
            (click)="fechar.emit()">
            ×
          </button>
        </header>

        <div class="qr-corpo">
          <div class="qr-moldura">
            @if (qrData(); as qr) {
              <svg
                class="qr-svg"
                [attr.viewBox]="'0 0 ' + qr.viewBoxSize + ' ' + qr.viewBoxSize"
                role="img"
                [attr.aria-label]="'QR Code para acesso ao portal de inscrição do evento ' + evento().titulo"
                shape-rendering="crispEdges">
                <rect width="100%" height="100%" fill="#ffffff" />
                <path [attr.d]="qr.pathData" fill="#0f172a" />
              </svg>
            }
          </div>

          <p class="qr-instrucao">
            Aponte a câmera do celular para acessar o portal do participante, cadastrar a biometria facial e realizar a inscrição neste evento.
          </p>

          <div class="qr-url-box">
            <input
              type="text"
              readonly
              [value]="urlParticipante()"
              aria-label="Link do portal do participante"
              (focus)="$any($event.target).select()" />
            <button type="button" class="qr-btn-copiar" (click)="copiarLink()">
              {{ copiado() ? 'Copiado!' : 'Copiar Link' }}
            </button>
          </div>
        </div>

        <footer class="qr-rodape">
          <button type="button" class="qr-btn-imprimir" (click)="imprimirCartaz()">
            Imprimir Cartaz
          </button>
          <button type="button" class="qr-btn-fechar-rodape" (click)="fechar.emit()">
            Fechar
          </button>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    .qr-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1200;
      background: rgba(2, 6, 23, 0.72);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }
    .qr-dialog {
      width: 100%;
      max-width: 460px;
      background: var(--cor-superficie);
      color: var(--cor-texto-principal);
      border: 1px solid var(--cor-borda-forte);
      border-radius: var(--raio-lg);
      box-shadow: 0 24px 54px rgba(0, 0, 0, 0.45);
      overflow: hidden;
    }
    .qr-topo {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 1.15rem 1.25rem 0.9rem;
      border-bottom: 1px solid var(--cor-borda);
    }
    .qr-etiqueta {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--cor-info-texto);
      margin-bottom: 0.25rem;
    }
    .qr-topo h3 {
      margin: 0 0 0.25rem;
      font-size: 1.05rem;
      line-height: 1.3;
    }
    .qr-meta {
      margin: 0;
      font-size: 0.8rem;
      color: var(--cor-texto-suave);
    }
    .qr-btn-fechar {
      background: transparent;
      border: 1px solid var(--cor-borda);
      color: var(--cor-texto-secundario);
      width: 30px;
      height: 30px;
      border-radius: var(--raio-sm);
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      flex-shrink: 0;
    }
    .qr-btn-fechar:hover {
      background: var(--cor-superficie-suave);
      color: var(--cor-texto-principal);
    }
    .qr-corpo {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.9rem;
    }
    .qr-moldura {
      background: #ffffff;
      padding: 0.85rem;
      border-radius: var(--raio-md);
      border: 1px solid #cbd5e1;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
    }
    .qr-svg {
      display: block;
      width: 220px;
      height: 220px;
    }
    .qr-instrucao {
      margin: 0;
      text-align: center;
      font-size: 0.82rem;
      color: var(--cor-texto-secundario);
      line-height: 1.45;
    }
    .qr-url-box {
      width: 100%;
      display: flex;
      gap: 0.45rem;
    }
    .qr-url-box input {
      flex: 1;
      min-width: 0;
      padding: 0.48rem 0.65rem;
      border: 1px solid var(--cor-borda-forte);
      border-radius: var(--raio-sm);
      background: var(--cor-superficie-suave);
      color: var(--cor-texto-corpo);
      font-family: var(--fonte-mono);
      font-size: 0.78rem;
    }
    .qr-btn-copiar {
      background: var(--cor-primaria);
      color: #ffffff;
      border: none;
      border-radius: var(--raio-sm);
      padding: 0.48rem 0.85rem;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .qr-btn-copiar:hover { background: var(--cor-primaria-hover); }
    .qr-rodape {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      padding: 0.85rem 1.25rem;
      background: var(--cor-superficie-suave);
      border-top: 1px solid var(--cor-borda);
    }
    .qr-btn-imprimir {
      background: var(--cor-sucesso-fundo);
      color: var(--cor-sucesso-texto);
      border: 1px solid var(--cor-sucesso-borda);
      border-radius: var(--raio-sm);
      padding: 0.5rem 0.9rem;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }
    .qr-btn-imprimir:hover { filter: brightness(1.08); }
    .qr-btn-fechar-rodape {
      background: var(--cor-superficie);
      color: var(--cor-texto-principal);
      border: 1px solid var(--cor-borda-forte);
      border-radius: var(--raio-sm);
      padding: 0.5rem 0.9rem;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }
    .qr-btn-fechar-rodape:hover { background: var(--cor-superficie-elevada); }
  `]
})
export class ModalQrEventoComponent {
  readonly evento = input.required<EventoAulaResponse>();
  readonly fechar = output<void>();

  readonly copiado = signal(false);

  readonly urlParticipante = computed(() => {
    const origem = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4200';
    return `${origem}/participante`;
  });

  readonly qrData = computed(() => {
    try {
      return gerarQrCodeSvg(this.urlParticipante(), 4);
    } catch {
      return null;
    }
  });

  @HostListener('document:keydown.escape')
  aoPressionarEsc(): void {
    this.fechar.emit();
  }

  async copiarLink(): Promise<void> {
    const url = this.urlParticipante();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temp = document.createElement('textarea');
        temp.value = url;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2200);
    } catch {
      this.copiado.set(false);
    }
  }

  imprimirCartaz(): void {
    const qr = this.qrData();
    const ev = this.evento();
    const url = this.urlParticipante();
    if (!qr) return;

    const janela = window.open('', '_blank', 'width=720,height=860');
    if (!janela) {
      window.print();
      return;
    }

    const escapar = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const dataInicio = new Date(ev.dataHoraInicio).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    janela.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>QR Code — ${escapar(ev.titulo)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 36px; text-align: center; }
    .cartaz { max-width: 540px; margin: 0 auto; border: 2px solid #cbd5e1; border-radius: 16px; padding: 32px; }
    .marca { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin-bottom: 8px; }
    h1 { font-size: 24px; margin: 0 0 10px; line-height: 1.25; }
    .meta { color: #475569; font-size: 15px; margin: 0 0 24px; }
    svg { width: 290px; height: 290px; display: block; margin: 0 auto 20px; }
    .instrucao { font-size: 15px; color: #334155; margin: 0 0 12px; }
    .url { font-family: monospace; font-size: 14px; color: #1e293b; background: #f1f5f9; padding: 8px 12px; border-radius: 6px; display: inline-block; }
  </style>
</head>
<body>
  <div class="cartaz">
    <div class="marca">OlharPresente • Check-in Facial</div>
    <h1>${escapar(ev.titulo)}</h1>
    <p class="meta">${escapar(dataInicio)} • ${escapar(ev.local)}</p>
    <svg viewBox="0 0 ${qr.viewBoxSize} ${qr.viewBoxSize}" shape-rendering="crispEdges">
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d="${qr.pathData}" fill="#0f172a" />
    </svg>
    <p class="instrucao">Escaneie o QR Code para acessar o portal do participante e realizar sua inscrição.</p>
    <div class="url">${escapar(url)}</div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
    janela.document.close();
  }
}
