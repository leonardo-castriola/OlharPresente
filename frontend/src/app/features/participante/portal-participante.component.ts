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

@Component({
  selector: 'app-portal-participante',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <div class="pagina-container">
      <header class="topo">
        <div>
          <h2>OlharPresente — Portal do Participante</h2>
          <span>Olá, <strong>{{ authService.usuarioAtual()?.nomeCompleto }}</strong></span>
        </div>
        <button type="button" class="btn-sair" (click)="authService.logout()">Sair</button>
      </header>

      @if (feedbackGlobal(); as feedback) {
        <div [class]="feedback.tipo === 'sucesso' ? 'banner-sucesso' : 'banner-erro'">
          {{ feedback.texto }}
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
            <p>Carregando programação...</p>
          } @else if (eventos().length === 0) {
            <p class="vazio">Nenhum evento ou aula aberto no momento.</p>
          } @else {
            <div class="lista-eventos">
              @for (evento of eventos(); track evento.id) {
                <article class="item-evento">
                  <div class="conteudo-evento">
                    <h4>{{ evento.titulo }}</h4>
                    <p class="meta">
                      {{ evento.local }} •
                      {{ evento.dataHoraInicio | date: 'dd/MM/yyyy HH:mm' }}
                      @if (evento.apresentador) {
                        • Palestrante: <strong>{{ evento.apresentador }}</strong>
                      }
                    </p>
                    <p class="desc-evento">{{ evento.descricao }}</p>
                  </div>

                  <div class="rodape-evento">
                    <span class="badge-vagas">
                      {{ evento.totalInscritos }} / {{ evento.capacidadeMaxima }} inscritos
                    </span>

                    <button
                      type="button"
                      class="btn-primario btn-inscrever"
                      [disabled]="evento.totalInscritos >= evento.capacidadeMaxima"
                      (click)="inscreverNoEvento(evento.id)">
                      {{ evento.totalInscritos >= evento.capacidadeMaxima ? 'Lotado' : 'Inscrever-se' }}
                    </button>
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
    .pagina-container { max-width: 1120px; margin: 0 auto; padding: 1.5rem; font-family: system-ui, sans-serif; color: #1e293b; }
    .topo { display: flex; justify-content: space-between; align-items: center; padding-bottom: 1rem; border-bottom: 1px solid #e2e8f0; margin-bottom: 1.5rem; }
    .topo h2 { margin: 0 0 0.25rem; color: #0f172a; }
    .grade-principal { display: grid; grid-template-columns: 1fr 1.2fr; gap: 1.5rem; }
    @media (max-width: 860px) { .grade-principal { grid-template-columns: 1fr; } }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .card h3 { margin-top: 0; color: #0f172a; }
    .descricao { font-size: 0.875rem; color: #64748b; line-height: 1.4; }
    .area-camera {
      width: 100%;
      aspect-ratio: 4 / 3;
      background: #0f172a;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 1rem 0;
    }
    video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
    .camera-placeholder { text-align: center; color: #cbd5e1; }
    .box-termo-lgpd {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 0.75rem 0.9rem;
      margin-bottom: 0.85rem;
      font-size: 0.8rem;
      color: #334155;
      line-height: 1.45;
    }
    .box-termo-lgpd p { margin: 0.35rem 0 0; }
    .termo-topo { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; color: #0f172a; }
    .badge-termo { background: #e0f2fe; color: #0369a1; font-weight: 600; font-size: 0.72rem; padding: 0.15rem 0.5rem; border-radius: 999px; }
    .checkbox-lgpd { display: flex; gap: 0.6rem; align-items: flex-start; font-size: 0.825rem; color: #334155; margin-bottom: 1rem; cursor: pointer; }
    .acoes-biometria { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .btn-primario { background: #2563eb; color: #fff; border: none; padding: 0.65rem 1rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-primario:disabled { background: #94a3b8; cursor: not-allowed; }
    .btn-secundario { background: #334155; color: #fff; border: none; padding: 0.6rem 1rem; border-radius: 6px; cursor: pointer; }
    .btn-perigo { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.65rem 1rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-sair { background: transparent; border: 1px solid #cbd5e1; padding: 0.45rem 0.9rem; border-radius: 6px; cursor: pointer; }
    .btn-link { background: none; border: none; color: #2563eb; font-weight: 600; cursor: pointer; }
    .card-topo { display: flex; justify-content: space-between; align-items: center; }
    .lista-eventos { display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem; }
    .item-evento { display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; border: 1px solid #e2e8f0; border-radius: 8px; }
    .item-evento h4 { margin: 0 0 0.25rem; }
    .meta { margin: 0; font-size: 0.825rem; color: #64748b; }
    .desc-evento { margin: 0.5rem 0 0; font-size: 0.875rem; line-height: 1.5; text-align: justify; }
    .rodape-evento { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-top: 0.25rem; }
    .btn-inscrever { white-space: nowrap; flex-shrink: 0; }
    .badge-vagas { display: inline-block; background: #eff6ff; color: #1d4ed8; font-size: 0.75rem; font-weight: 600; padding: 0.2rem 0.5rem; border-radius: 4px; }
    .banner-sucesso { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 0.85rem 1rem; border-radius: 8px; margin-bottom: 1.25rem; font-weight: 500; }
    .banner-erro { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 0.85rem 1rem; border-radius: 8px; margin-bottom: 1.25rem; font-weight: 500; }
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
  readonly processandoBiometria = signal(false);
  readonly carregandoEventos = signal(false);
  readonly eventos = signal<EventoAulaResponse[]>([]);
  readonly termoLgpd = signal<TermoConsentimentoBiometriaResponse | null>(null);
  readonly feedbackGlobal = signal<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  consentimentoLgpd = false;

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
            this.feedbackGlobal.set({
              tipo: 'sucesso',
              texto: `${res.mensagem} (Confiança de detecção: ${(res.confiancaDeteccao * 100).toFixed(1)}%)`
            });
            this.pararCamera();
          },
          error: (err) => {
            this.processandoBiometria.set(false);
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
    this.eventosService.inscrever(eventoId).subscribe({
      next: (res) => {
        this.feedbackGlobal.set({ tipo: 'sucesso', texto: res.mensagem });
        this.carregarEventos();
      },
      error: (err) => {
        this.feedbackGlobal.set({
          tipo: 'erro',
          texto: err.error?.erro ?? 'Não foi possível concluir sua inscrição.'
        });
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