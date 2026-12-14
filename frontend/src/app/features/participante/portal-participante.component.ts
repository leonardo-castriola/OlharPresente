import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { BiometriaService } from '../../core/services/biometria.service';
import { EventosService } from '../../core/services/eventos.service';
import { TermoConsentimentoBiometriaResponse } from '../../core/models/biometria-checkin.model';
import { EventoAulaResponse } from '../../core/models/evento.model';
import { BotaoTemaComponent } from '../../shared/botao-tema.component';
import { StatusMotorIaComponent } from '../../shared/status-motor-ia.component';

@Component({
  selector: 'app-portal-participante',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, BotaoTemaComponent, StatusMotorIaComponent],
  template: `
    <div class="pagina-container">
      <header class="topo">
        <div>
          <h2>OlharPresente — Portal do Participante</h2>
          <span>Olá, <strong>{{ authService.usuarioAtual()?.nomeCompleto }}</strong></span>
        </div>
        <div class="acoes-topo">
          <app-status-motor-ia />
          <app-botao-tema />
          <button type="button" class="btn-sair" (click)="authService.logout()">Sair</button>
        </div>
      </header>

      @if (feedbackGlobal(); as feedback) {
        <div
          [class]="feedback.tipo === 'sucesso' ? 'banner-sucesso' : 'banner-erro'"
          [attr.role]="feedback.tipo === 'erro' ? 'alert' : 'status'"
          aria-live="polite">
          @if (feedback.tipo === 'sucesso') {
            <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          } @else {
            <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          }
          <span class="banner-corpo">{{ feedback.texto }}</span>
          <button type="button" class="banner-fechar" aria-label="Fechar aviso" (click)="feedbackGlobal.set(null)">×</button>
        </div>
      }

      <main class="grade-principal">
        <!-- SEÇÃO 1: CADASTRO BIOMÉTRICO -->
        <section class="card">
          <h3>Minha Biometria Facial (LGPD)</h3>
          <p class="descricao">
            Capture uma foto nítida do seu rosto em local iluminado. A imagem original é descartada
            imediatamente após a extração do vetor matemático.
          </p>

          <ol class="passos-biometria" aria-label="Etapas para cadastrar biometria">
            <li [class.concluido]="cameraAtiva() || biometriaSalva()">1. Ativar câmera</li>
            <li [class.concluido]="consentimentoLgpd || biometriaSalva()">2. Aceitar termo LGPD</li>
            <li
              [class.concluido]="biometriaSalva()"
              [class.pronto]="!biometriaSalva() && cameraAtiva() && consentimentoLgpd">
              3. Capturar e salvar
            </li>
          </ol>

          <div class="area-camera">
            <video #videoElement autoplay playsinline [hidden]="!cameraAtiva()"></video>
            <canvas #canvasElement hidden></canvas>

            @if (!cameraAtiva()) {
              <div class="camera-placeholder">
                <p>Câmera desligada</p>
                <button type="button" class="btn-secundario" (click)="iniciarCamera()">
                  Ativar Câmera
                </button>
              </div>
            }
          </div>

          @if (termoLgpd(); as termo) {
            <div class="box-termo-lgpd">
              <div class="termo-topo">
                <strong>Termo de Consentimento Biométrico</strong>
                <span class="badge-termo">Versão {{ termo.versaoTermo }} • Retenção: {{ termo.diasRetencao }} dias</span>
              </div>
              <p><strong>Finalidade:</strong> {{ termo.finalidadeTratamento }}</p>
              <p>{{ termo.avisoDescarteImagem }} {{ termo.avisoRevogacao }}</p>
            </div>
          }

          <label class="checkbox-lgpd">
            <input type="checkbox" [(ngModel)]="consentimentoLgpd" />
            <span>
              Li e concordo com o Termo de Consentimento Biométrico
              @if (termoLgpd(); as termo) { (versão {{ termo.versaoTermo }}) }
              para processamento do meu vetor facial exclusivamente para controle de
              presença nos eventos inscritos (LGPD).
            </span>
          </label>

          <div class="acoes-biometria">
            <button
              type="button"
              class="btn-primario"
              [disabled]="!cameraAtiva() || !consentimentoLgpd || processandoBiometria()"
              (click)="capturarEEnviarBiometria()">
              {{ processandoBiometria() ? 'Processando Rosto...' : 'Capturar e Salvar Biometria' }}
            </button>

            <button
              type="button"
              class="btn-perigo"
              [disabled]="processandoBiometria()"
              (click)="revogarBiometria()">
              Revogar Meus Dados
            </button>
          </div>
        </section>

        <!-- SEÇÃO 2: EVENTOS E AULAS DISPONÍVEIS -->
        <section class="card">
          <div class="card-topo">
            <h3>Eventos e Aulas Abertos</h3>
            <button type="button" class="btn-link" (click)="carregarEventos()">Atualizar</button>
          </div>

          @if (carregandoEventos()) {
            <div class="estado-vazio" role="status"><p>Carregando programação...</p></div>
          } @else if (eventos().length === 0) {
            <div class="estado-vazio"><p>Nenhum evento ou aula aberto no momento.</p></div>
          } @else {
            <div class="lista-eventos">
              @for (evento of eventos(); track evento.id) {
                <article class="item-evento">
                  <div class="conteudo-evento">
                    <h4>{{ evento.titulo }}</h4>
                    <p class="meta">
                      {{ evento.local }} •
                      {{ evento.dataHoraInicio | date: 'dd/MM/yyyy HH:mm' }} às {{ evento.dataHoraFim | date: 'HH:mm' }}
                      @if (evento.apresentador) {
                        • Palestrante: <strong>{{ evento.apresentador }}</strong>
                      }
                    </p>
                    <p class="desc-evento">{{ evento.descricao }}</p>
                  </div>

                  <div class="rodape-evento">
                    <div class="badges-evento">
                      <span class="badge-vagas">
                        {{ evento.totalInscritos }} / {{ evento.capacidadeMaxima }} inscritos
                      </span>
                      @if (evento.dataHoraLimiteReabertura) {
                        <span class="badge-vagas">
                          Reaberto até {{ evento.dataHoraLimiteReabertura | date: 'dd/MM HH:mm' }}
                        </span>
                      }
                      @if (evento.presencaRegistrada) {
                        <span class="tag-presente">Presença confirmada</span>
                      } @else if (evento.usuarioInscrito) {
                        <span class="tag-presente">Inscrito</span>
                      }
                    </div>

                    @if (evento.presencaRegistrada) {
                      <button
                        type="button"
                        class="btn-secundario btn-inscrever"
                        disabled
                        title="Inscrições com presença registrada não podem ser desfeitas">
                        Presença Confirmada
                      </button>
                    } @else if (evento.usuarioInscrito) {
                      <button
                        type="button"
                        class="btn-perigo btn-inscrever"
                        [disabled]="processandoEventoId() === evento.id"
                        (click)="desfazerInscricao(evento)">
                        {{ processandoEventoId() === evento.id ? 'Desfazendo...' : 'Desfazer Inscrição' }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn-primario btn-inscrever"
                        [disabled]="evento.totalInscritos >= evento.capacidadeMaxima || processandoEventoId() === evento.id"
                        (click)="inscreverNoEvento(evento.id)">
                        @if (processandoEventoId() === evento.id) {
                          Inscrevendo...
                        } @else if (evento.totalInscritos >= evento.capacidadeMaxima) {
                          Lotado
                        } @else {
                          Inscrever-se
                        }
                      </button>
                    }
                  </div>
                </article>
              }
            </div>
          }
        </section>
      </main>
    </div>
  `,
  styles: [`
    .pagina-container { max-width: 1140px; margin: 0 auto; padding: 1.5rem; }
    .topo { display: flex; justify-content: space-between; align-items: center; padding-bottom: 1rem; border-bottom: 1px solid var(--cor-borda); margin-bottom: 1.5rem; }
    .topo h2 { margin: 0 0 0.25rem; color: var(--cor-texto-principal); }
    .grade-principal { display: grid; grid-template-columns: 1fr 1.2fr; gap: 1.5rem; }
    @media (max-width: 860px) { .grade-principal { grid-template-columns: 1fr; } }
    .card h3 { margin-top: 0; color: var(--cor-texto-principal); }
    .descricao { font-size: 0.9rem; color: var(--cor-texto-secundario); line-height: 1.5; }
    .passos-biometria {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.45rem;
      padding: 0;
      margin: 0.85rem 0 0;
    }
    @media (max-width: 520px) { .passos-biometria { grid-template-columns: 1fr; } }
    .passos-biometria li {
      font-size: 0.76rem;
      font-weight: 600;
      text-align: center;
      padding: 0.4rem 0.5rem;
      border-radius: var(--raio-sm);
      background: var(--cor-superficie-elevada);
      color: var(--cor-texto-secundario);
      border: 1px solid var(--cor-borda);
    }
    .passos-biometria li.concluido {
      background: var(--cor-sucesso-fundo);
      color: var(--cor-sucesso-texto);
      border-color: var(--cor-sucesso-borda);
    }
    .passos-biometria li.pronto {
      background: var(--cor-primaria-suave);
      color: var(--cor-primaria-hover);
      border-color: var(--cor-primaria-borda);
    }
    .area-camera {
      width: 100%;
      aspect-ratio: 4 / 3;
      background: var(--cor-escuro-fundo);
      border-radius: var(--raio-md);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 1rem 0;
    }
    video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
    .camera-placeholder { text-align: center; color: var(--cor-escuro-texto-suave); }
    .box-termo-lgpd {
      background: var(--cor-superficie-suave);
      border: 1px solid var(--cor-borda-forte);
      border-radius: var(--raio-md);
      padding: 0.8rem 0.95rem;
      margin-bottom: 0.9rem;
      font-size: 0.82rem;
      color: var(--cor-texto-corpo);
      line-height: 1.5;
    }
    .box-termo-lgpd p { margin: 0.35rem 0 0; }
    .termo-topo { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; color: var(--cor-texto-principal); }
    .badge-termo { background: #e0f2fe; color: #0369a1; font-weight: 600; font-size: 0.72rem; padding: 0.18rem 0.55rem; border-radius: var(--raio-pill); }
    .checkbox-lgpd { display: flex; gap: 0.6rem; align-items: flex-start; font-size: 0.84rem; color: var(--cor-texto-corpo); margin-bottom: 1rem; cursor: pointer; }
    .acoes-biometria { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .card-topo { display: flex; justify-content: space-between; align-items: center; }
    .lista-eventos { display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem; }
    .item-evento { display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; border: 1px solid var(--cor-borda); border-radius: var(--raio-md); background: var(--cor-superficie); }
    .item-evento h4 { margin: 0 0 0.25rem; color: var(--cor-texto-principal); }
    .meta { margin: 0; font-size: 0.825rem; color: var(--cor-texto-suave); }
    .desc-evento { margin: 0.5rem 0 0; font-size: 0.875rem; line-height: 1.55; text-align: justify; }
    .rodape-evento { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-top: 0.25rem; }
    .badges-evento { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .btn-inscrever { white-space: nowrap; flex-shrink: 0; }
    .badge-vagas { display: inline-block; background: var(--cor-primaria-suave); color: var(--cor-primaria-hover); font-size: 0.76rem; font-weight: 600; padding: 0.22rem 0.55rem; border-radius: var(--raio-pill); }
  `]
})
export class PortalParticipanteComponent implements OnInit, OnDestroy {
  readonly authService: AuthService = inject(AuthService);
  private readonly biometriaService = inject(BiometriaService);
  private readonly eventosService = inject(EventosService);

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('videoElement');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasElement');
  private mediaStream: MediaStream | null = null;

  readonly cameraAtiva = signal(false);
  readonly biometriaSalva = signal(false);
  readonly processandoBiometria = signal(false);
  readonly carregandoEventos = signal(false);
  readonly processandoEventoId = signal<string | null>(null);
  readonly eventos = signal<EventoAulaResponse[]>([]);
  readonly termoLgpd = signal<TermoConsentimentoBiometriaResponse | null>(null);
  readonly feedbackGlobal = signal<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  private readonly consentimentoLgpdSignal = signal(false);

  get consentimentoLgpd(): boolean {
    return this.consentimentoLgpdSignal();
  }

  set consentimentoLgpd(valor: boolean) {
    this.consentimentoLgpdSignal.set(valor);
    if (!valor) {
      this.biometriaSalva.set(false);
    }
  }

  ngOnInit(): void {
    this.carregarTermoLgpd();
    this.carregarEventos();
  }

  private carregarTermoLgpd(): void {
    this.biometriaService.obterTermoAtual().subscribe({
      next: (termo) => this.termoLgpd.set(termo),
      error: () => {
        this.termoLgpd.set({
          versaoTermo: '1.0',
          finalidadeTratamento:
            'Identificação biométrica por vetor facial (512 dimensões) exclusivamente para controle de presença nos eventos e aulas em que o titular estiver inscrito.',
          diasRetencao: 365,
          avisoDescarteImagem:
            'A fotografia capturada é descartada imediatamente em memória após a extração do vetor matemático de 512 dimensões.',
          avisoRevogacao:
            'O vetor facial pode ser revogado e excluído a qualquer momento pelo titular.'
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.pararCamera();
  }

  async iniciarCamera(): Promise<void> {
    this.feedbackGlobal.set(null);
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false
      });

      const video = this.videoRef()?.nativeElement;
      if (video) {
        video.srcObject = this.mediaStream;
        this.biometriaSalva.set(false);
        this.cameraAtiva.set(true);
      }
    } catch {
      this.feedbackGlobal.set({
        tipo: 'erro',
        texto: 'Não foi possível acessar a webcam. Verifique as permissões do navegador.'
      });
    }
  }

  capturarEEnviarBiometria(): void {
    const video = this.videoRef()?.nativeElement;
    const canvas = this.canvasRef()?.nativeElement;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const contexto = canvas.getContext('2d');
    if (!contexto) return;

    contexto.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        this.processandoBiometria.set(true);
        this.feedbackGlobal.set(null);

        this.biometriaService.cadastrarBiometria(this.consentimentoLgpd, blob).subscribe({
          next: (res) => {
            this.processandoBiometria.set(false);
            this.biometriaSalva.set(true);
            this.feedbackGlobal.set({
              tipo: 'sucesso',
              texto: `${res.mensagem} (Confiança de detecção: ${(res.confiancaDeteccao * 100).toFixed(1)}%)`
            });
            this.pararCamera();
          },
          error: (err) => {
            this.processandoBiometria.set(false);
            this.biometriaSalva.set(false);
            this.feedbackGlobal.set({
              tipo: 'erro',
              texto: err.error?.erro ?? 'Falha ao processar biometria facial.'
            });
          }
        });
      },
      'image/jpeg',
      0.92
    );
  }

  revogarBiometria(): void {
    this.processandoBiometria.set(true);
    this.feedbackGlobal.set(null);

    this.biometriaService.revogarBiometria().subscribe({
      next: () => {
        this.processandoBiometria.set(false);
        this.biometriaSalva.set(false);
        this.consentimentoLgpd = false;
        this.feedbackGlobal.set({
          tipo: 'sucesso',
          texto: 'Seu vetor facial foi excluído permanentemente do sistema.'
        });
      },
      error: (err) => {
        this.processandoBiometria.set(false);
        this.feedbackGlobal.set({
          tipo: 'erro',
          texto: err.error?.erro ?? 'Não foi possível revogar a biometria.'
        });
      }
    });
  }

  carregarEventos(): void {
    this.carregandoEventos.set(true);
    this.eventosService.listarAbertos().subscribe({
      next: (lista) => {
        this.eventos.set(lista);
        this.carregandoEventos.set(false);
      },
      error: () => this.carregandoEventos.set(false)
    });
  }

  inscreverNoEvento(eventoId: string): void {
    this.feedbackGlobal.set(null);
    this.processandoEventoId.set(eventoId);
    this.eventosService.inscrever(eventoId).subscribe({
      next: (res) => {
        this.processandoEventoId.set(null);
        this.feedbackGlobal.set({ tipo: 'sucesso', texto: res.mensagem });
        this.carregarEventos();
      },
      error: (err) => {
        this.processandoEventoId.set(null);
        this.feedbackGlobal.set({
          tipo: 'erro',
          texto: err.error?.erro ?? 'Não foi possível concluir sua inscrição.'
        });
        this.carregarEventos();
      }
    });
  }

  desfazerInscricao(evento: EventoAulaResponse): void {
    if (!window.confirm(`Deseja realmente desfazer sua inscrição em "${evento.titulo}"?`)) {
      return;
    }

    this.feedbackGlobal.set(null);
    this.processandoEventoId.set(evento.id);
    this.eventosService.cancelarInscricao(evento.id).subscribe({
      next: (res) => {
        this.processandoEventoId.set(null);
        this.feedbackGlobal.set({ tipo: 'sucesso', texto: res.mensagem });
        this.carregarEventos();
      },
      error: (err) => {
        this.processandoEventoId.set(null);
        this.feedbackGlobal.set({
          tipo: 'erro',
          texto: err.error?.erro ?? 'Não foi possível desfazer sua inscrição.'
        });
        this.carregarEventos();
      }
    });
  }

  private pararCamera(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    this.cameraAtiva.set(false);
  }
}