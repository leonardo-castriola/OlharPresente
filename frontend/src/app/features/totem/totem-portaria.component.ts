import {
  Component,
  ElementRef,
  HostListener,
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
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import {
  EnumStatusEvento,
  EventoAulaResponse,
  InscritoPresencaDto
} from '../../core/models/evento.model';
import { CheckInResponse } from '../../core/models/biometria-checkin.model';
import {
  DetectorAproximacaoRosto,
  avaliarQualidadeRoiCentral,
  extrairLuminanciasRoiCentral
} from './detector-aproximacao';
import { FeedbackSonoroTotem } from './feedback-sonoro-totem';
import { gerarQrCodeSvg } from '../admin/qr-svg-generator';
import { ModalQrEventoComponent } from '../admin/modal-qr-evento.component';
import { TotemListaAtendenteComponent } from './totem-lista-atendente.component';

interface NativeFaceDetector {
  detect(source: HTMLVideoElement): Promise<Array<{ boundingBox?: { width: number } }>>;
}

interface ScreenWakeLockSentinel {
  released: boolean;
  release(): Promise<void>;
}

interface CameraDispositivo {
  deviceId: string;
  label: string;
}

@Component({
  selector: 'app-totem-portaria',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    TotemListaAtendenteComponent,
    ModalQrEventoComponent
  ],
  template: `
    <div
      class="totem-backdrop"
      [style.background-color]="corFundoTotem()"
      [class.tema-escuro]="ehFundoEscuro()">
      <div class="totem-pagina">
      @if (carregando()) {
        <div class="totem-card estado-central" role="status">
          <p>Carregando terminal de portaria...</p>
        </div>
      } @else if (prazoExpirado()) {
        <div class="totem-card estado-central card-expirado" role="alert">
          <h2>Tempo Limite de Validação Encerrado</h2>
          <p>
            O prazo configurado para validação de presença deste evento expirou e a portaria foi encerrada automaticamente.
          </p>
          <div class="acoes-expirado">
            <button type="button" class="btn-secundario btn-touch-md" (click)="fecharJanela()">
              Fechar Janela Agora
            </button>
            <button type="button" class="btn-primario btn-touch-md" (click)="voltarAoPainelAdmin()">
              Voltar ao Painel Admin
            </button>
          </div>
        </div>
      } @else if (evento(); as ev) {
        <div
          class="layout-totem"
          [class.modo-autoatendimento]="ehAutoatendimento()"
          [class.sem-banner]="!ehAutoatendimento() && bannerOcultoAtendente()">
          <!-- COLUNA ESQUERDA: IMAGEM / BANNER DO EVENTO (SOMENTE VISUALIZAÇÃO) -->
          @if (ehAutoatendimento() || !bannerOcultoAtendente()) {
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
          }

          <!-- COLUNA DIREITA: CABEÇALHO, CÂMERA/CHECK-IN E (NO MODO ATENDENTE) LISTA DE PRESENÇA -->
          <main class="coluna-operacao">
            <header class="totem-topo">
              <div>
                <span
                  class="marca"
                  [class.marca-quiosque]="ehAutoatendimento()"
                  [title]="ehAutoatendimento() ? 'Pressione por 2,5s ou use Ctrl+Shift+K para abrir controles do operador' : ''"
                  (pointerdown)="iniciarPressaoOperador()"
                  (pointerup)="cancelarPressaoOperador()"
                  (pointerleave)="cancelarPressaoOperador()"
                  (pointercancel)="cancelarPressaoOperador()">
                  OlharPresente • {{ ehAutoatendimento() ? 'Autoatendimento' : 'Modo Totem' }}
                </span>
                <h1>{{ ev.titulo }}</h1>
                <p class="meta">
                  {{ ev.local }} • {{ ev.dataHoraInicio | date: 'dd/MM/yyyy HH:mm' }} até {{ ev.dataHoraFim | date: 'HH:mm' }}
                  @if (ev.apresentador) {
                    • Palestrante: <strong>{{ ev.apresentador }}</strong>
                  }
                  @if (horarioAberturaCheckIn() && horarioFechamentoCheckIn()) {
                    • Check-in: {{ horarioAberturaCheckIn() | date: 'HH:mm' }} às {{ horarioFechamentoCheckIn() | date: 'HH:mm' }}
                  }
                </p>
              </div>

              <div class="indicadores-topo">
                <div class="acoes-indicadores">
                  <span class="signalr-status" [class.online]="signalRService.conectado() && !redeOffline()">
                    @if (redeOffline()) {
                      ○ Sem rede
                    } @else {
                      {{ signalRService.conectado() ? '● Tempo Real Conectado' : '○ Desconectado' }}
                    }
                  </span>
                  @if (!ehAutoatendimento()) {
                    <button
                      type="button"
                      class="btn-tela-cheia"
                      [class.ativo]="autoCapturaAtendente()"
                      [attr.aria-pressed]="autoCapturaAtendente()"
                      title="Ativar ou desativar captura automática por aproximação no Modo Atendente"
                      (click)="alternarAutoCapturaAtendente()">
                      {{ autoCapturaAtendente() ? 'Auto-captura: On' : 'Auto-captura: Off' }}
                    </button>
                    <button
                      type="button"
                      class="btn-tela-cheia"
                      (click)="alternarBannerAtendente()">
                      {{ bannerOcultoAtendente() ? 'Mostrar Banner' : 'Ocultar Banner' }}
                    </button>
                    <button
                      type="button"
                      class="btn-tela-cheia"
                      (click)="mostrarModalQr.set(true)">
                      QR Inscrição
                    </button>
                    <button
                      type="button"
                      class="btn-tela-cheia"
                      [attr.aria-pressed]="somAtivo()"
                      (click)="alternarSom()">
                      {{ somAtivo() ? 'Som: Ligado' : 'Som: Mudo' }}
                    </button>
                    @if (suportaTelaCheia) {
                      <button
                        type="button"
                        class="btn-tela-cheia"
                        (click)="alternarTelaCheia()">
                        {{ emTelaCheia() ? 'Sair Tela Cheia' : 'Tela Cheia' }}
                      </button>
                    }
                  }
                </div>
                @if (aguardandoAbertura() && tempoParaAberturaTexto()) {
                  <span class="badge-tempo alerta">
                    Abre em {{ tempoParaAberturaTexto() }}
                  </span>
                } @else if (tempoRestanteTexto()) {
                  <span class="badge-tempo" [class.alerta]="ultimosMinutos()">
                    Encerra em {{ tempoRestanteTexto() }}
                  </span>
                }
              </div>
            </header>

            @if (ehAutoatendimento() && painelOperadorAberto()) {
              <div class="barra-operador-totem" role="region" aria-label="Controles do operador do totem">
                <span class="operador-titulo">Controles do Operador</span>
                <div class="operador-acoes">
                  <button
                    type="button"
                    class="btn-tela-cheia"
                    [attr.aria-pressed]="somAtivo()"
                    (click)="alternarSom()">
                    {{ somAtivo() ? 'Som: Ligado' : 'Som: Mudo' }}
                  </button>
                  @if (suportaTelaCheia) {
                    <button type="button" class="btn-tela-cheia" (click)="alternarTelaCheia()">
                      {{ emTelaCheia() ? 'Sair Tela Cheia' : 'Tela Cheia' }}
                    </button>
                  }
                  @if (camerasDisponiveis().length > 1) {
                    <select
                      class="select-camera-totem"
                      aria-label="Selecionar câmera do totem"
                      [ngModel]="cameraSelecionadaId()"
                      (ngModelChange)="selecionarCamera($event)">
                      @for (cam of camerasDisponiveis(); track cam.deviceId) {
                        <option [value]="cam.deviceId">{{ cam.label }}</option>
                      }
                    </select>
                  }
                  @if (cameraTotemAtiva()) {
                    <button type="button" class="btn-tela-cheia" (click)="desligarCameraTotem()">
                      Desligar Câmera
                    </button>
                  } @else {
                    <button type="button" class="btn-tela-cheia" (click)="ligarCameraTotem()">
                      Ligar Câmera
                    </button>
                  }
                  <button type="button" class="btn-tela-cheia" (click)="fecharPainelOperador()">
                    Bloquear
                  </button>
                </div>
              </div>
            }

            @if (redeOffline()) {
              <div class="totem-feedback aviso" role="alert" aria-live="assertive">
                <svg class="icone-feedback" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div class="conteudo-feedback">
                  <strong>Sem conexão com a rede — reconectando automaticamente</strong>
                  <p>A captura automática foi pausada e será retomada assim que a conexão voltar.</p>
                </div>
              </div>
            }

            @if (mensagemErro()) {
              <div class="totem-feedback erro" role="alert" aria-live="assertive">
                <svg class="icone-feedback" xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div class="conteudo-feedback">
                  <strong>{{ ehAutoatendimento() ? 'Procure o atendente na recepção' : 'Não foi possível confirmar' }}</strong>
                  <p>{{ mensagemErro() }}</p>
                </div>
                <button type="button" class="btn-limpar-feedback" (click)="limparFeedback()">Limpar</button>
              </div>
            }

            @if (ev.status !== EnumStatusEvento.EmAndamento) {
              <div class="totem-card aviso-totem" role="status">
                A portaria deste evento não está aberta no momento (status atual: <strong>{{ obterNomeStatus(ev.status) }}</strong>).
              </div>
            } @else if (aguardandoAbertura()) {
              <div class="totem-card estado-central aviso-totem" role="status" aria-live="polite">
                <h2>Check-in ainda não liberado</h2>
                <p>
                  A janela de validação de presença abre em <strong>{{ tempoParaAberturaTexto() }}</strong>
                  @if (horarioAberturaCheckIn(); as abertura) {
                    (a partir de <strong>{{ abertura | date: 'dd/MM/yyyy HH:mm' }}</strong> — tolerância de {{ ev.toleranciaMinutosAntes }} min antes do início).
                  }
                </p>
                <p class="meta-espera">Esta tela será liberada automaticamente assim que a janela iniciar.</p>
              </div>
            } @else {
              <section class="totem-card">
                <div class="grade-totem">
                  <!-- CÂMERA DO TOTEM -->
                  <div class="box-camera">
                    <div class="palco-camera">
                      <video #videoTotem autoplay playsinline [hidden]="!cameraTotemAtiva()"></video>
                      <canvas #canvasTotem hidden></canvas>

                      @if (cameraTotemAtiva()) {
                        <div class="guia-rosto" aria-hidden="true">
                          <div
                            class="oval-rosto"
                            [class.detectando]="aproximacaoDetectada() || validandoRosto()"
                            [attr.data-estado]="estadoMoldura()"></div>
                        </div>

                        @if (ehAutoatendimento() && ultimoResultadoCheckIn(); as resOverlay) {
                          <div
                            class="overlay-resultado-camera"
                            [class.sucesso]="!resOverlay.jaEstavaRegistrado"
                            [class.aviso]="resOverlay.jaEstavaRegistrado"
                            aria-hidden="true">
                            <div class="overlay-icone">
                              @if (resOverlay.jaEstavaRegistrado) {
                                !
                              } @else {
                                ✓
                              }
                            </div>
                            <strong class="overlay-nome">{{ resOverlay.nomeParticipante }}</strong>
                            <span class="overlay-subtitulo">
                              {{ resOverlay.jaEstavaRegistrado ? 'Presença já registrada' : 'Presença confirmada!' }}
                            </span>
                            @if (emCooldown()) {
                              <div class="trilha-cooldown">
                                <div class="barra-cooldown" [style.animation-duration.s]="cooldownAutoatendimentoSeg()"></div>
                              </div>
                            }
                          </div>
                        } @else if (ehAutoatendimento() && mensagemErro()) {
                          <div class="overlay-resultado-camera erro" aria-hidden="true">
                            <div class="overlay-icone">!</div>
                            <strong class="overlay-nome">Não reconhecido</strong>
                            <span class="overlay-subtitulo">Escaneie o QR Code ao lado ou procure o atendente</span>
                            @if (emCooldown()) {
                              <div class="trilha-cooldown">
                                <div class="barra-cooldown" [style.animation-duration.s]="cooldownAutoatendimentoSeg()"></div>
                              </div>
                            }
                          </div>
                        } @else {
                          <div class="dica-camera">
                            @if (validandoRosto()) {
                              Identificando rosto...
                            } @else if (redeOffline()) {
                              Sem conexão — aguardando rede...
                            } @else if (capturaAutomaticaAtiva() && emCooldown()) {
                              Pronto para o próximo participante em instantes...
                            } @else if (capturaAutomaticaAtiva() && dicaQualidadeCamera()) {
                              {{ dicaQualidadeCamera() }}
                            } @else if (capturaAutomaticaAtiva() && aproximacaoDetectada()) {
                              Mantenha o rosto parado por um instante...
                            } @else if (capturaAutomaticaAtiva()) {
                              Aproxime o rosto na moldura para validação automática
                            } @else {
                              Posicione o rosto na moldura em local iluminado (Espaço para capturar)
                            }
                          </div>
                        }
                      } @else {
                        <div class="placeholder-totem">
                          <p class="texto-placeholder">
                            {{ ehAutoatendimento()
                              ? 'Toque abaixo para iniciar a câmera de autoatendimento automático'
                              : 'Toque abaixo para iniciar a câmera de reconhecimento facial' }}
                          </p>
                          <button type="button" class="btn-primario btn-touch-lg" (click)="ligarCameraTotem()">
                            Ligar Câmera do Totem
                          </button>
                        </div>
                      }
                    </div>

                    @if (cameraTotemAtiva()) {
                      <div class="controles-totem">
                        @if (ehAutoatendimento()) {
                          <div class="status-auto-totem" role="status" aria-live="polite">
                            @if (redeOffline()) {
                              ● Aguardando reconexão de rede...
                            } @else if (validandoRosto()) {
                              ● Identificando presença automaticamente...
                            } @else if (emCooldown()) {
                              ● Aguardando próximo participante...
                            } @else if (dicaQualidadeCamera()) {
                              ● {{ dicaQualidadeCamera() }}
                            } @else if (aproximacaoDetectada()) {
                              ● Rosto detectado — validando em instantes...
                            } @else {
                              ● Captura automática ativa — aproxime-se da câmera
                            }
                          </div>
                        } @else {
                          <button
                            type="button"
                            class="btn-capturar btn-touch-lg"
                            [disabled]="validandoRosto() || emCooldown() || redeOffline()"
                            (click)="capturarEValidarRosto()">
                            @if (validandoRosto()) {
                              Identificando...
                            } @else if (emCooldown()) {
                              Aguarde um instante...
                            } @else {
                              Validar Presença Agora
                            }
                          </button>
                          @if (camerasDisponiveis().length > 1) {
                            <select
                              class="select-camera-totem"
                              aria-label="Selecionar câmera do totem"
                              [ngModel]="cameraSelecionadaId()"
                              (ngModelChange)="selecionarCamera($event)">
                              @for (cam of camerasDisponiveis(); track cam.deviceId) {
                                <option [value]="cam.deviceId">{{ cam.label }}</option>
                              }
                            </select>
                          }
                          <button type="button" class="btn-secundario btn-touch-md" (click)="desligarCameraTotem()">
                            Desligar
                          </button>
                        }
                      </div>
                    }
                  </div>

                  <!-- FEEDBACK DO CHECK-IN E FALLBACK (APENAS MODO ATENDENTE) -->
                  <div class="box-fallback">
                    @if (ultimoResultadoCheckIn(); as resultado) {
                      <div
                        class="totem-feedback"
                        [class.sucesso]="!resultado.jaEstavaRegistrado"
                        [class.aviso]="resultado.jaEstavaRegistrado"
                        role="status"
                        aria-live="polite">
                        <svg class="icone-feedback" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          @if (resultado.jaEstavaRegistrado) {
                            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                          } @else {
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                          }
                        </svg>
                        <div class="conteudo-feedback">
                          <span class="nome-confirmado">{{ resultado.nomeParticipante }}</span>
                          <strong>{{ resultado.mensagem }}</strong>
                          @if (resultado.nivelConfianca && !ehAutoatendimento()) {
                            <p>Similaridade: {{ (resultado.nivelConfianca * 100).toFixed(1) }}%</p>
                          }
                          <span class="nota-rearme">Pronto para o próximo participante em instantes.</span>
                        </div>
                        <button type="button" class="btn-limpar-feedback" (click)="limparFeedback()">OK</button>
                      </div>
                    } @else if (!mensagemErro()) {
                      <div class="estado-espera" role="status">
                        <strong>{{ ehAutoatendimento() ? 'Aproxime-se da câmera' : 'Pronto para check-in' }}</strong>
                        <p>
                          {{ ehAutoatendimento()
                            ? 'Posicione seu rosto na moldura. Sua presença será validada automaticamente sem precisar tocar na tela.'
                            : 'Posicione o participante na câmera ou use o fallback por documento abaixo.' }}
                        </p>
                      </div>
                    }

                    @if (ehAutoatendimento()) {
                      <div class="nota-atendente nota-atendente-qr" role="note">
                        @if (qrParticipante(); as qr) {
                          <div class="qr-totem-box" aria-hidden="true">
                            <svg
                              class="qr-totem-svg"
                              [attr.viewBox]="'0 0 ' + qr.viewBoxSize + ' ' + qr.viewBoxSize"
                              shape-rendering="crispEdges">
                              <rect width="100%" height="100%" fill="#ffffff" />
                              <path [attr.d]="qr.pathData" fill="#0f172a" />
                            </svg>
                          </div>
                        }
                        <div class="nota-atendente-texto">
                          <strong>Sem biometria facial cadastrada?</strong>
                          <p>
                            Escaneie o QR Code no seu celular para cadastrar sua biometria agora ou
                            procure o atendente na recepção para realizar a validação da sua presença.
                          </p>
                        </div>
                      </div>
                    } @else {
                      <div class="fallback-form">
                        <div class="fallback-topo">
                          <h4>Check-in Manual (Fallback)</h4>
                          <span class="atalhos-atendente">Espaço: capturar • F2: buscar • Esc: limpar</span>
                        </div>
                        <p class="meta-card">Digite o nome, CPF ou matrícula do participante pendente para confirmar.</p>
                        <div class="linha-fallback">
                          <input
                            #inputFallbackManual
                            type="text"
                            [ngModel]="textoFallback()"
                            (ngModelChange)="textoFallback.set($event)"
                            (keyup.enter)="executarFallbackManual()"
                            aria-label="Nome, CPF ou Matrícula do participante"
                            placeholder="Nome, CPF ou Matrícula" />
                          <button
                            type="button"
                            class="btn-secundario btn-touch-md"
                            [disabled]="!textoFallback().trim() || processandoManual() || redeOffline()"
                            (click)="executarFallbackManual()">
                            {{ processandoManual() ? 'Validando...' : 'Confirmar' }}
                          </button>
                        </div>

                        @if (sugestoesFallback().length > 0) {
                          <ul class="lista-sugestoes-fallback" role="listbox" aria-label="Participantes pendentes encontrados">
                            @for (sug of sugestoesFallback(); track sug.inscricaoId) {
                              <li>
                                <button
                                  type="button"
                                  class="btn-sugestao"
                                  [disabled]="processandoManual() || redeOffline()"
                                  (click)="confirmarSugestaoFallback(sug)">
                                  <span class="sugestao-info">
                                    <strong>{{ sug.nomeCompleto }}</strong>
                                    <span class="sugestao-doc">{{ mascararDocumento(sug.documento) }}</span>
                                  </span>
                                  <span class="sugestao-acao">✓ Confirmar</span>
                                </button>
                              </li>
                            }
                          </ul>
                        }
                      </div>
                    }
                  </div>
                </div>
              </section>
            }

            <!-- AUTOATENDIMENTO: 10 ÚLTIMAS PRESENÇAS CONFIRMADAS (ORDEM DECRESCENTE, SEM DOCUMENTO) -->
            @if (ehAutoatendimento()) {
              <section class="totem-card">
                <div class="topo-lista">
                  <h3>Últimas Presenças Confirmadas ({{ ultimasPresencasConfirmadas().length }})</h3>
                </div>

                @if (ultimasPresencasConfirmadas().length === 0) {
                  <p class="vazio">Nenhuma presença confirmada até o momento.</p>
                } @else {
                  <ol class="lista-ultimas-presencas" aria-label="Últimas 10 presenças confirmadas">
                    @for (item of ultimasPresencasConfirmadas(); track item.inscricaoId) {
                      <li class="item-ultima-presenca">
                        <span class="ultima-nome">{{ item.nomeCompleto }}</span>
                        <span class="ultima-hora">
                          {{ item.dataHoraCheckIn ? (item.dataHoraCheckIn | date: 'HH:mm:ss') : '-' }}
                        </span>
                      </li>
                    }
                  </ol>
                }
              </section>
            } @else {
              <!-- MODO ATENDENTE: LISTA COMPLETA COM KPIS, BUSCA, FILTROS E VALIDAÇÃO EM 1 CLIQUE -->
              <app-totem-lista-atendente
                [inscritos]="inscritos()"
                [podeValidar]="ev.status === EnumStatusEvento.EmAndamento && !aguardandoAbertura() && !prazoExpirado() && !redeOffline()"
                [validandoDocumento]="validandoDocumentoLista()"
                [usuarioRecemConfirmadoId]="usuarioRecemConfirmadoId()"
                (recarregar)="carregarPresencas(ev.id)"
                (validarManual)="validarNaListaAtendente($event)" />
            }
          </main>
        </div>
      } @else {
        <div class="totem-card estado-central">
          <p>{{ mensagemErro() ?? 'Evento não encontrado.' }}</p>
        </div>
      }
      </div>

      @if (mostrarModalQr() && evento(); as evQr) {
        <app-modal-qr-evento
          [evento]="evQr"
          (fechar)="mostrarModalQr.set(false)" />
      }
    </div>
  `,
  styles: [`
    .totem-pagina { max-width: 1600px; min-height: 100vh; margin: 0 auto; padding: 1.5rem; color: var(--totem-texto); }
    .layout-totem { display: grid; grid-template-columns: minmax(320px, 460px) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    .layout-totem.sem-banner { grid-template-columns: 1fr; }
    @media (max-width: 1024px) { .layout-totem { grid-template-columns: 1fr; } }
    .coluna-imagem { position: sticky; top: 1.5rem; }
    .card-imagem {
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: var(--raio-lg);
      overflow: hidden;
      min-height: calc(100vh - 3rem);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
    }
    .card-imagem.modo-preencher { height: calc(100vh - 3rem); min-height: 0; }
    .card-imagem.modo-ajustar { min-height: 0; background: transparent; border-color: transparent; box-shadow: none; }
    @media (max-width: 1024px) {
      .coluna-imagem { position: static; }
      .card-imagem { min-height: 180px; }
      .card-imagem.modo-preencher { height: 280px; }
    }
    .moldura-imagem { flex: 1; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
    .card-imagem.modo-preencher .moldura-imagem img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card-imagem.modo-ajustar .moldura-imagem img { width: 100%; height: auto; max-height: calc(100vh - 3rem); object-fit: contain; border-radius: var(--raio-lg); box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28); display: block; }
    .placeholder-imagem { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2rem 1.5rem; color: #cbd5e1; gap: 0.65rem; background: linear-gradient(165deg, #0f172a 0%, #1e293b 100%); }
    .marca-poster { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #60a5fa; }
    .placeholder-imagem h2 { margin: 0; color: #f8fafc; font-size: 1.35rem; line-height: 1.3; }
    .poster-palestrante { margin: 0; color: #93c5fd; font-size: 0.95rem; font-weight: 600; }
    .poster-meta { margin: 0.25rem 0 0; font-size: 0.85rem; color: #94a3b8; line-height: 1.5; }
    .coluna-operacao { display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }
    .totem-topo { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; padding-bottom: 1rem; border-bottom: 1px solid var(--totem-borda-topo); }
    .marca { display: inline-block; background: var(--totem-pill-bg); border: 1px solid var(--totem-pill-borda); color: var(--totem-marca-texto); padding: 0.25rem 0.65rem; border-radius: var(--raio-pill); font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .totem-topo h1 { margin: 0.45rem 0 0.35rem; font-size: clamp(1.35rem, 2.2vw, 1.75rem); color: var(--totem-titulo); }
    .totem-topo .meta { margin: 0; font-size: 0.94rem; color: var(--totem-meta); }
    .totem-topo .meta strong { color: var(--totem-titulo); }
    .indicadores-topo { display: flex; flex-direction: column; align-items: flex-end; gap: 0.45rem; }
    .acoes-indicadores { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; justify-content: flex-end; }
    .btn-tela-cheia { background: var(--totem-pill-bg); color: var(--totem-titulo); border: 1px solid var(--totem-pill-borda); padding: 0.3rem 0.7rem; border-radius: var(--raio-pill); font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .btn-tela-cheia.ativo { background: var(--cor-primaria); border-color: var(--cor-primaria); color: #ffffff; }
    .signalr-status { background: var(--totem-pill-bg); border: 1px solid var(--totem-pill-borda); color: var(--totem-offline-texto); padding: 0.3rem 0.75rem; border-radius: var(--raio-pill); font-size: 0.8rem; font-weight: 600; }
    .signalr-status.online { color: var(--totem-online-texto); }
    .badge-tempo { background: var(--totem-pill-bg); color: var(--totem-tempo-texto); border: 1px solid var(--totem-pill-borda); padding: 0.35rem 0.75rem; border-radius: var(--raio-sm); font-size: 0.84rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .badge-tempo.alerta { background: #fef3c7; color: var(--cor-aviso-texto); border-color: #f59e0b; }
    .totem-card { background: var(--totem-card-bg); border: 1px solid var(--totem-card-borda); border-radius: var(--raio-lg); padding: 1.35rem; color: var(--totem-texto); box-shadow: var(--sombra-card); }
    .estado-central { text-align: center; padding: 2.5rem 1.5rem; }
    .acoes-expirado { display: flex; justify-content: center; gap: 0.75rem; flex-wrap: wrap; margin-top: 1rem; }
    .meta-espera { margin-top: 0.5rem; font-size: 0.9rem; color: var(--totem-texto-suave); }
    .card-expirado { border-color: var(--cor-erro-borda); background: var(--cor-erro-fundo); color: var(--cor-erro-texto); }
    .aviso-totem { border-color: var(--cor-info-borda); }
    .grade-totem { display: grid; grid-template-columns: 1.25fr 1fr; gap: 1.35rem; align-items: start; }
    .grade-totem.coluna-unica { grid-template-columns: 1fr; max-width: 720px; margin: 0 auto; }
    @media (max-width: 820px) { .grade-totem { grid-template-columns: 1fr; } }
    .box-camera { background: #090e1a; border-radius: var(--raio-lg); overflow: hidden; border: 1px solid var(--totem-card-borda); }
    .palco-camera { position: relative; aspect-ratio: 4 / 3; min-height: 300px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
    .guia-rosto { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; }
    .oval-rosto { width: 46%; max-width: 220px; aspect-ratio: 3 / 4; border: 2.5px dashed rgba(147, 197, 253, 0.78); border-radius: 50%; box-shadow: 0 0 0 9999px rgba(9, 14, 26, 0.24); transition: border-color 0.2s ease, box-shadow 0.2s ease; }
    .oval-rosto[data-estado="detectando"] { border-style: solid; border-color: #60a5fa; box-shadow: 0 0 0 9999px rgba(9, 14, 26, 0.28), 0 0 24px rgba(59, 130, 246, 0.55); }
    .oval-rosto[data-estado="sucesso"] { border-style: solid; border-color: #10b981; box-shadow: 0 0 0 9999px rgba(9, 14, 26, 0.3), 0 0 28px rgba(16, 185, 129, 0.65); }
    .oval-rosto[data-estado="aviso"] { border-style: solid; border-color: #f59e0b; box-shadow: 0 0 0 9999px rgba(9, 14, 26, 0.3), 0 0 24px rgba(245, 158, 11, 0.55); }
    .oval-rosto[data-estado="erro"] { border-style: solid; border-color: #ef4444; box-shadow: 0 0 0 9999px rgba(9, 14, 26, 0.32), 0 0 24px rgba(239, 68, 68, 0.6); }
    .overlay-resultado-camera { position: absolute; left: 0.85rem; right: 0.85rem; bottom: 0.85rem; padding: 0.9rem 1.05rem; border-radius: var(--raio-md); display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.22rem; color: #ffffff; backdrop-filter: blur(8px); box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45); }
    .overlay-resultado-camera.sucesso { background: rgba(6, 95, 70, 0.92); border: 1px solid rgba(52, 211, 153, 0.7); }
    .overlay-resultado-camera.aviso { background: rgba(146, 64, 14, 0.92); border: 1px solid rgba(251, 191, 36, 0.7); }
    .overlay-resultado-camera.erro { background: rgba(153, 27, 27, 0.92); border: 1px solid rgba(248, 113, 113, 0.7); }
    .overlay-icone { width: 34px; height: 34px; border-radius: 50%; background: rgba(255, 255, 255, 0.2); display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: 800; margin-bottom: 0.1rem; }
    .overlay-nome { font-size: 1.22rem; line-height: 1.2; color: #ffffff; }
    .overlay-subtitulo { font-size: 0.88rem; color: rgba(255, 255, 255, 0.92); }
    .trilha-cooldown { width: 100%; height: 4px; margin-top: 0.45rem; border-radius: var(--raio-pill); background: rgba(255, 255, 255, 0.25); overflow: hidden; }
    .barra-cooldown { width: 100%; height: 100%; background: #ffffff; transform-origin: left center; animation: totemCooldown 4s linear forwards; }
    @keyframes totemCooldown { from { transform: scaleX(1); } to { transform: scaleX(0); } }
    .marca-quiosque { cursor: default; user-select: none; }
    .barra-operador-totem { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; background: var(--totem-card-bg); border: 1px dashed var(--totem-pill-borda); border-radius: var(--raio-md); padding: 0.6rem 0.9rem; }
    .operador-titulo { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--totem-texto-suave); }
    .operador-acoes { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .select-camera-totem { background: var(--totem-input-bg); color: var(--totem-texto); border: 1px solid var(--totem-input-borda); border-radius: var(--raio-sm); padding: 0.35rem 0.6rem; font-size: 0.8rem; font-weight: 600; max-width: 220px; }
    .nota-atendente-qr { display: flex; align-items: center; gap: 0.85rem; }
    .qr-totem-box { background: #ffffff; padding: 0.35rem; border-radius: var(--raio-sm); border: 1px solid rgba(148, 163, 184, 0.45); flex-shrink: 0; }
    .qr-totem-svg { display: block; width: 78px; height: 78px; }
    .nota-atendente-texto { flex: 1; min-width: 0; }
    .dica-camera { position: absolute; left: 0.75rem; right: 0.75rem; bottom: 0.75rem; text-align: center; background: rgba(15, 23, 42, 0.8); color: #f8fafc; font-size: 0.9rem; font-weight: 600; padding: 0.45rem 0.75rem; border-radius: var(--raio-pill); }
    .placeholder-totem { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem; padding: 1.5rem; text-align: center; }
    .texto-placeholder { margin: 0; color: #cbd5e1; font-size: 0.98rem; max-width: 300px; }
    .controles-totem { display: flex; gap: 0.65rem; padding: 0.85rem; background: #111b2e; }
    .box-fallback { display: flex; flex-direction: column; gap: 1rem; }
    .estado-espera { background: var(--totem-subcard-bg); border: 1px solid var(--totem-card-borda); border-radius: var(--raio-md); padding: 1.15rem; }
    .estado-espera strong { display: block; font-size: 1.08rem; margin-bottom: 0.3rem; color: var(--totem-titulo); }
    .estado-espera p { margin: 0; font-size: 0.94rem; color: var(--totem-texto-suave); }
    .icone-feedback { flex-shrink: 0; margin-top: 0.1rem; }
    .conteudo-feedback { flex: 1; min-width: 0; }
    .conteudo-feedback strong { display: block; font-size: 1.12rem; line-height: 1.3; }
    .conteudo-feedback p { margin: 0.3rem 0 0; font-size: 0.95rem; }
    .nota-rearme { display: block; margin-top: 0.4rem; font-size: 0.8rem; opacity: 0.82; }
    .btn-limpar-feedback { background: rgba(15, 23, 42, 0.1); color: inherit; border: 1px solid currentColor; padding: 0.45rem 0.75rem; border-radius: var(--raio-sm); font-weight: 700; cursor: pointer; }
    .btn-fallback-toggle { min-height: 52px; width: 100%; background: var(--totem-subcard-bg); color: var(--totem-texto); border: 1px solid var(--totem-card-borda); border-radius: var(--raio-md); font-weight: 600; font-size: 0.95rem; cursor: pointer; padding: 0.75rem 1rem; }
    .fallback-form { background: var(--totem-subcard-bg); padding: 1.05rem; border-radius: var(--raio-md); border: 1px solid var(--totem-card-borda); }
    .fallback-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .fallback-form h4 { margin: 0; font-size: 1rem; color: var(--totem-titulo); }
    .meta-card { margin: 0.3rem 0 0; font-size: 0.88rem; color: var(--totem-texto-suave); }
    .linha-fallback { display: flex; gap: 0.6rem; margin-top: 0.75rem; flex-wrap: wrap; }
    .linha-fallback input { flex: 1; min-width: 180px; min-height: 52px; padding: 0.7rem 0.85rem; border: 1px solid var(--totem-input-borda); border-radius: var(--raio-md); font-size: 1rem; background: var(--totem-input-bg); color: var(--totem-texto); }
    .atalhos-atendente { font-size: 0.72rem; font-weight: 600; color: var(--totem-texto-suave); }
    .lista-sugestoes-fallback { list-style: none; margin: 0.6rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.35rem; }
    .btn-sugestao { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; padding: 0.5rem 0.75rem; border: 1px solid var(--totem-card-borda); border-radius: var(--raio-sm); background: var(--totem-card-bg); color: var(--totem-texto); cursor: pointer; text-align: left; }
    .btn-sugestao:hover:not(:disabled) { border-color: var(--cor-primaria); background: var(--totem-pill-bg); }
    .sugestao-info { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; }
    .sugestao-info strong { font-size: 0.88rem; color: var(--totem-titulo); }
    .sugestao-doc { font-size: 0.75rem; font-family: var(--fonte-mono); color: var(--totem-texto-suave); }
    .sugestao-acao { font-size: 0.78rem; font-weight: 700; color: #34d399; white-space: nowrap; }
    .topo-lista { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; }
    .topo-lista h3 { margin: 0; font-size: 1.12rem; color: var(--totem-titulo); }
    .vazio { color: var(--totem-texto-suave); margin: 0.5rem 0 0; }
  `]
})
export class TotemPortariaComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventosService = inject(EventosService);
  private readonly checkInService = inject(CheckInService);
  readonly signalRService = inject(PresencaSignalRService);

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('videoTotem');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasTotem');
  private readonly inputFallbackRef = viewChild<ElementRef<HTMLInputElement>>('inputFallbackManual');
  private mediaStream: MediaStream | null = null;
  private timerVerificacao: ReturnType<typeof setInterval> | null = null;
  private timerDeteccaoAuto: ReturnType<typeof setInterval> | null = null;
  private timerRearme: ReturnType<typeof setTimeout> | null = null;
  private timerCooldown: ReturnType<typeof setTimeout> | null = null;
  private timerPressaoOperador: ReturnType<typeof setTimeout> | null = null;
  private timerFecharOperador: ReturnType<typeof setTimeout> | null = null;
  private timerReconexaoCamera: ReturnType<typeof setTimeout> | null = null;
  private timerDestaquePresenca: ReturnType<typeof setTimeout> | null = null;
  private tentativasReconexaoCamera = 0;
  private wakeLockSentinel: ScreenWakeLockSentinel | null = null;
  private readonly feedbackSonoro = new FeedbackSonoroTotem();
  private canvasAnalise: HTMLCanvasElement | null = null;
  private detectorAproximacao = new DetectorAproximacaoRosto();
  private detectorFacialNativo: NativeFaceDetector | null = null;
  private ciclosFaceNativa = 0;
  private aguardandoSaidaFaceNativa = false;
  private analisandoFrame = false;
  private inicioPermitidoMs: number | null = null;
  private limiteEncerramentoMs: number | null = null;
  private encerrandoAutomaticamente = false;
  private eventoIdAtual: string | null = null;

  protected readonly EnumStatusEvento = EnumStatusEvento;
  readonly carregando = signal(true);
  readonly evento = signal<EventoAulaResponse | null>(null);
  readonly inscritos = signal<InscritoPresencaDto[]>([]);
  readonly cameraTotemAtiva = signal(false);
  readonly aproximacaoDetectada = signal(false);
  readonly dicaQualidadeCamera = signal<string | null>(null);
  readonly validandoRosto = signal(false);
  readonly processandoManual = signal(false);
  readonly emCooldown = signal(false);
  readonly ultimoResultadoCheckIn = signal<CheckInResponse | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly aguardandoAbertura = signal(false);
  readonly tempoParaAberturaTexto = signal<string>('');
  readonly horarioAberturaCheckIn = signal<Date | null>(null);
  readonly horarioFechamentoCheckIn = signal<Date | null>(null);
  readonly prazoExpirado = signal(false);
  readonly tempoRestanteTexto = signal<string>('');
  readonly ultimosMinutos = signal(false);
  readonly imagemBannerUrl = signal<string | null>(null);
  readonly modoAjusteImagem = signal<'cover' | 'contain'>('cover');
  readonly corFundoTotem = signal<string>('#0f172a');
  readonly modoOperacao = signal<'atendente' | 'autoatendimento'>('atendente');
  readonly emTelaCheia = signal(false);
  readonly somAtivo = signal(true);
  readonly cooldownAutoatendimentoSeg = signal<number>(4);
  readonly painelOperadorAberto = signal(false);
  readonly bannerOcultoAtendente = signal(false);
  readonly autoCapturaAtendente = signal(false);
  readonly mostrarModalQr = signal(false);
  readonly textoFallback = signal('');
  readonly validandoDocumentoLista = signal<string | null>(null);
  readonly usuarioRecemConfirmadoId = signal<string | null>(null);
  readonly redeOffline = signal(typeof navigator !== 'undefined' ? navigator.onLine === false : false);
  readonly camerasDisponiveis = signal<CameraDispositivo[]>([]);
  readonly cameraSelecionadaId = signal<string>('');
  readonly suportaTelaCheia = typeof document !== 'undefined' && !!document.documentElement?.requestFullscreen;

  readonly ehFundoEscuro = computed(() => this.calcularLuminanciaHex(this.corFundoTotem()) < 0.38);
  readonly ehAutoatendimento = computed(() => this.modoOperacao() === 'autoatendimento');
  readonly capturaAutomaticaAtiva = computed(() => this.ehAutoatendimento() || this.autoCapturaAtendente());
  readonly sugestoesFallback = computed(() => {
    if (this.ehAutoatendimento()) return [];
    const termo = this.textoFallback().trim().toLowerCase();
    if (termo.length < 2) return [];

    return this.inscritos()
      .filter((i) => !i.presente)
      .filter(
        (i) =>
          i.nomeCompleto.toLowerCase().includes(termo) ||
          i.documento.toLowerCase().includes(termo)
      )
      .slice(0, 5);
  });
  readonly estadoMoldura = computed<'livre' | 'detectando' | 'sucesso' | 'aviso' | 'erro'>(() => {
    const res = this.ultimoResultadoCheckIn();
    if (res) return res.jaEstavaRegistrado ? 'aviso' : 'sucesso';
    if (this.mensagemErro()) return 'erro';
    if (this.aproximacaoDetectada() || this.validandoRosto()) return 'detectando';
    return 'livre';
  });
  readonly qrParticipante = computed(() => {
    const origem = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4200';
    try {
      return gerarQrCodeSvg(`${origem}/participante`, 2);
    } catch {
      return null;
    }
  });
  readonly ultimasPresencasConfirmadas = computed(() =>
    this.inscritos()
      .filter((i) => i.presente)
      .sort((a, b) => {
        const tA = a.dataHoraCheckIn ? new Date(a.dataHoraCheckIn).getTime() : 0;
        const tB = b.dataHoraCheckIn ? new Date(b.dataHoraCheckIn).getTime() : 0;
        return tB - tA;
      })
      .slice(0, 10)
  );

  get documentoFallback(): string {
    return this.textoFallback();
  }
  set documentoFallback(valor: string) {
    this.textoFallback.set(valor);
  }

  private readonly aoMudarTelaCheia = () => {
    this.emTelaCheia.set(!!document.fullscreenElement);
  };

  private readonly aoFicarOnline = () => {
    this.redeOffline.set(false);
    if (this.eventoIdAtual) {
      this.carregarPresencas(this.eventoIdAtual);
    }
  };

  private readonly aoFicarOffline = () => {
    this.redeOffline.set(true);
    this.aproximacaoDetectada.set(false);
  };

  private readonly aoMudarVisibilidade = () => {
    if (document.visibilityState === 'visible' && !this.prazoExpirado()) {
      void this.adquirirWakeLock();
    }
  };

  @HostListener('window:keydown', ['$event'])
  aoPressionarAtalho(event: KeyboardEvent): void {
    if (this.ehAutoatendimento() && event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.painelOperadorAberto()) {
        this.fecharPainelOperador();
      } else {
        this.abrirPainelOperador();
      }
      return;
    }

    if (this.ehAutoatendimento() || this.mostrarModalQr()) return;

    const alvo = event.target as HTMLElement | null;
    const emCampoTexto =
      alvo?.tagName === 'INPUT' ||
      alvo?.tagName === 'TEXTAREA' ||
      alvo?.tagName === 'SELECT' ||
      alvo?.isContentEditable;

    if (event.key === 'Escape') {
      if (this.ultimoResultadoCheckIn() || this.mensagemErro() || this.emCooldown()) {
        event.preventDefault();
        this.limparFeedback();
      }
      return;
    }

    if (event.key === 'F2' || (event.key === '/' && !emCampoTexto)) {
      event.preventDefault();
      this.inputFallbackRef()?.nativeElement.focus();
      return;
    }

    if (event.code === 'Space' && !emCampoTexto && this.cameraTotemAtiva() && !this.aguardandoAbertura() && !this.prazoExpirado()) {
      event.preventDefault();
      this.capturarEValidarRosto();
    }
  }

  private readonly aoAtualizarStorage = (ev: StorageEvent) => {
    if (!this.eventoIdAtual) return;
    if (ev.key === this.chaveImagemStorage(this.eventoIdAtual)) {
      this.imagemBannerUrl.set(ev.newValue);
    } else if (ev.key === this.chaveAjusteStorage(this.eventoIdAtual)) {
      this.modoAjusteImagem.set(ev.newValue === 'contain' ? 'contain' : 'cover');
    } else if (ev.key === this.chaveCorStorage(this.eventoIdAtual)) {
      this.corFundoTotem.set(ev.newValue || '#0f172a');
    } else if (ev.key === this.chaveModoStorage(this.eventoIdAtual)) {
      const novoModo = ev.newValue === 'autoatendimento' ? 'autoatendimento' : 'atendente';
      this.modoOperacao.set(novoModo);
      if (this.capturaAutomaticaAtiva() && this.cameraTotemAtiva()) {
        this.iniciarDeteccaoAutomatica();
      } else {
        this.pararDeteccaoAutomatica();
      }
    } else if (ev.key === 'olhar_presente_totem_som') {
      this.somAtivo.set(ev.newValue !== '0');
    } else if (ev.key === this.chaveCooldownStorage(this.eventoIdAtual)) {
      const seg = Number(ev.newValue);
      this.cooldownAutoatendimentoSeg.set(seg === 3 || seg === 6 ? seg : 4);
    } else if (ev.key === this.chaveEventoAtualizadoStorage(this.eventoIdAtual)) {
      this.recarregarDadosEvento(this.eventoIdAtual);
    }
  };

  constructor() {
    effect(() => {
      const notificacao = this.signalRService.ultimoCheckInRecebido();
      const atual = this.evento();
      if (notificacao && atual && notificacao.eventoAulaId === atual.id) {
        this.marcarUsuarioRecemConfirmado(notificacao.usuarioId);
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
    this.carregarConfiguracoesStorage(eventoId);
    window.addEventListener('storage', this.aoAtualizarStorage);
    window.addEventListener('online', this.aoFicarOnline);
    window.addEventListener('offline', this.aoFicarOffline);
    document.addEventListener('fullscreenchange', this.aoMudarTelaCheia);
    document.addEventListener('visibilitychange', this.aoMudarVisibilidade);
    void this.adquirirWakeLock();

    this.eventosService.listarTodosAdmin().subscribe({
      next: async (lista) => {
        const encontrado = lista.find((e) => e.id === eventoId) ?? null;
        this.evento.set(encontrado);
        this.carregando.set(false);

        if (!encontrado) {
          this.mensagemErro.set('Evento não encontrado.');
          return;
        }

        this.aplicarVisualDoEvento(encontrado);
        this.atualizarLimitesJanela(encontrado);

        if (this.verificarSeExpirou()) {
          await this.encerrarPorExpiracao();
          return;
        }

        this.iniciarMonitoramentoPrazo();
        this.carregarPresencas(encontrado.id);
        await this.signalRService.conectarEEntrarNoEvento(encontrado.id);

        if (
          this.ehAutoatendimento() &&
          encontrado.status === EnumStatusEvento.EmAndamento &&
          !this.aguardandoAbertura() &&
          !this.prazoExpirado()
        ) {
          setTimeout(() => void this.ligarCameraTotem(true), 0);
        }
      },
      error: () => {
        this.carregando.set(false);
        this.mensagemErro.set('Não foi possível carregar os dados do evento. Verifique a conexão com a rede.');
      }
    });
  }

  async ngOnDestroy(): Promise<void> {
    window.removeEventListener('storage', this.aoAtualizarStorage);
    window.removeEventListener('online', this.aoFicarOnline);
    window.removeEventListener('offline', this.aoFicarOffline);
    document.removeEventListener('fullscreenchange', this.aoMudarTelaCheia);
    document.removeEventListener('visibilitychange', this.aoMudarVisibilidade);
    this.cancelarPressaoOperador();
    this.fecharPainelOperador();
    this.cancelarReconexaoCamera();
    if (this.timerDestaquePresenca !== null) {
      clearTimeout(this.timerDestaquePresenca);
      this.timerDestaquePresenca = null;
    }
    this.pararMonitoramentoPrazo();
    this.cancelarTimersFeedback();
    this.desligarCameraTotem();
    await this.liberarWakeLock();
    this.feedbackSonoro.destruir();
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

  async ligarCameraTotem(silencioso = false): Promise<void> {
    this.cancelarReconexaoCamera();
    if (!silencioso) {
      this.limparFeedback();
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      if (!silencioso) {
        this.mensagemErro.set(
          this.ehAutoatendimento()
            ? 'Este dispositivo não oferece suporte à câmera. Por favor, procure o atendente na recepção.'
            : 'Este navegador não oferece suporte à câmera. Utilize o check-in manual.'
        );
      }
      return;
    }

    const deviceIdPreferido = this.cameraSelecionadaId();
    const restricoesVideo: MediaTrackConstraints = deviceIdPreferido
      ? { deviceId: { exact: deviceIdPreferido }, width: { ideal: 640 }, height: { ideal: 480 } }
      : { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' };

    try {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          video: restricoesVideo,
          audio: false
        });
      } catch (erroDevice) {
        if (!deviceIdPreferido) throw erroDevice;
        this.cameraSelecionadaId.set('');
        localStorage.removeItem('olhar_presente_totem_camera_id');
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: false
        });
      }

      this.tentativasReconexaoCamera = 0;
      this.dicaQualidadeCamera.set(null);

      const video = this.videoRef()?.nativeElement;
      if (video) {
        video.srcObject = this.mediaStream;
        this.cameraTotemAtiva.set(true);
        this.observarQuedaCamera(this.mediaStream);
        void this.atualizarListaCameras();
        if (this.capturaAutomaticaAtiva()) {
          this.iniciarDeteccaoAutomatica();
        }
      }
    } catch (erro: unknown) {
      if (silencioso) return;
      const nomeErro = erro instanceof DOMException ? erro.name : '';
      if (nomeErro === 'NotAllowedError' || nomeErro === 'PermissionDeniedError') {
        this.mensagemErro.set(
          this.ehAutoatendimento()
            ? 'Permissão da câmera negada. Libere o acesso à webcam ou procure o atendente na recepção.'
            : 'Permissão da câmera negada. Libere o acesso à webcam no navegador ou use o check-in manual.'
        );
      } else if (nomeErro === 'NotFoundError' || nomeErro === 'DevicesNotFoundError') {
        this.mensagemErro.set(
          this.ehAutoatendimento()
            ? 'Nenhuma câmera encontrada neste totem. Por favor, procure o atendente na recepção.'
            : 'Nenhuma câmera encontrada neste dispositivo. Utilize o check-in manual.'
        );
      } else if (nomeErro === 'NotReadableError' || nomeErro === 'TrackStartError') {
        this.mensagemErro.set('A câmera está ocupada por outro aplicativo ou janela. Feche-o e tente novamente.');
      } else {
        this.mensagemErro.set(
          this.ehAutoatendimento()
            ? 'Não foi possível ativar a câmera do totem. Procure o atendente na recepção.'
            : 'Não foi possível ativar a câmera do totem. Utilize o check-in manual.'
        );
      }
    }
  }

  desligarCameraTotem(): void {
    this.cancelarReconexaoCamera();
    this.pararDeteccaoAutomatica();
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.cameraTotemAtiva.set(false);
    this.dicaQualidadeCamera.set(null);
  }

  async selecionarCamera(deviceId: string): Promise<void> {
    this.cameraSelecionadaId.set(deviceId);
    if (deviceId) {
      localStorage.setItem('olhar_presente_totem_camera_id', deviceId);
    } else {
      localStorage.removeItem('olhar_presente_totem_camera_id');
    }
    if (this.cameraTotemAtiva()) {
      this.desligarCameraTotem();
      await this.ligarCameraTotem();
    }
  }

  alternarSom(): void {
    const proximo = !this.somAtivo();
    this.somAtivo.set(proximo);
    localStorage.setItem('olhar_presente_totem_som', proximo ? '1' : '0');
    if (proximo) {
      this.feedbackSonoro.tocarSucesso();
    }
  }

  alternarBannerAtendente(): void {
    const proximo = !this.bannerOcultoAtendente();
    this.bannerOcultoAtendente.set(proximo);
    localStorage.setItem('olhar_presente_totem_ocultar_banner', proximo ? '1' : '0');
  }

  alternarAutoCapturaAtendente(): void {
    const proximo = !this.autoCapturaAtendente();
    this.autoCapturaAtendente.set(proximo);
    if (proximo && this.cameraTotemAtiva()) {
      this.iniciarDeteccaoAutomatica();
    } else if (!this.ehAutoatendimento()) {
      this.pararDeteccaoAutomatica();
    }
  }

  mascararDocumento(documento: string): string {
    const digitos = documento.replace(/\D/g, '');
    if (digitos.length === 11) {
      return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
    }
    if (documento.length <= 4) return '****';
    return `${'*'.repeat(Math.max(2, documento.length - 4))}${documento.slice(-4)}`;
  }

  iniciarPressaoOperador(): void {
    if (!this.ehAutoatendimento()) return;
    this.cancelarPressaoOperador();
    this.timerPressaoOperador = setTimeout(() => {
      this.timerPressaoOperador = null;
      if (this.painelOperadorAberto()) {
        this.fecharPainelOperador();
      } else {
        this.abrirPainelOperador();
      }
    }, 2500);
  }

  cancelarPressaoOperador(): void {
    if (this.timerPressaoOperador !== null) {
      clearTimeout(this.timerPressaoOperador);
      this.timerPressaoOperador = null;
    }
  }

  abrirPainelOperador(): void {
    this.painelOperadorAberto.set(true);
    if (this.timerFecharOperador !== null) {
      clearTimeout(this.timerFecharOperador);
    }
    this.timerFecharOperador = setTimeout(() => {
      this.painelOperadorAberto.set(false);
      this.timerFecharOperador = null;
    }, 20_000);
  }

  fecharPainelOperador(): void {
    this.painelOperadorAberto.set(false);
    if (this.timerFecharOperador !== null) {
      clearTimeout(this.timerFecharOperador);
      this.timerFecharOperador = null;
    }
  }

  capturarEValidarRosto(): void {
    if (this.validandoRosto() || this.emCooldown() || this.redeOffline()) return;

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
        this.cancelarTimersFeedback();
        this.validandoRosto.set(true);
        this.mensagemErro.set(null);
        this.dicaQualidadeCamera.set(null);

        this.checkInService.checkInFacial(ev.id, blob).subscribe({
          next: (res) => {
            this.validandoRosto.set(false);
            this.ultimoResultadoCheckIn.set(res);
            this.marcarUsuarioRecemConfirmado(res.usuarioId);
            this.reproduzirSomResultado(res.jaEstavaRegistrado ? 'aviso' : 'sucesso');
            this.carregarPresencas(ev.id);
            this.agendarCooldownERearme();
          },
          error: (err) => {
            this.validandoRosto.set(false);
            this.ultimoResultadoCheckIn.set(null);
            this.reproduzirSomResultado('erro');
            this.mensagemErro.set(this.traduzirErroCheckIn(err, 'Rosto não reconhecido. Tente novamente ou use o check-in manual.'));
            this.agendarCooldownERearme();
          }
        });
      },
      'image/jpeg',
      0.92
    );
  }

  executarFallbackManual(): void {
    const ev = this.evento();
    const entrada = this.textoFallback().trim();
    if (!ev || !entrada || this.processandoManual()) return;

    const sugestoes = this.sugestoesFallback();
    const documentoParaEnvio =
      sugestoes.length === 1 && !sugestoes[0].documento.toLowerCase().includes(entrada.toLowerCase())
        ? sugestoes[0].documento
        : entrada;

    this.enviarCheckInManual(ev.id, documentoParaEnvio);
  }

  confirmarSugestaoFallback(item: InscritoPresencaDto): void {
    const ev = this.evento();
    if (!ev || item.presente || this.processandoManual()) return;
    this.enviarCheckInManual(ev.id, item.documento);
  }

  validarNaListaAtendente(item: InscritoPresencaDto): void {
    const ev = this.evento();
    if (!ev || item.presente || this.processandoManual() || this.validandoDocumentoLista()) return;
    this.validandoDocumentoLista.set(item.documento);
    this.enviarCheckInManual(ev.id, item.documento, true);
  }

  private enviarCheckInManual(eventoId: string, documento: string, viaLista = false): void {
    this.cancelarTimersFeedback();
    this.processandoManual.set(true);
    this.mensagemErro.set(null);

    this.checkInService
      .checkInManual(eventoId, { documentoParticipante: documento })
      .subscribe({
        next: (res) => {
          this.processandoManual.set(false);
          if (viaLista) this.validandoDocumentoLista.set(null);
          this.ultimoResultadoCheckIn.set(res);
          this.marcarUsuarioRecemConfirmado(res.usuarioId);
          this.reproduzirSomResultado(res.jaEstavaRegistrado ? 'aviso' : 'sucesso');
          this.textoFallback.set('');
          this.carregarPresencas(eventoId);
          this.agendarCooldownERearme();
        },
        error: (err) => {
          this.processandoManual.set(false);
          if (viaLista) this.validandoDocumentoLista.set(null);
          this.ultimoResultadoCheckIn.set(null);
          this.reproduzirSomResultado('erro');
          this.mensagemErro.set(this.traduzirErroCheckIn(err, 'Falha no check-in manual.'));
          this.agendarCooldownERearme();
        }
      });
  }

  private marcarUsuarioRecemConfirmado(usuarioId: string): void {
    this.usuarioRecemConfirmadoId.set(usuarioId);
    if (this.timerDestaquePresenca !== null) {
      clearTimeout(this.timerDestaquePresenca);
    }
    this.timerDestaquePresenca = setTimeout(() => {
      this.usuarioRecemConfirmadoId.set(null);
      this.timerDestaquePresenca = null;
    }, 10_000);
  }

  limparFeedback(): void {
    this.cancelarTimersFeedback();
    this.ultimoResultadoCheckIn.set(null);
    this.mensagemErro.set(null);
    this.emCooldown.set(false);
  }

  async alternarTelaCheia(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Navegador bloqueou transição de tela cheia
    }
  }

  fecharJanela(): void {
    window.close();
  }

  voltarAoPainelAdmin(): void {
    void this.router.navigate(['/admin']);
  }

  private agendarCooldownERearme(): void {
    this.cancelarTimersFeedback();
    this.emCooldown.set(true);
    this.aproximacaoDetectada.set(false);

    // No autoatendimento respeita o intervalo configurado (3s/4s/6s) para leitura e troca na fila
    const cooldownMs = this.ehAutoatendimento() ? this.cooldownAutoatendimentoSeg() * 1000 : 2000;
    this.timerCooldown = setTimeout(() => {
      this.emCooldown.set(false);
      this.timerCooldown = null;
    }, cooldownMs);

    // Rearme automático limpa o feedback anterior e retorna à tela de espera
    const rearmeMs = Math.max(6000, cooldownMs + 2000);
    this.timerRearme = setTimeout(() => {
      this.ultimoResultadoCheckIn.set(null);
      this.mensagemErro.set(null);
      this.timerRearme = null;
    }, rearmeMs);
  }

  private iniciarDeteccaoAutomatica(): void {
    this.pararDeteccaoAutomatica();
    this.detectorAproximacao.resetar();
    this.ciclosFaceNativa = 0;
    this.aguardandoSaidaFaceNativa = false;

    const ctorFace = (window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector }).FaceDetector;
    if (typeof ctorFace === 'function') {
      try {
        this.detectorFacialNativo = new ctorFace({ fastMode: true, maxDetectedFaces: 2 });
      } catch {
        this.detectorFacialNativo = null;
      }
    }

    this.timerDeteccaoAuto = setInterval(() => {
      void this.executarCicloDeteccaoAutomatica();
    }, 350);
  }

  private pararDeteccaoAutomatica(): void {
    if (this.timerDeteccaoAuto !== null) {
      clearInterval(this.timerDeteccaoAuto);
      this.timerDeteccaoAuto = null;
    }
    this.aproximacaoDetectada.set(false);
    this.dicaQualidadeCamera.set(null);
    this.detectorAproximacao.resetar();
    this.ciclosFaceNativa = 0;
    this.aguardandoSaidaFaceNativa = false;
  }

  async executarCicloDeteccaoAutomatica(): Promise<void> {
    if (
      this.analisandoFrame ||
      !this.capturaAutomaticaAtiva() ||
      !this.cameraTotemAtiva() ||
      this.redeOffline() ||
      this.validandoRosto() ||
      this.emCooldown() ||
      this.aguardandoAbertura() ||
      this.prazoExpirado()
    ) {
      return;
    }

    const video = this.videoRef()?.nativeElement;
    if (!video || video.readyState < 2) return;

    this.analisandoFrame = true;
    try {
      if (this.detectorFacialNativo) {
        try {
          const rostos = await this.detectorFacialNativo.detect(video);
          const larguraVideo = video.videoWidth || 640;

          if (rostos.length > 1) {
            this.ciclosFaceNativa = 0;
            this.aproximacaoDetectada.set(false);
            this.dicaQualidadeCamera.set('Um participante por vez na moldura');
            return;
          }

          const rostoProximo = rostos.some(
            (r) => (r.boundingBox?.width ?? 0) >= larguraVideo * 0.14
          );

          if (!rostoProximo) {
            this.ciclosFaceNativa = 0;
            this.aguardandoSaidaFaceNativa = false;
            this.aproximacaoDetectada.set(false);
            this.dicaQualidadeCamera.set(
              rostos.length === 1 ? 'Aproxime-se um pouco mais da câmera' : null
            );
            return;
          }

          this.dicaQualidadeCamera.set(null);

          if (this.aguardandoSaidaFaceNativa) {
            this.aproximacaoDetectada.set(false);
            return;
          }

          this.ciclosFaceNativa++;
          if (this.ciclosFaceNativa >= 2) {
            this.ciclosFaceNativa = 0;
            this.aguardandoSaidaFaceNativa = true;
            this.aproximacaoDetectada.set(false);
            this.capturarEValidarRosto();
          } else {
            this.aproximacaoDetectada.set(true);
          }
          return;
        } catch {
          // Fallback para o detector leve por luminância na região oval
          this.detectorFacialNativo = null;
        }
      }

      if (!this.canvasAnalise) {
        this.canvasAnalise = document.createElement('canvas');
        this.canvasAnalise.width = 96;
        this.canvasAnalise.height = 72;
      }

      const ctx = this.canvasAnalise.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, this.canvasAnalise.width, this.canvasAnalise.height);
      const imageData = ctx.getImageData(0, 0, this.canvasAnalise.width, this.canvasAnalise.height);
      const amostra = extrairLuminanciasRoiCentral(imageData);
      const larguraRoi = Math.ceil(imageData.width * 0.75) - Math.floor(imageData.width * 0.25);
      const alturaRoi = Math.ceil(imageData.height * 0.85) - Math.floor(imageData.height * 0.15);
      const estado = this.detectorAproximacao.avaliarAmostra(amostra);

      if (estado === 'capturar') {
        const qualidade = avaliarQualidadeRoiCentral(amostra, larguraRoi, alturaRoi);
        if (!qualidade.ok) {
          this.dicaQualidadeCamera.set(qualidade.mensagem ?? null);
          this.aproximacaoDetectada.set(true);
          this.detectorAproximacao.resetar();
          return;
        }
        this.dicaQualidadeCamera.set(null);
        this.aproximacaoDetectada.set(false);
        this.capturarEValidarRosto();
      } else {
        if (estado === 'vazio') {
          this.dicaQualidadeCamera.set(null);
        }
        this.aproximacaoDetectada.set(estado === 'aproximando');
      }
    } finally {
      this.analisandoFrame = false;
    }
  }

  private reproduzirSomResultado(tipo: 'sucesso' | 'aviso' | 'erro'): void {
    if (!this.somAtivo()) return;
    if (tipo === 'sucesso') this.feedbackSonoro.tocarSucesso();
    else if (tipo === 'aviso') this.feedbackSonoro.tocarAviso();
    else this.feedbackSonoro.tocarErro();
  }

  private async atualizarListaCameras(): Promise<void> {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const dispositivos = await navigator.mediaDevices.enumerateDevices();
      const cameras = dispositivos
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Câmera ${idx + 1}`
        }));
      this.camerasDisponiveis.set(cameras);

      const ativoTrack = this.mediaStream?.getVideoTracks?.()[0];
      const ativoDeviceId = ativoTrack?.getSettings?.().deviceId;
      if (ativoDeviceId && cameras.some((c) => c.deviceId === ativoDeviceId)) {
        this.cameraSelecionadaId.set(ativoDeviceId);
      } else if (!this.cameraSelecionadaId() && cameras.length > 0) {
        this.cameraSelecionadaId.set(cameras[0].deviceId);
      }
    } catch {
      // Ignora erro de enumeração de dispositivos
    }
  }

  private observarQuedaCamera(stream: MediaStream): void {
    const track = stream.getVideoTracks?.()[0];
    if (!track || typeof track.addEventListener !== 'function') return;

    track.addEventListener('ended', () => {
      if (!this.cameraTotemAtiva() || this.prazoExpirado()) return;
      this.cameraTotemAtiva.set(false);
      this.pararDeteccaoAutomatica();

      if (this.tentativasReconexaoCamera >= 5) {
        this.mensagemErro.set(
          this.ehAutoatendimento()
            ? 'A câmera desconectou inesperadamente. Procure o atendente na recepção.'
            : 'A câmera desconectou inesperadamente. Reconecte a webcam e clique em Ligar Câmera.'
        );
        return;
      }

      this.tentativasReconexaoCamera++;
      this.dicaQualidadeCamera.set('Câmera desconectada — tentando reconectar...');
      this.timerReconexaoCamera = setTimeout(() => {
        this.timerReconexaoCamera = null;
        void this.ligarCameraTotem(true);
      }, 2500);
    });
  }

  private cancelarReconexaoCamera(): void {
    if (this.timerReconexaoCamera !== null) {
      clearTimeout(this.timerReconexaoCamera);
      this.timerReconexaoCamera = null;
    }
  }

  private async adquirirWakeLock(): Promise<void> {
    if (typeof navigator === 'undefined') return;
    const wl = (navigator as unknown as { wakeLock?: { request(tipo: 'screen'): Promise<ScreenWakeLockSentinel> } }).wakeLock;
    if (!wl || (this.wakeLockSentinel && !this.wakeLockSentinel.released)) return;
    try {
      this.wakeLockSentinel = await wl.request('screen');
    } catch {
      // Navegador ou política do SO não concedeu wake lock
    }
  }

  private async liberarWakeLock(): Promise<void> {
    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) {
      try {
        await this.wakeLockSentinel.release();
      } catch {
        // Ignora erro ao liberar wake lock
      }
    }
    this.wakeLockSentinel = null;
  }

  private cancelarTimersFeedback(): void {
    if (this.timerCooldown !== null) {
      clearTimeout(this.timerCooldown);
      this.timerCooldown = null;
    }
    if (this.timerRearme !== null) {
      clearTimeout(this.timerRearme);
      this.timerRearme = null;
    }
  }

  private traduzirErroCheckIn(err: { status?: number; error?: { erro?: string } }, padrao: string): string {
    if (err.status === 0) {
      return 'Sem conexão com o servidor. Verifique a rede e tente novamente.';
    }
    if (err.status === 503 || err.status === 504) {
      return this.ehAutoatendimento()
        ? 'Serviço de reconhecimento temporariamente ocupado. Aguarde um instante ou procure o atendente na recepção.'
        : 'Serviço de reconhecimento temporariamente ocupado. Tente novamente ou utilize o check-in manual.';
    }

    const mensagemServidor = err.error?.erro ?? '';
    if (this.ehAutoatendimento()) {
      const ehErroHorario = /janela|prazo|andamento/i.test(mensagemServidor);
      if (ehErroHorario) {
        return mensagemServidor;
      }
      return 'Biometria facial não identificada para este evento. Por favor, procure o atendente na recepção para realizar a validação da sua presença.';
    }

    return mensagemServidor || padrao;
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

  private chaveModoStorage(eventoId: string): string {
    return `olhar_presente_totem_modo_${eventoId}`;
  }

  private chaveCooldownStorage(eventoId: string): string {
    return `olhar_presente_totem_cooldown_${eventoId}`;
  }

  private chaveEventoAtualizadoStorage(eventoId: string): string {
    return `olhar_presente_totem_atualizado_${eventoId}`;
  }

  private recarregarDadosEvento(eventoId: string): void {
    this.eventosService.listarTodosAdmin().subscribe({
      next: async (lista) => {
        const encontrado = lista.find((e) => e.id === eventoId) ?? null;
        if (!encontrado) return;
        this.evento.set(encontrado);
        this.aplicarVisualDoEvento(encontrado);
        this.atualizarLimitesJanela(encontrado);
        if (this.verificarSeExpirou()) {
          await this.encerrarPorExpiracao();
        } else {
          this.atualizarContador();
        }
      }
    });
  }

  private atualizarLimitesJanela(ev: EventoAulaResponse): void {
    const inicioMs = new Date(ev.dataHoraInicio).getTime();
    const fimMs = new Date(ev.dataHoraFim).getTime();

    if (!Number.isNaN(inicioMs)) {
      this.inicioPermitidoMs = inicioMs - (ev.toleranciaMinutosAntes ?? 0) * 60_000;
      this.horarioAberturaCheckIn.set(new Date(this.inicioPermitidoMs));
    } else {
      this.inicioPermitidoMs = null;
      this.horarioAberturaCheckIn.set(null);
    }

    const limitePadraoMs = !Number.isNaN(fimMs)
      ? fimMs + (ev.toleranciaMinutosDepois ?? 0) * 60_000
      : null;
    const limiteReaberturaMs = ev.dataHoraLimiteReabertura
      ? new Date(ev.dataHoraLimiteReabertura).getTime()
      : NaN;
    const limiteEfetivoMs =
      !Number.isNaN(limiteReaberturaMs) && (limitePadraoMs === null || limiteReaberturaMs > limitePadraoMs)
        ? limiteReaberturaMs
        : limitePadraoMs;

    if (limiteEfetivoMs !== null) {
      this.limiteEncerramentoMs = limiteEfetivoMs;
      this.horarioFechamentoCheckIn.set(new Date(limiteEfetivoMs));
    } else {
      this.limiteEncerramentoMs = null;
      this.horarioFechamentoCheckIn.set(null);
    }
  }

  private aplicarVisualDoEvento(ev: EventoAulaResponse): void {
    if (ev.totemImagemBase64 !== undefined) {
      this.imagemBannerUrl.set(ev.totemImagemBase64 ?? null);
    }
    if (ev.totemAjusteImagem !== undefined) {
      this.modoAjusteImagem.set(ev.totemAjusteImagem === 'contain' ? 'contain' : 'cover');
    }
    if (ev.totemCorFundo !== undefined) {
      this.corFundoTotem.set(ev.totemCorFundo || '#0f172a');
    }
    if (ev.totemModoOperacao !== undefined) {
      this.modoOperacao.set(ev.totemModoOperacao === 'autoatendimento' ? 'autoatendimento' : 'atendente');
    }
    if (ev.totemCooldownSegundos !== undefined) {
      this.cooldownAutoatendimentoSeg.set(
        ev.totemCooldownSegundos === 3 || ev.totemCooldownSegundos === 6 ? ev.totemCooldownSegundos : 4
      );
    }
  }

  private carregarConfiguracoesStorage(eventoId: string): void {
    this.imagemBannerUrl.set(localStorage.getItem(this.chaveImagemStorage(eventoId)));
    const ajuste = localStorage.getItem(this.chaveAjusteStorage(eventoId));
    this.modoAjusteImagem.set(ajuste === 'contain' ? 'contain' : 'cover');
    const corSalva = localStorage.getItem(this.chaveCorStorage(eventoId));
    this.corFundoTotem.set(corSalva || '#0f172a');
    const modoSalvo = localStorage.getItem(this.chaveModoStorage(eventoId));
    this.modoOperacao.set(modoSalvo === 'autoatendimento' ? 'autoatendimento' : 'atendente');
    const somSalvo = localStorage.getItem('olhar_presente_totem_som');
    this.somAtivo.set(somSalvo !== '0');
    const cooldownSalvo = Number(localStorage.getItem(this.chaveCooldownStorage(eventoId)));
    this.cooldownAutoatendimentoSeg.set(cooldownSalvo === 3 || cooldownSalvo === 6 ? cooldownSalvo : 4);
    this.bannerOcultoAtendente.set(localStorage.getItem('olhar_presente_totem_ocultar_banner') === '1');
    this.cameraSelecionadaId.set(localStorage.getItem('olhar_presente_totem_camera_id') ?? '');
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

    if (!/^[0-9a-fA-F]{6}$/.test(expandido)) return 0;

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
    const agoraMs = Date.now();

    if (this.inicioPermitidoMs !== null && agoraMs < this.inicioPermitidoMs) {
      this.aguardandoAbertura.set(true);
      this.tempoParaAberturaTexto.set(this.formatarDuracaoMs(this.inicioPermitidoMs - agoraMs));
      this.tempoRestanteTexto.set('');
      this.ultimosMinutos.set(false);
      return;
    }

    const estavaAguardando = this.aguardandoAbertura();
    this.aguardandoAbertura.set(false);
    this.tempoParaAberturaTexto.set('');

    if (
      estavaAguardando &&
      this.ehAutoatendimento() &&
      !this.cameraTotemAtiva() &&
      this.evento()?.status === EnumStatusEvento.EmAndamento &&
      !this.prazoExpirado()
    ) {
      setTimeout(() => void this.ligarCameraTotem(true), 0);
    }

    if (this.limiteEncerramentoMs === null) return;
    const restanteMs = Math.max(0, this.limiteEncerramentoMs - agoraMs);
    this.tempoRestanteTexto.set(this.formatarDuracaoMs(restanteMs));
    this.ultimosMinutos.set(restanteMs <= 5 * 60_000);
  }

  private formatarDuracaoMs(duracaoMs: number): string {
    const totalSegundos = Math.max(0, Math.floor(duracaoMs / 1000));
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`;
  }

  private async encerrarPorExpiracao(): Promise<void> {
    if (this.encerrandoAutomaticamente) return;
    this.encerrandoAutomaticamente = true;

    this.pararMonitoramentoPrazo();
    this.cancelarTimersFeedback();
    this.desligarCameraTotem();
    await this.liberarWakeLock();
    this.aguardandoAbertura.set(false);
    this.prazoExpirado.set(true);
    this.tempoRestanteTexto.set('00:00:00');

    const atual = this.evento();
    if (atual) {
      if (atual.status === EnumStatusEvento.Agendado || atual.status === EnumStatusEvento.EmAndamento) {
        try {
          await firstValueFrom(this.eventosService.encerrar(atual.id));
          this.evento.set({ ...atual, status: EnumStatusEvento.Encerrado });
        } catch {
          // Evento pode já ter sido encerrado no servidor
        }
      }

      try {
        await this.signalRService.sairEDesconectar(atual.id);
      } catch {
        // Ignora falhas de desconexão ao encerrar a janela
      }
    }

    window.close();
  }
}
