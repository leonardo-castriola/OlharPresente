import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import {
  EnumStatusEvento,
  EventoAulaResponse,
  InscritoPresencaDto
} from '../../core/models/evento.model';
import { CheckInResponse } from '../../core/models/biometria-checkin.model';

@Component({
  selector: 'app-totem-portaria',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <div
      class="totem-backdrop"
      [style.background-color]="corFundoTotem()"
      [class.tema-escuro]="ehFundoEscuro()">
      <div class="totem-pagina">
      @if (carregando()) {
        <div class="card estado-central">
          <p>Carregando terminal de portaria...</p>
        </div>
      } @else if (prazoExpirado()) {
        <div class="card estado-central card-expirado">
          <h2>Tempo Limite de Validação Encerrado</h2>
          <p>
            O prazo configurado para validação de presença deste evento expirou.
            Esta janela será fechada automaticamente.
          </p>
          <button type="button" class="btn-secundario" (click)="fecharJanela()">
            Fechar Janela Agora
          </button>
        </div>
      } @else if (evento(); as ev) {
        <div class="layout-totem">
          <!-- COLUNA ESQUERDA: IMAGEM / BANNER DO EVENTO (SOMENTE VISUALIZAÇÃO) -->
          <aside class="coluna-imagem">
            <div
              class="card-imagem"
              [class.modo-ajustar]="imagemBannerUrl() && modoAjusteImagem() === 'contain'"
              [class.modo-preencher]="imagemBannerUrl() && modoAjusteImagem() === 'cover'">
              @if (imagemBannerUrl(); as imgUrl) {
                <div class="moldura-imagem">
                  <img [src]="imgUrl" [alt]="'Imagem do evento ' + ev.titulo" />
                </div>
              } @else {
                <div class="placeholder-imagem">
                  <span class="marca-poster">OlharPresente</span>
                  <h2>{{ ev.titulo }}</h2>
                  @if (ev.apresentador) {
                    <p class="poster-palestrante">{{ ev.apresentador }}</p>
                  }
                  <p class="poster-meta">
                    {{ ev.local }}<br />
                    {{ ev.dataHoraInicio | date: 'dd/MM/yyyy • HH:mm' }} às {{ ev.dataHoraFim | date: 'HH:mm' }}
                  </p>
                </div>
              }
            </div>
          </aside>

          <!-- COLUNA DIREITA: CABEÇALHO, TOTEM E LISTA DE PRESENÇA -->
          <main class="coluna-operacao">
            <header class="totem-topo">
              <div>
                <span class="marca">OlharPresente • Modo Totem</span>
                <h1>{{ ev.titulo }}</h1>
                <p class="meta">
                  {{ ev.local }} • {{ ev.dataHoraInicio | date: 'dd/MM/yyyy HH:mm' }} até {{ ev.dataHoraFim | date: 'HH:mm' }}
                  @if (ev.apresentador) {
                    • Palestrante: <strong>{{ ev.apresentador }}</strong>
                  }
                </p>
              </div>

              <div class="indicadores-topo">
                <span class="signalr-status" [class.online]="signalRService.conectado()">
                  {{ signalRService.conectado() ? '● Tempo Real Conectado' : '○ Desconectado' }}
                </span>
                @if (tempoRestanteTexto()) {
                  <span class="badge-tempo" [class.alerta]="ultimosMinutos()">
                    Encerra em {{ tempoRestanteTexto() }}
                  </span>
                }
              </div>
            </header>

            @if (mensagemErro()) {
              <div class="banner-erro">{{ mensagemErro() }}</div>
            }

            @if (ev.status !== EnumStatusEvento.EmAndamento) {
              <div class="card aviso-portaria">
                A portaria deste evento não está aberta no momento (status atual: <strong>{{ obterNomeStatus(ev.status) }}</strong>).
              </div>
            } @else {
              <section class="card">
                <div class="grade-totem">
                  <!-- CÂMERA DO TOTEM -->
                  <div class="box-camera">
                    <video #videoTotem autoplay playsinline [hidden]="!cameraTotemAtiva()"></video>
                    <canvas #canvasTotem hidden></canvas>

                    @if (!cameraTotemAtiva()) {
                      <div class="placeholder-totem">
                        <button type="button" class="btn-primario" (click)="ligarCameraTotem()">
                          Ligar Câmera do Totem
                        </button>
                      </div>
                    } @else {
                      <div class="controles-totem">
                        <button
                          type="button"
                          class="btn-capturar"
                          [disabled]="validandoRosto()"
                          (click)="capturarEValidarRosto()">
                          {{ validandoRosto() ? 'Identificando...' : 'Validar Rosto Agora' }}
                        </button>
                        <button type="button" class="btn-secundario" (click)="desligarCameraTotem()">
                          Desligar
                        </button>
                      </div>
                    }
                  </div>

                  <!-- FEEDBACK DO CHECK-IN E FALLBACK MANUAL -->
                  <div class="box-fallback">
                    @if (ultimoResultadoCheckIn(); as resultado) {
                      <div [class]="resultado.jaEstavaRegistrado ? 'card-aviso' : 'card-confirmado'">
                        <strong>{{ resultado.mensagem }}</strong>
                        @if (resultado.nivelConfianca) {
                          <p>Similaridade: {{ (resultado.nivelConfianca * 100).toFixed(1) }}%</p>
                        }
                      </div>
                    }

                    <div class="fallback-form">
                      <h4>Check-in Manual (Fallback)</h4>
                      <p class="meta">Use caso a câmera falhe ou o participante não possua biometria cadastrada.</p>
                      <div class="linha-fallback">
                        <input
                          type="text"
                          [(ngModel)]="documentoFallback"
                          (keyup.enter)="executarFallbackManual()"
                          placeholder="CPF ou Matrícula" />
                        <button
                          type="button"
                          class="btn-secundario"
                          [disabled]="!documentoFallback.trim()"
                          (click)="executarFallbackManual()">
                          Confirmar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            }

            <!-- LISTA DE PRESENÇA SEM NÚMERO DE DOCUMENTO -->
            <section class="card">
              <div class="topo-lista">
                <h3>Lista de Presença ({{ totalPresentes() }} / {{ inscritos().length }} presentes)</h3>
                <button type="button" class="btn-link" (click)="carregarPresencas(ev.id)">
                  Recarregar
                </button>
              </div>

              @if (inscritos().length === 0) {
                <p class="vazio">Nenhum participante inscrito neste evento ainda.</p>
              } @else {
                <table class="tabela-presenca">
                  <thead>
                    <tr>
                      <th>Participante</th>
                      <th>Status</th>
                      <th>Método</th>
                      <th>Horário</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of inscritos(); track item.inscricaoId) {
                      <tr [class.linha-presente]="item.presente">
                        <td><strong>{{ item.nomeCompleto }}</strong></td>
                        <td>
                          <span [class]="item.presente ? 'tag-presente' : 'tag-ausente'">
                            {{ item.presente ? 'Presente' : 'Aguardando' }}
                          </span>
                        </td>
                        <td>{{ item.metodoCheckIn ?? '-' }}</td>
                        <td>{{ item.dataHoraCheckIn ? (item.dataHoraCheckIn | date: 'HH:mm:ss') : '-' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              }
            </section>
          </main>
        </div>
      } @else {
        <div class="card estado-central">
          <p>{{ mensagemErro() ?? 'Evento não encontrado.' }}</p>
        </div>
      }
      </div>
    </div>
  `,
  styles: [`
    .totem-backdrop {
      --totem-titulo: #0f172a;
      --totem-meta: #334155;
      --totem-borda-topo: rgba(15, 23, 42, 0.16);
      --totem-pill-bg: rgba(255, 255, 255, 0.88);
      --totem-pill-borda: rgba(15, 23, 42, 0.14);
      --totem-marca-texto: #1d4ed8;
      --totem-online-texto: #15803d;
      --totem-offline-texto: #475569;
      --totem-tempo-texto: #0f172a;
      min-height: 100vh;
      width: 100%;
      transition: background-color 0.2s ease, color 0.2s ease;
    }
    .totem-backdrop.tema-escuro {
      --totem-titulo: #f8fafc;
      --totem-meta: #e2e8f0;
      --totem-borda-topo: rgba(255, 255, 255, 0.22);
      --totem-pill-bg: rgba(15, 23, 42, 0.62);
      --totem-pill-borda: rgba(255, 255, 255, 0.22);
      --totem-marca-texto: #93c5fd;
      --totem-online-texto: #86efac;
      --totem-offline-texto: #cbd5e1;
      --totem-tempo-texto: #f8fafc;
    }
    .totem-pagina {
      max-width: 1600px;
      min-height: 100vh;
      margin: 0 auto;
      padding: 1.5rem;
      font-family: system-ui, -apple-system, sans-serif;
      color: #1e293b;
      box-sizing: border-box;
    }
    .totem-pagina *, .totem-pagina *::before, .totem-pagina *::after { box-sizing: border-box; }
    .layout-totem {
      display: grid;
      grid-template-columns: minmax(340px, 500px) minmax(0, 1fr);
      gap: 1.5rem;
      align-items: start;
    }
    @media (max-width: 980px) {
      .layout-totem { grid-template-columns: 1fr; }
    }
    .coluna-imagem {
      position: sticky;
      top: 1.5rem;
    }
    .card-imagem {
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 12px;
      overflow: hidden;
      min-height: calc(100vh - 3rem);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.22);
    }
    .card-imagem.modo-preencher {
      height: calc(100vh - 3rem);
      min-height: 0;
    }
    .card-imagem.modo-ajustar {
      min-height: 0;
      background: transparent;
      border-color: transparent;
      box-shadow: none;
    }
    @media (max-width: 980px) {
      .coluna-imagem { position: static; }
      .card-imagem { min-height: 260px; }
      .card-imagem.modo-preencher { height: 420px; }
    }
    .moldura-imagem {
      flex: 1;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card-imagem.modo-preencher .moldura-imagem img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .card-imagem.modo-ajustar .moldura-imagem img {
      width: 100%;
      height: auto;
      max-height: calc(100vh - 3rem);
      object-fit: contain;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.22);
      display: block;
    }
    .placeholder-imagem {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2.5rem 1.75rem;
      color: #cbd5e1;
      gap: 0.75rem;
      background: linear-gradient(165deg, #0f172a 0%, #1e293b 100%);
    }
    .marca-poster { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #60a5fa; }
    .placeholder-imagem h2 { margin: 0; color: #f8fafc; font-size: 1.35rem; line-height: 1.3; }
    .poster-palestrante { margin: 0; color: #93c5fd; font-size: 0.95rem; font-weight: 600; }
    .poster-meta { margin: 0.25rem 0 0; font-size: 0.85rem; color: #94a3b8; line-height: 1.5; }
    .coluna-operacao {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      min-width: 0;
    }
    .totem-topo {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
      padding-bottom: 1rem;
      border-bottom: 1px solid var(--totem-borda-topo);
    }
    .marca {
      display: inline-block;
      background: var(--totem-pill-bg);
      border: 1px solid var(--totem-pill-borda);
      color: var(--totem-marca-texto);
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .totem-topo h1 { margin: 0.4rem 0 0.35rem; font-size: 1.45rem; color: var(--totem-titulo); }
    .totem-topo .meta { margin: 0; font-size: 0.88rem; color: var(--totem-meta); }
    .totem-topo .meta strong { color: var(--totem-titulo); }
    .meta { margin: 0; font-size: 0.85rem; color: #64748b; }
    .indicadores-topo { display: flex; flex-direction: column; align-items: flex-end; gap: 0.45rem; }
    .signalr-status {
      background: var(--totem-pill-bg);
      border: 1px solid var(--totem-pill-borda);
      color: var(--totem-offline-texto);
      padding: 0.25rem 0.65rem;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
    }
    .signalr-status.online { color: var(--totem-online-texto); }
    .badge-tempo {
      background: var(--totem-pill-bg);
      color: var(--totem-tempo-texto);
      border: 1px solid var(--totem-pill-borda);
      padding: 0.3rem 0.65rem;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .badge-tempo.alerta { background: #fef3c7; color: #92400e; border-color: #f59e0b; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1.25rem; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .estado-central { text-align: center; padding: 2.5rem 1.5rem; }
    .card-expirado { border-color: #fecaca; background: #fef2f2; color: #991b1b; }
    .card-expirado h2 { margin-top: 0; }
    .grade-totem { display: grid; grid-template-columns: 1.15fr 1fr; gap: 1.25rem; }
    @media (max-width: 760px) { .grade-totem { grid-template-columns: 1fr; } }
    .box-camera { background: #0f172a; border-radius: 8px; overflow: hidden; min-height: 280px; display: flex; flex-direction: column; justify-content: center; }
    video { width: 100%; height: 280px; object-fit: cover; transform: scaleX(-1); }
    .placeholder-totem { display: flex; justify-content: center; align-items: center; height: 280px; }
    .controles-totem { display: flex; gap: 0.5rem; padding: 0.65rem; background: #1e293b; }
    .btn-primario { background: #2563eb; color: #fff; border: none; padding: 0.7rem 1.1rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-secundario { background: #334155; color: #fff; border: none; padding: 0.6rem 1rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-secundario:disabled { background: #94a3b8; cursor: not-allowed; }
    .btn-capturar { flex: 1; background: #16a34a; color: #fff; border: none; padding: 0.65rem; border-radius: 6px; font-weight: 700; cursor: pointer; }
    .btn-capturar:disabled { background: #94a3b8; cursor: not-allowed; }
    .btn-link { background: none; border: none; color: #2563eb; font-weight: 600; cursor: pointer; }
    .card-confirmado { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; padding: 0.9rem; border-radius: 8px; margin-bottom: 1rem; }
    .card-aviso { background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; padding: 0.9rem; border-radius: 8px; margin-bottom: 1rem; }
    .fallback-form { background: #f8fafc; padding: 0.9rem; border-radius: 8px; border: 1px solid #e2e8f0; }
    .fallback-form h4 { margin: 0 0 0.25rem; font-size: 0.95rem; }
    .linha-fallback { display: flex; gap: 0.5rem; margin-top: 0.65rem; }
    .linha-fallback input { flex: 1; min-width: 0; padding: 0.55rem 0.65rem; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.9rem; }
    .topo-lista { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
    .topo-lista h3 { margin: 0; font-size: 1.1rem; color: #0f172a; }
    .tabela-presenca { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .tabela-presenca th, .tabela-presenca td { text-align: left; padding: 0.65rem 0.5rem; border-bottom: 1px solid #e2e8f0; }
    .linha-presente { background: #f0fdf4; }
    .tag-presente { background: #dcfce7; color: #166534; font-weight: 700; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; }
    .tag-ausente { background: #f1f5f9; color: #64748b; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; }
    .banner-erro { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 0.85rem; border-radius: 8px; }
    .aviso-portaria { background: #eff6ff; color: #1e40af; border-color: #bfdbfe; }
    .vazio { color: #64748b; margin: 0.5rem 0 0; }
  `]
})
export class TotemPortariaComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly eventosService = inject(EventosService);
  private readonly checkInService = inject(CheckInService);
  readonly signalRService = inject(PresencaSignalRService);

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('videoTotem');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasTotem');
  private mediaStream: MediaStream | null = null;
  private timerVerificacao: ReturnType<typeof setInterval> | null = null;
  private limiteEncerramentoMs: number | null = null;
  private eventoIdAtual: string | null = null;

  protected readonly EnumStatusEvento = EnumStatusEvento;
  readonly carregando = signal(true);
  readonly evento = signal<EventoAulaResponse | null>(null);
  readonly inscritos = signal<InscritoPresencaDto[]>([]);
  readonly cameraTotemAtiva = signal(false);
  readonly validandoRosto = signal(false);
  readonly ultimoResultadoCheckIn = signal<CheckInResponse | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly prazoExpirado = signal(false);
  readonly tempoRestanteTexto = signal<string>('');
  readonly ultimosMinutos = signal(false);
  readonly imagemBannerUrl = signal<string | null>(null);
  readonly modoAjusteImagem = signal<'cover' | 'contain'>('cover');
  readonly corFundoTotem = signal<string>('#ffffff');
  readonly ehFundoEscuro = computed(() => this.calcularLuminanciaHex(this.corFundoTotem()) < 0.38);

  documentoFallback = '';

  private readonly aoAtualizarStorage = (ev: StorageEvent) => {
    if (!this.eventoIdAtual) return;
    if (ev.key === this.chaveImagemStorage(this.eventoIdAtual)) {
      this.imagemBannerUrl.set(ev.newValue);
    } else if (ev.key === this.chaveAjusteStorage(this.eventoIdAtual)) {
      this.modoAjusteImagem.set(ev.newValue === 'contain' ? 'contain' : 'cover');
    } else if (ev.key === this.chaveCorStorage(this.eventoIdAtual)) {
      this.corFundoTotem.set(ev.newValue || '#ffffff');
    }
  };

  constructor() {
    effect(() => {
      const notificacao = this.signalRService.ultimoCheckInRecebido();
      const atual = this.evento();
      if (notificacao && atual && notificacao.eventoAulaId === atual.id) {
        this.carregarPresencas(atual.id);
      }
    });
  }

  ngOnInit(): void {
    const eventoId = this.route.snapshot.paramMap.get('eventoId');
    if (!eventoId) {
      this.carregando.set(false);
      this.mensagemErro.set('Identificador do evento não informado.');
      return;
    }

    this.eventoIdAtual = eventoId;
    this.carregarImagemStorage(eventoId);
    this.carregarCorStorage(eventoId);
    window.addEventListener('storage', this.aoAtualizarStorage);

    this.eventosService.listarTodosAdmin().subscribe({
      next: async (lista) => {
        const encontrado = lista.find((e) => e.id === eventoId) ?? null;
        this.evento.set(encontrado);
        this.carregando.set(false);

        if (!encontrado) {
          this.mensagemErro.set('Evento não encontrado.');
          return;
        }

        const fimMs = new Date(encontrado.dataHoraFim).getTime();
        if (!Number.isNaN(fimMs)) {
          this.limiteEncerramentoMs = fimMs + (encontrado.toleranciaMinutosDepois ?? 0) * 60_000;
        }

        if (this.verificarSeExpirou()) {
          await this.encerrarPorExpiracao();
          return;
        }

        this.iniciarMonitoramentoPrazo();
        this.carregarPresencas(encontrado.id);
        await this.signalRService.conectarEEntrarNoEvento(encontrado.id);
      },
      error: () => {
        this.carregando.set(false);
        this.mensagemErro.set('Não foi possível carregar os dados do evento.');
      }
    });
  }

  async ngOnDestroy(): Promise<void> {
    window.removeEventListener('storage', this.aoAtualizarStorage);
    this.pararMonitoramentoPrazo();
    this.desligarCameraTotem();
    const atual = this.evento();
    if (atual) {
      await this.signalRService.sairEDesconectar(atual.id);
    }
  }

  totalPresentes(): number {
    return this.inscritos().filter((i) => i.presente).length;
  }

  obterNomeStatus(status: EnumStatusEvento): string {
    const mapa: Record<EnumStatusEvento, string> = {
      [EnumStatusEvento.Agendado]: 'Agendado',
      [EnumStatusEvento.EmAndamento]: 'Portaria Aberta',
      [EnumStatusEvento.Encerrado]: 'Encerrado',
      [EnumStatusEvento.Cancelado]: 'Cancelado'
    };
    return mapa[status];
  }

  carregarPresencas(eventoId: string): void {
    this.eventosService.obterDetalhesPresenca(eventoId).subscribe({
      next: (lista) => this.inscritos.set(lista)
    });
  }

  async ligarCameraTotem(): Promise<void> {
    this.mensagemErro.set(null);
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false
      });
      const video = this.videoRef()?.nativeElement;
      if (video) {
        video.srcObject = this.mediaStream;
        this.cameraTotemAtiva.set(true);
      }
    } catch {
      this.mensagemErro.set('Não foi possível ativar a câmera do totem.');
    }
  }

  desligarCameraTotem(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.cameraTotemAtiva.set(false);
  }

  capturarEValidarRosto(): void {
    const ev = this.evento();
    const video = this.videoRef()?.nativeElement;
    const canvas = this.canvasRef()?.nativeElement;
    if (!ev || !video || !canvas) return;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        this.validandoRosto.set(true);
        this.mensagemErro.set(null);

        this.checkInService.checkInFacial(ev.id, blob).subscribe({
          next: (res) => {
            this.validandoRosto.set(false);
            this.ultimoResultadoCheckIn.set(res);
            this.carregarPresencas(ev.id);
          },
          error: (err) => {
            this.validandoRosto.set(false);
            this.mensagemErro.set(err.error?.erro ?? 'Rosto não reconhecido.');
          }
        });
      },
      'image/jpeg',
      0.92
    );
  }

  executarFallbackManual(): void {
    const ev = this.evento();
    if (!ev || !this.documentoFallback.trim()) return;

    this.mensagemErro.set(null);
    this.checkInService
      .checkInManual(ev.id, { documentoParticipante: this.documentoFallback.trim() })
      .subscribe({
        next: (res) => {
          this.ultimoResultadoCheckIn.set(res);
          this.documentoFallback = '';
          this.carregarPresencas(ev.id);
        },
        error: (err) => {
          this.mensagemErro.set(err.error?.erro ?? 'Falha no check-in manual.');
        }
      });
  }

  fecharJanela(): void {
    window.close();
  }

  private chaveImagemStorage(eventoId: string): string {
    return `olhar_presente_totem_imagem_${eventoId}`;
  }

  private chaveAjusteStorage(eventoId: string): string {
    return `olhar_presente_totem_ajuste_${eventoId}`;
  }

  private chaveCorStorage(eventoId: string): string {
    return `olhar_presente_totem_cor_${eventoId}`;
  }

  private carregarImagemStorage(eventoId: string): void {
    this.imagemBannerUrl.set(localStorage.getItem(this.chaveImagemStorage(eventoId)));
    const ajuste = localStorage.getItem(this.chaveAjusteStorage(eventoId));
    this.modoAjusteImagem.set(ajuste === 'contain' ? 'contain' : 'cover');
  }

  private carregarCorStorage(eventoId: string): void {
    const salva = localStorage.getItem(this.chaveCorStorage(eventoId));
    this.corFundoTotem.set(salva || '#ffffff');
  }

  private calcularLuminanciaHex(hex: string): number {
    const limpo = hex.replace('#', '').trim();
    const expandido =
      limpo.length === 3
        ? limpo
            .split('')
            .map((c) => c + c)
            .join('')
        : limpo;

    if (!/^[0-9a-fA-F]{6}$/.test(expandido)) return 1;

    const canal = (offset: number) => {
      const v = parseInt(expandido.slice(offset, offset + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };

    return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
  }

  private iniciarMonitoramentoPrazo(): void {
    this.atualizarContador();
    this.timerVerificacao = setInterval(() => {
      if (this.verificarSeExpirou()) {
        void this.encerrarPorExpiracao();
      } else {
        this.atualizarContador();
      }
    }, 1000);
  }

  private pararMonitoramentoPrazo(): void {
    if (this.timerVerificacao !== null) {
      clearInterval(this.timerVerificacao);
      this.timerVerificacao = null;
    }
  }

  private verificarSeExpirou(): boolean {
    return this.limiteEncerramentoMs !== null && Date.now() >= this.limiteEncerramentoMs;
  }

  private atualizarContador(): void {
    if (this.limiteEncerramentoMs === null) return;
    const restanteMs = Math.max(0, this.limiteEncerramentoMs - Date.now());
    const totalSegundos = Math.floor(restanteMs / 1000);
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    this.tempoRestanteTexto.set(`${pad(horas)}:${pad(minutos)}:${pad(segundos)}`);
    this.ultimosMinutos.set(restanteMs <= 5 * 60_000);
  }

  private async encerrarPorExpiracao(): Promise<void> {
    this.pararMonitoramentoPrazo();
    this.desligarCameraTotem();
    this.prazoExpirado.set(true);
    this.tempoRestanteTexto.set('00:00:00');

    const atual = this.evento();
    if (atual) {
      try {
        await this.signalRService.sairEDesconectar(atual.id);
      } catch {
        // Ignora falhas de desconexão ao encerrar a janela
      }
    }

    window.close();
  }
}
