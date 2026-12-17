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
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import {
  EnumStatusEvento,
  EventoAulaResponse,
  InscritoPresencaDto
} from '../../core/models/evento.model';
import { CheckInResponse } from '../../core/models/biometria-checkin.model';
import { BotaoTemaComponent } from '../../shared/botao-tema.component';
import { StatusMotorIaComponent } from '../../shared/status-motor-ia.component';
import { ListaPresencaComponent } from './lista-presenca.component';
import { PersonalizarTotemComponent } from './personalizar-totem.component';
import { ModalQrEventoComponent } from './modal-qr-evento.component';

@Component({
  selector: 'app-painel-admin',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    DatePipe,
    BotaoTemaComponent,
    StatusMotorIaComponent,
    ListaPresencaComponent,
    PersonalizarTotemComponent,
    ModalQrEventoComponent
  ],
  template: `
    <div class="admin-container">
      <header class="topo">
        <div>
          <h2>OlharPresente — Painel do Administrador</h2>
          <span>Organizador: <strong>{{ authService.usuarioAtual()?.nomeCompleto }}</strong></span>
        </div>
        <div class="acoes-topo">
          <app-status-motor-ia />
          <app-botao-tema />
          <button type="button" class="btn-sair" (click)="authService.logout()">Sair</button>
        </div>
      </header>

      <nav class="menu-horizontal" aria-label="Menu do Administrador">
        <div class="menu-horizontal-itens">
          <button
            type="button"
            class="menu-h-btn"
            [class.ativo]="secaoAtiva() === 'eventos'"
            [attr.aria-current]="secaoAtiva() === 'eventos' ? 'page' : null"
            (click)="irParaEventos()">
            <span>Eventos &amp; Portaria</span>
            <span class="menu-h-badge">{{ eventos().length }}</span>
          </button>

          <button
            type="button"
            class="menu-h-btn"
            [class.ativo]="secaoAtiva() === 'formulario'"
            [attr.aria-current]="secaoAtiva() === 'formulario' ? 'page' : null"
            (click)="abrirNovoEvento()">
            <span>{{ eventoEmEdicaoId() ? 'Editar Evento' : '+ Novo Evento' }}</span>
          </button>

          <button
            type="button"
            class="menu-h-btn"
            (click)="carregarEventos()">
            <span>Atualizar Lista</span>
          </button>
        </div>
      </nav>

      @if (mensagemErro()) {
        <div class="banner-erro" role="alert" aria-live="assertive">
          <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span class="banner-corpo">{{ mensagemErro() }}</span>
          <button type="button" class="banner-fechar" aria-label="Fechar erro" (click)="mensagemErro.set(null)">×</button>
        </div>
      }

      @if (mensagemSucesso()) {
        <div class="banner-sucesso" role="status" aria-live="polite">
          <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          <span class="banner-corpo">{{ mensagemSucesso() }}</span>
          <button type="button" class="banner-fechar" aria-label="Fechar aviso" (click)="mensagemSucesso.set(null)">×</button>
        </div>
      }

      @if (secaoAtiva() === 'eventos') {
      <div class="grade-admin">
        <!-- FAIXA SUPERIOR: EVENTOS CADASTRADOS EM GRADE HORIZONTAL -->
        <section class="coluna-eventos">
          <div class="card card-eventos-topo">
            <div class="topo-lista-eventos" [class.recolhido]="listaEventosRecolhida()">
              <h3>Eventos Cadastrados ({{ eventos().length }})</h3>

              <div class="controles-lista-eventos">
                <div class="busca-eventos">
                  <input
                    type="search"
                    [ngModel]="buscaEventos()"
                    (ngModelChange)="buscaEventos.set($event)"
                    aria-label="Buscar eventos por título, local ou palestrante"
                    placeholder="Buscar título, local ou palestrante..." />
                  @if (buscaEventos()) {
                    <button type="button" class="btn-limpar-busca" aria-label="Limpar busca" (click)="buscaEventos.set('')">×</button>
                  }
                </div>

                <div class="filtros-status" role="group" aria-label="Filtrar eventos por status">
                  <button
                    type="button"
                    class="pill-filtro"
                    [class.ativo]="filtroStatus() === 'todos'"
                    (click)="filtroStatus.set('todos')">
                    Todos
                  </button>
                  <button
                    type="button"
                    class="pill-filtro"
                    [class.ativo]="filtroStatus() === 'abertos'"
                    (click)="filtroStatus.set('abertos')">
                    Abertos
                  </button>
                  <button
                    type="button"
                    class="pill-filtro"
                    [class.ativo]="filtroStatus() === 'agendados'"
                    (click)="filtroStatus.set('agendados')">
                    Agendados
                  </button>
                  <button
                    type="button"
                    class="pill-filtro"
                    [class.ativo]="filtroStatus() === 'encerrados'"
                    (click)="filtroStatus.set('encerrados')">
                    Encerrados
                  </button>
                </div>

                <button
                  type="button"
                  class="btn-recolher-lista"
                  [attr.aria-expanded]="!listaEventosRecolhida()"
                  (click)="alternarListaEventos()">
                  {{ listaEventosRecolhida() ? '▾ Expandir' : '▴ Recolher' }}
                </button>
              </div>
            </div>

            @if (!listaEventosRecolhida()) {
              @if (eventosFiltrados().length === 0) {
                <div class="estado-vazio">
                  <p>
                    {{ eventos().length === 0
                      ? 'Nenhum evento cadastrado ainda. Clique em "+ Novo Evento" no menu superior para criar o primeiro.'
                      : 'Nenhum evento encontrado para os filtros informados.' }}
                  </p>
                  @if (eventos().length > 0 && (buscaEventos() || filtroStatus() !== 'todos')) {
                    <button type="button" class="btn-link" (click)="limparFiltrosEventos()">
                      Limpar filtros
                    </button>
                  }
                </div>
              } @else {
                <div class="lista-eventos-grade">
                  @for (ev of eventosFiltrados(); track ev.id) {
                    <div
                      class="item-evento"
                      tabindex="0"
                      role="button"
                      [attr.aria-pressed]="eventoSelecionado()?.id === ev.id"
                      [class.selecionado]="eventoSelecionado()?.id === ev.id"
                      (click)="selecionarEvento(ev)"
                      (keydown.enter)="selecionarEvento(ev)"
                      (keydown.space)="$event.preventDefault(); selecionarEvento(ev)">
                      <div class="corpo-card-evento">
                        <strong class="titulo-card-evento">{{ ev.titulo }}</strong>
                        <p class="meta meta-card-evento">
                          {{ ev.dataHoraInicio | date: 'dd/MM HH:mm' }}–{{ ev.dataHoraFim | date: 'HH:mm' }} • {{ ev.local }}
                          @if (ev.apresentador) {
                            • {{ ev.apresentador }}
                          }
                        </p>
                        <div class="ocupacao-topo">
                          <span class="meta">{{ ev.totalInscritos }} / {{ ev.capacidadeMaxima }} vagas</span>
                          <span class="ocupacao-pct" [attr.data-nivel]="nivelOcupacao(ev)">{{ percentualVagas(ev) }}%</span>
                        </div>
                        <div class="ocupacao-trilha" [attr.aria-label]="'Ocupação: ' + percentualVagas(ev) + '%'">
                          <div
                            class="ocupacao-barra"
                            [style.width.%]="percentualVagas(ev)"
                            [attr.data-nivel]="nivelOcupacao(ev)"></div>
                        </div>
                      </div>

                      <div class="rodape-card-evento">
                        <span class="status-badge" [attr.data-status]="ev.status">
                          @if (ev.status === EnumStatusEvento.EmAndamento) {
                            <span class="status-dot" aria-hidden="true"></span>
                          }
                          {{ obterNomeStatus(ev.status) }}
                        </span>

                        <div class="acoes-status" (click)="$event.stopPropagation()">
                          @if (ev.status === EnumStatusEvento.Agendado) {
                            <button
                              type="button"
                              class="btn-iniciar"
                              [disabled]="prazoEventoExpirado(ev)"
                              [title]="prazoEventoExpirado(ev) ? 'Prazo limite de validação deste evento já expirou' : 'Abrir portaria para check-in'"
                              (click)="iniciarEvento(ev)">
                              Abrir Portaria
                            </button>
                          }
                          @if (ev.status === EnumStatusEvento.EmAndamento) {
                            <button type="button" class="btn-encerrar" (click)="encerrarEvento(ev)">
                              Encerrar
                            </button>
                          }
                          @if (ev.status === EnumStatusEvento.Encerrado && podeReabrirEvento(ev)) {
                            <button type="button" class="btn-reabrir" (click)="reabrirEvento(ev)">
                              Reabrir
                            </button>
                          } @else if (ev.status === EnumStatusEvento.Encerrado) {
                            <button
                              type="button"
                              class="btn-reabrir"
                              title="Reabrir evento manualmente por tempo determinado após o término do prazo"
                              (click)="abrirReaberturaNoPainel(ev)">
                              Reabrir +Tempo
                            </button>
                          }
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            }
          </div>
        </section>

        <!-- ÁREA PRINCIPAL ABAIXO: PORTARIA, TOTEM E LISTA DE PRESENÇA EM LARGURA TOTAL -->
        <section class="coluna-operacao">
          @if (eventoSelecionado(); as evento) {
            <div class="card">
              <div class="topo-operacao">
                <div>
                  <h3>
                    <span class="prefixo-titulo">Portaria &amp; Totem:</span>
                    {{ evento.titulo }}
                  </h3>
                  @if (evento.apresentador) {
                    <p class="meta">Apresentador / Palestrante: <strong>{{ evento.apresentador }}</strong></p>
                  }
                  <p class="meta">
                    Vagas: <strong>{{ evento.totalInscritos }} / {{ evento.capacidadeMaxima }}</strong> •
                    Janela de check-in:
                    <strong>{{ obterInicioJanela(evento) | date: 'dd/MM HH:mm' }}</strong>
                    até
                    <strong>{{ obterFimJanela(evento) | date: 'dd/MM HH:mm' }}</strong>
                    (Tol. -{{ evento.toleranciaMinutosAntes }}/+{{ evento.toleranciaMinutosDepois }} min)
                  </p>
                  <span class="signalr-status" [class.online]="signalRService.conectado()">
                    {{ signalRService.conectado() ? '● Tempo Real Conectado' : '○ Desconectado' }}
                  </span>
                </div>
                <div class="acoes-evento">
                  <button
                    type="button"
                    class="btn-totem"
                    [disabled]="evento.status !== EnumStatusEvento.EmAndamento || prazoEventoExpirado(evento)"
                    [title]="evento.status !== EnumStatusEvento.EmAndamento ? 'Abra a portaria para iniciar o totem independente' : (prazoEventoExpirado(evento) ? 'Prazo limite de validação encerrado' : 'Abrir totem de portaria em nova janela')"
                    (click)="abrirJanelaTotem(evento)">
                    Abrir Totem
                  </button>
                  <button
                    type="button"
                    class="btn-pdf"
                    [disabled]="gerandoPdf() || excluindoEvento()"
                    (click)="exportarRelatorioPdf(evento)">
                    {{ gerandoPdf() ? 'Gerando PDF...' : 'Relatório PDF' }}
                  </button>
                  <button
                    type="button"
                    class="btn-editar"
                    [disabled]="excluindoEvento() || evento.status === EnumStatusEvento.Encerrado || evento.status === EnumStatusEvento.Cancelado"
                    [title]="evento.status === EnumStatusEvento.Encerrado || evento.status === EnumStatusEvento.Cancelado ? 'Eventos encerrados ou cancelados não podem ser alterados' : 'Alterar dados do evento'"
                    (click)="iniciarEdicaoEvento(evento)">
                    Alterar Dados
                  </button>
                  <button
                    type="button"
                    class="btn-acao-neutra"
                    [disabled]="excluindoEvento()"
                    title="Criar um novo evento copiando os dados deste"
                    (click)="duplicarEvento(evento)">
                    Duplicar
                  </button>
                  <button
                    type="button"
                    class="btn-acao-neutra"
                    title="Exibir QR Code de inscrição para participantes"
                    (click)="abrirModalQr(evento)">
                    QR Code
                  </button>
                  <button
                    type="button"
                    class="btn-excluir"
                    [disabled]="excluindoEvento() || evento.status !== EnumStatusEvento.Encerrado"
                    [title]="evento.status !== EnumStatusEvento.Encerrado ? 'Os dados só podem ser excluídos após encerrar o evento' : 'Excluir permanentemente os dados deste evento'"
                    (click)="excluirEvento(evento)">
                    {{ excluindoEvento() ? 'Excluindo...' : 'Excluir Evento' }}
                  </button>
                </div>
              </div>

              <!-- SUB-ABAS INTERNAS DO EVENTO SELECIONADO -->
              <div
                class="sub-abas-evento"
                [class.sem-conteudo-aba]="subAbaEvento() === 'presencas'"
                role="tablist"
                aria-label="Seções do evento selecionado">
                <button
                  type="button"
                  role="tab"
                  class="sub-aba-btn"
                  [class.ativa]="subAbaEvento() === 'portaria'"
                  [attr.aria-selected]="subAbaEvento() === 'portaria'"
                  (click)="definirSubAbaEvento('portaria')">
                  Portaria &amp; Check-in
                </button>
                <button
                  type="button"
                  role="tab"
                  class="sub-aba-btn"
                  [class.ativa]="subAbaEvento() === 'presencas'"
                  [attr.aria-selected]="subAbaEvento() === 'presencas'"
                  (click)="definirSubAbaEvento('presencas')">
                  Lista de Presença ({{ totalPresentes() }}/{{ inscritos().length }})
                </button>
                <button
                  type="button"
                  role="tab"
                  class="sub-aba-btn"
                  [class.ativa]="subAbaEvento() === 'totem'"
                  [attr.aria-selected]="subAbaEvento() === 'totem'"
                  (click)="definirSubAbaEvento('totem')">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                  </svg>
                  Personalizar Totem
                </button>
              </div>

              @if (subAbaEvento() === 'portaria') {
                <!-- RESUMO RECOLHIDO DE PERSONALIZAÇÃO DO TOTEM -->
                <button
                  type="button"
                  class="barra-resumo-totem"
                  (click)="definirSubAbaEvento('totem')">
                  <span class="resumo-totem-texto">
                    <span class="resumo-seta" aria-hidden="true">▸</span>
                    <strong>Personalizar Totem</strong>
                    <span>• {{ modoOperacaoTotemAtual() === 'autoatendimento' ? 'Autoatendimento' : 'Atendente' }}</span>
                    <span>• Fundo</span>
                    <span class="resumo-cor-chip" [style.background-color]="corFundoTotemAtual()" aria-hidden="true"></span>
                    <span class="resumo-hex">{{ corFundoTotemAtual().toUpperCase() }}</span>
                    <span>• {{ imagemTotemAtual() ? 'Banner configurado' : 'Sem banner' }}</span>
                  </span>
                  <span class="resumo-totem-editar">Editar</span>
                </button>

                @if (evento.status === EnumStatusEvento.Encerrado) {
                  <div class="aviso-portaria aviso-encerrado">
                    @if (podeReabrirEvento(evento)) {
                      <span>
                        Evento <strong>encerrado</strong> (ainda dentro do prazo limite de validação de presença).
                        Você pode <strong>reabrir a portaria</strong>, baixar o <strong>Relatório PDF</strong> ou excluir os dados.
                      </span>
                      <button type="button" class="btn-reabrir" (click)="reabrirEvento(evento)">
                        Reabrir Portaria
                      </button>
                    } @else {
                      <div class="reabertura-temporaria">
                        <span>
                          Evento <strong>encerrado</strong> (prazo original de inscrição e check-in expirado).
                          Você pode <strong>reabrir manualmente por tempo determinado</strong>, baixar o <strong>Relatório PDF</strong> ou excluir os dados.
                        </span>
                        <div class="controles-reabertura">
                          <div class="grupo-ajuste" role="group" aria-label="Opções rápidas de tempo de reabertura">
                            @for (min of opcoesMinutosReabertura; track min) {
                              <button
                                type="button"
                                [class.ativo]="minutosReaberturaTemporaria() === min"
                                (click)="definirMinutosReabertura(min)">
                                {{ min }} min
                              </button>
                            }
                          </div>
                          <label class="campo-minutos">
                            <input
                              type="number"
                              min="1"
                              max="1440"
                              step="1"
                              aria-label="Tempo adicional em minutos para reabertura"
                              [value]="minutosReaberturaTemporaria()"
                              (input)="aoAlterarMinutosReabertura($event)" />
                            <span>min</span>
                          </label>
                          <button
                            type="button"
                            class="btn-reabrir"
                            [disabled]="reabrindoTemporariamente() || !minutosReaberturaValido()"
                            (click)="reabrirEventoTemporariamente(evento)">
                            {{ reabrindoTemporariamente() ? 'Reabrindo...' : 'Reabrir por ' + minutosReaberturaTemporaria() + ' min' }}
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                } @else if (evento.status !== EnumStatusEvento.EmAndamento) {
                  <div class="aviso-portaria aviso-inline">
                    <span>
                      @if (prazoEventoExpirado(evento)) {
                        O prazo limite de validação deste evento já expirou.
                      } @else {
                        Clique em <strong>Abrir Portaria Agora</strong> para liberar o check-in facial e manual deste evento.
                      }
                    </span>
                    @if (evento.status === EnumStatusEvento.Agendado) {
                      <button
                        type="button"
                        class="btn-iniciar btn-iniciar-inline"
                        [disabled]="prazoEventoExpirado(evento)"
                        (click)="iniciarEvento(evento)">
                        Abrir Portaria Agora
                      </button>
                    }
                  </div>
                } @else if (prazoEventoExpirado(evento)) {
                  <div class="aviso-portaria">
                    O prazo limite para validação de presença deste evento já expirou (tolerância de {{ evento.toleranciaMinutosDepois }} min após o término). O evento está sendo encerrado automaticamente.
                  </div>
                } @else {
                  @if (janelaAindaNaoAbriu(evento)) {
                    <div class="aviso-portaria aviso-inline" style="margin-bottom: 1rem;">
                      <span>
                        <strong>Check-in ainda não liberado.</strong>
                        A janela abre em <strong>{{ tempoParaAbertura(evento) }}</strong>
                        (a partir de {{ obterInicioJanela(evento) | date: 'dd/MM/yyyy HH:mm' }} — {{ evento.toleranciaMinutosAntes }} min antes do início).
                      </span>
                      <button type="button" class="btn-encerrar" (click)="encerrarEvento(evento)">
                        Encerrar Portaria
                      </button>
                    </div>
                  } @else {
                    <div class="aviso-portaria aviso-inline" style="margin-bottom: 1rem;">
                      <span>
                        <strong>Janela de check-in aberta.</strong>
                        Encerra em <strong>{{ tempoRestanteJanela(evento) }}</strong>
                        (limite às {{ obterFimJanela(evento) | date: 'dd/MM/yyyy HH:mm' }}).
                      </span>
                      <button type="button" class="btn-encerrar" (click)="encerrarEvento(evento)">
                        Encerrar Portaria
                      </button>
                    </div>
                  }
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
                            [disabled]="validandoRosto() || janelaAindaNaoAbriu(evento)"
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
                        <div [class]="resultado.jaEstavaRegistrado ? 'card-aviso' : 'card-confirmado'" role="status" aria-live="polite">
                          <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                            @if (resultado.jaEstavaRegistrado) {
                              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            } @else {
                              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                            }
                          </svg>
                          <div class="banner-corpo">
                            <strong>{{ resultado.mensagem }}</strong>
                            @if (resultado.nivelConfianca) {
                              <p class="meta">Similaridade: {{ (resultado.nivelConfianca * 100).toFixed(1) }}%</p>
                            }
                          </div>
                        </div>
                      }

                      <div class="fallback-form">
                        <h4>Check-in Manual (Fallback)</h4>
                        <p class="meta">Use caso a câmera falhe ou o participante não possua biometria.</p>
                        <div class="linha-fallback">
                          <input
                            type="text"
                            [(ngModel)]="documentoFallback"
                            (keydown.enter)="executarFallbackManual()"
                            aria-label="CPF ou Matrícula do participante"
                            placeholder="CPF ou Matrícula" />
                          <button
                            type="button"
                            class="btn-secundario"
                            [disabled]="!documentoFallback.trim() || janelaAindaNaoAbriu(evento)"
                            (click)="executarFallbackManual()">
                            Confirmar
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                }
              } @else if (subAbaEvento() === 'totem') {
                <app-personalizar-totem
                  [tituloEvento]="evento.titulo"
                  [apresentador]="evento.apresentador ?? null"
                  [localEvento]="evento.local"
                  [podeAbrirTotem]="evento.status === EnumStatusEvento.EmAndamento && !prazoEventoExpirado(evento)"
                  [totalEventos]="eventos().length"
                  [imagemUrl]="imagemTotemAtual()"
                  [infoImagem]="infoImagemTotem()"
                  [modoAjusteImagem]="modoAjusteImagemAtual()"
                  [corFundo]="corFundoTotemAtual()"
                  [modoOperacao]="modoOperacaoTotemAtual()"
                  [somAtivo]="somTotemAtivo()"
                  [cooldownSegundos]="cooldownTotemAtual()"
                  [coresSugeridas]="coresSugeridas"
                  (selecionarImagem)="aoSelecionarImagemTotem($event, evento.id)"
                  (soltarImagem)="aoSoltarImagemTotem($event, evento.id)"
                  (carregarPreviewImagem)="aoCarregarPreviewImagem($event)"
                  (removerImagem)="removerImagemTotem(evento.id)"
                  (alterarModoAjuste)="definirModoAjusteImagem(evento.id, $event)"
                  (alterarCorInput)="aoAlterarCorFundoTotem($event, evento.id)"
                  (alterarCor)="definirCorFundoTotem(evento.id, $event)"
                  (alterarModoOperacao)="definirModoOperacaoTotem(evento.id, $event)"
                  (alterarSom)="definirSomTotem($event)"
                  (alterarCooldown)="definirCooldownTotem(evento.id, $event)"
                  (aplicarApenasNesteEvento)="aplicarVisualTotemApenasNesteEvento(evento)"
                  (aplicarATodosEventos)="aplicarVisualTotemATodos()"
                  (restaurarPadrao)="restaurarPadraoTotem(evento.id)"
                  (abrirTotem)="abrirJanelaTotem(evento)" />
              }
            </div>

            <!-- LISTA DE INSCRITOS E PRESENTES (SOMENTE NA ABA LISTA DE PRESENÇA) -->
            @if (subAbaEvento() === 'presencas') {
              <app-lista-presenca
                [inscritos]="inscritos()"
                [tituloEvento]="evento.titulo"
                [conectadoTempoReal]="signalRService.conectado()"
                [podeValidarManual]="evento.status === EnumStatusEvento.EmAndamento && !prazoEventoExpirado(evento) && !janelaAindaNaoAbriu(evento)"
                [validandoDocumento]="validandoDocumentoLista()"
                [usuarioRecemConfirmadoId]="usuarioRecemConfirmadoId()"
                (recarregar)="carregarPresencas(evento.id)"
                (validarManual)="confirmarPresencaNaLista(evento, $event)" />
            }
          } @else {
            <div class="card">
              <div class="estado-vazio">
                <p>Selecione um evento acima para abrir o terminal de portaria e acompanhar as presenças em tempo real.</p>
              </div>
            </div>
          }
        </section>
      </div>
      } @else {
      <section class="secao-formulario">
        <div class="card">
          <div class="topo-operacao">
            <div>
              <h3>{{ eventoEmEdicaoId() ? 'Editar Evento ou Aula' : 'Novo Evento ou Aula' }}</h3>
              <p class="meta">Preencha os dados obrigatórios (<span class="obrigatorio">*</span>) e clique em salvar para retornar à portaria.</p>
            </div>
            <button type="button" class="btn-voltar-sutil" (click)="irParaEventos()">
              ← Voltar para Eventos
            </button>
          </div>

          <form [formGroup]="formEvento" (ngSubmit)="salvarEvento()" class="formulario">
            <datalist id="sugestoes-locais">
              @for (loc of sugestoesLocais(); track loc) {
                <option [value]="loc"></option>
              }
            </datalist>
            <datalist id="sugestoes-apresentadores">
              @for (apr of sugestoesApresentadores(); track apr) {
                <option [value]="apr"></option>
              }
            </datalist>

            <div class="grade-form-evento">
              <!-- COLUNA ESQUERDA: DADOS DO EVENTO -->
              <div class="col-form">
                <h4 class="subtitulo-form">Dados do Evento</h4>

                <label>
                  <span class="label-topo">
                    <span>Título <span class="obrigatorio">*</span></span>
                    <span class="contador" [class.excedido]="formEvento.controls.titulo.value.length > 150">
                      {{ formEvento.controls.titulo.value.length }} / 150
                    </span>
                  </span>
                  <input
                    type="text"
                    formControlName="titulo"
                    [class.campo-invalido]="formEvento.controls.titulo.hasError('maxlength')"
                    placeholder="Ex: Workshop .NET 11" />
                  @if (formEvento.controls.titulo.hasError('maxlength')) {
                    <span class="aviso-limite">Limite máximo de 150 caracteres excedido.</span>
                  }
                </label>

                <label>
                  <span class="label-topo">
                    <span>Apresentador / Palestrante <span class="etiqueta-opcional">(opcional)</span></span>
                    <span class="contador" [class.excedido]="formEvento.controls.apresentador.value.length > 150">
                      {{ formEvento.controls.apresentador.value.length }} / 150
                    </span>
                  </span>
                  <input
                    type="text"
                    list="sugestoes-apresentadores"
                    formControlName="apresentador"
                    [class.campo-invalido]="formEvento.controls.apresentador.hasError('maxlength')"
                    placeholder="Ex: Prof. João Silva" />
                  @if (formEvento.controls.apresentador.hasError('maxlength')) {
                    <span class="aviso-limite">Limite máximo de 150 caracteres excedido.</span>
                  }
                </label>

                <label>
                  <span class="label-topo">
                    <span>Local <span class="obrigatorio">*</span></span>
                    <span class="contador" [class.excedido]="formEvento.controls.local.value.length > 150">
                      {{ formEvento.controls.local.value.length }} / 150
                    </span>
                  </span>
                  <input
                    type="text"
                    list="sugestoes-locais"
                    formControlName="local"
                    [class.campo-invalido]="formEvento.controls.local.hasError('maxlength')"
                    placeholder="Ex: Sala 04 / Auditório" />
                  @if (formEvento.controls.local.hasError('maxlength')) {
                    <span class="aviso-limite">Limite máximo de 150 caracteres excedido.</span>
                  }
                </label>

                <label>
                  <span class="label-topo">
                    <span>Descrição <span class="etiqueta-opcional">(opcional)</span></span>
                    <span class="contador" [class.excedido]="formEvento.controls.descricao.value.length > 1000">
                      {{ formEvento.controls.descricao.value.length }} / 1000
                    </span>
                  </span>
                  <textarea
                    rows="4"
                    formControlName="descricao"
                    [class.campo-invalido]="formEvento.controls.descricao.hasError('maxlength')"
                    placeholder="Resumo da aula ou evento"></textarea>
                  @if (formEvento.controls.descricao.hasError('maxlength')) {
                    <span class="aviso-limite">
                      Limite máximo de 1000 caracteres excedido (remova {{ formEvento.controls.descricao.value.length - 1000 }} caracteres).
                    </span>
                  }
                </label>
              </div>

              <!-- COLUNA DIREITA: AGENDA, TOLERÂNCIAS E VAGAS -->
              <div class="col-form">
                <h4 class="subtitulo-form">Agenda, Janela de Check-in e Vagas</h4>

                <div class="atalhos-form">
                  <span class="atalhos-rotulo">Início rápido:</span>
                  <button type="button" class="chip-atalho" (click)="aplicarAtalhoInicio('agora')">Agora</button>
                  <button type="button" class="chip-atalho" (click)="aplicarAtalhoInicio('hoje_mais_1h')">Hoje +1h</button>
                  <button type="button" class="chip-atalho" (click)="aplicarAtalhoInicio('amanha_9h')">Amanhã 09:00</button>
                  <button type="button" class="chip-atalho" (click)="aplicarAtalhoInicio('amanha_14h')">Amanhã 14:00</button>
                </div>

                <div class="linha-dupla">
                  <label>
                    <span>Início <span class="obrigatorio">*</span></span>
                    <input type="datetime-local" formControlName="dataHoraInicio" />
                  </label>
                  <label>
                    <span>Término <span class="obrigatorio">*</span></span>
                    <input type="datetime-local" formControlName="dataHoraFim" />
                  </label>
                </div>

                <div class="atalhos-form">
                  <span class="atalhos-rotulo">Duração:</span>
                  <button type="button" class="chip-atalho" (click)="aplicarDuracaoEvento(60)">+1h</button>
                  <button type="button" class="chip-atalho" (click)="aplicarDuracaoEvento(90)">+1h30</button>
                  <button type="button" class="chip-atalho" (click)="aplicarDuracaoEvento(120)">+2h</button>
                  <button type="button" class="chip-atalho" (click)="aplicarDuracaoEvento(180)">+3h</button>
                  <button type="button" class="chip-atalho" (click)="aplicarDuracaoEvento(240)">+4h</button>
                </div>

                @if (terminoAntesDoInicio()) {
                  <span class="aviso-limite">A data/hora de término deve ser posterior ao início.</span>
                }

                <div class="linha-tripla">
                  <label>
                    Tol. Antes (min)
                    <input
                      type="number"
                      min="0"
                      step="1"
                      formControlName="toleranciaMinutosAntes"
                      [class.campo-invalido]="formEvento.controls.toleranciaMinutosAntes.invalid" />
                  </label>
                  <label>
                    Tol. Depois (min)
                    <input
                      type="number"
                      min="0"
                      step="1"
                      formControlName="toleranciaMinutosDepois"
                      [class.campo-invalido]="formEvento.controls.toleranciaMinutosDepois.invalid" />
                  </label>
                  <label>
                    <span>Vagas <span class="obrigatorio">*</span></span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      formControlName="capacidadeMaxima"
                      [class.campo-invalido]="formEvento.controls.capacidadeMaxima.invalid || vagasAbaixoDosInscritos()" />
                  </label>
                </div>
                <p class="meta dica-tolerancia">
                  Libera o check-in antes do início e mantém a portaria ativa após o término.
                </p>

                @if (formEvento.controls.toleranciaMinutosAntes.invalid || formEvento.controls.toleranciaMinutosDepois.invalid) {
                  <span class="aviso-limite">As tolerâncias devem ser números iguais ou maiores que zero.</span>
                }
                @if (formEvento.controls.capacidadeMaxima.invalid) {
                  <span class="aviso-limite">Informe pelo menos 1 vaga para o evento.</span>
                } @else if (vagasAbaixoDosInscritos()) {
                  <span class="aviso-limite">
                    As vagas não podem ser menores que o total de inscritos confirmados ({{ eventoEmEdicao()?.totalInscritos }}).
                  </span>
                }

                <div class="card-previa-janela" [class.vazio]="!resumoJanelaFormulario()" [class.alerta]="terminoNoPassado()">
                  @if (resumoJanelaFormulario(); as resumoJanela) {
                    <div class="previa-topo">
                      <strong>Prévia da Janela de Check-in</strong>
                      @if (duracaoEventoFormulario(); as duracao) {
                        <span class="previa-duracao">Duração: {{ duracao }}</span>
                      }
                    </div>
                    <p class="previa-texto">{{ resumoJanela }}</p>
                    @if (terminoNoPassado()) {
                      <p class="previa-alerta">Atenção: o horário de término informado já está no passado.</p>
                    }
                  } @else {
                    <p class="previa-placeholder">
                      Informe <strong>Início</strong> e <strong>Término</strong> (ou use os atalhos acima) para visualizar a janela de check-in.
                    </p>
                  }
                </div>
              </div>
            </div>

            <div class="rodape-formulario">
              <div class="status-pendencias">
                @if (camposPendentesFormulario(); as pendentes) {
                  <span class="texto-pendentes">{{ pendentes }}</span>
                } @else {
                  <span class="texto-pronto">● Pronto para salvar</span>
                }
              </div>

              <div class="acoes-formulario">
                <button type="button" class="btn-cancelar" (click)="cancelarEdicao()">
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="btn-primario btn-salvar-evento"
                  [disabled]="formEvento.invalid || terminoAntesDoInicio() || vagasAbaixoDosInscritos() || salvandoEvento()">
                  @if (eventoEmEdicaoId()) {
                    {{ salvandoEvento() ? 'Salvando...' : 'Salvar Alterações' }}
                  } @else {
                    {{ salvandoEvento() ? 'Criando...' : 'Cadastrar Evento' }}
                  }
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>
      }

      @if (eventoQrModal(); as eventoQr) {
        <app-modal-qr-evento
          [evento]="eventoQr"
          (fechar)="eventoQrModal.set(null)" />
      }
    </div>
  `,
  styles: [`
    .admin-container { max-width: 1320px; margin: 0 auto; padding: 1.5rem; }
    .topo { display: flex; justify-content: space-between; align-items: center; padding-bottom: 1rem; border-bottom: 1px solid var(--cor-borda); margin-bottom: 1rem; }
    .topo h2 { margin: 0 0 0.25rem; color: var(--cor-texto-principal); }
    .grade-admin { display: flex; flex-direction: column; gap: 1.25rem; }
    .coluna-eventos, .coluna-operacao { display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }
    .card { overflow: hidden; }
    .card h3 { margin-top: 0; font-size: 1.1rem; color: var(--cor-texto-principal); }
    .formulario { display: flex; flex-direction: column; gap: 0.85rem; }
    label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.84rem; font-weight: 600; color: var(--cor-texto-secundario); min-width: 0; }
    .label-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .contador { font-size: 0.76rem; font-weight: 500; color: var(--cor-texto-suave); }
    .contador.excedido, .aviso-limite { color: var(--cor-erro); font-weight: 600; font-size: 0.76rem; }
    input, textarea { width: 100%; min-width: 0; min-height: 42px; padding: 0.6rem 0.75rem; border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); font-size: 0.92rem; font-family: inherit; background: var(--cor-superficie); color: var(--cor-texto-principal); }
    textarea { resize: vertical; }
    .campo-invalido { border-color: var(--cor-erro); background: var(--cor-erro-fundo); }
    .linha-dupla { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
    .linha-tripla { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.6rem; }
    .lista-eventos-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 0.75rem; max-height: 390px; overflow-y: auto; padding: 0.15rem; scrollbar-width: thin; }
    .item-evento { display: flex; flex-direction: column; justify-content: space-between; gap: 0.65rem; padding: 0.85rem; border: 1px solid var(--cor-borda); border-radius: var(--raio-md); cursor: pointer; background: var(--cor-superficie-suave); transition: border-color var(--transicao-rapida), background-color var(--transicao-rapida), box-shadow var(--transicao-rapida); }
    .corpo-card-evento { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
    .titulo-card-evento { font-size: 0.92rem; line-height: 1.3; color: var(--cor-texto-principal); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .meta-card-evento { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ocupacao-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-top: 0.2rem; }
    .ocupacao-topo .meta { margin: 0; }
    .rodape-card-evento { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding-top: 0.2rem; }
    .acoes-status { flex-shrink: 0; }
    .item-evento:hover { border-color: var(--cor-primaria-borda); background: var(--cor-superficie-elevada); }
    .item-evento.selecionado { border-color: var(--cor-primaria); background: var(--cor-primaria-suave); box-shadow: 0 0 0 1px var(--cor-primaria), 0 8px 20px rgba(37, 99, 235, 0.16); }
    .meta { margin: 0.2rem 0; font-size: 0.8rem; color: var(--cor-texto-suave); }
    .status-badge { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.72rem; font-weight: 700; padding: 0.18rem 0.5rem; border-radius: var(--raio-pill); background: var(--cor-superficie-elevada); color: var(--cor-texto-secundario); }
    .status-badge[data-status="2"] { background: #dcfce7; color: var(--cor-sucesso-hover); }
    .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--cor-sucesso); flex-shrink: 0; }
    .ocupacao-trilha { width: 100%; height: 5px; border-radius: var(--raio-pill); background: var(--cor-superficie-elevada); overflow: hidden; }
    .ocupacao-barra { height: 100%; border-radius: var(--raio-pill); background: #10b981; transition: width 0.25s ease; }
    .ocupacao-barra[data-nivel="medio"] { background: #3b82f6; }
    .ocupacao-barra[data-nivel="alto"] { background: #f59e0b; }
    .ocupacao-pct { font-size: 0.74rem; font-weight: 700; color: var(--cor-texto-suave); }
    .ocupacao-pct[data-nivel="medio"] { color: var(--cor-info-texto); }
    .ocupacao-pct[data-nivel="alto"] { color: var(--cor-aviso-texto); }
    .btn-iniciar { background: var(--cor-sucesso); color: #fff; border: none; padding: 0.42rem 0.7rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-iniciar:hover:not(:disabled) { background: var(--cor-sucesso-hover); }
    .btn-iniciar-inline { padding: 0.48rem 0.9rem; font-size: 0.84rem; }
    .btn-encerrar { background: var(--cor-erro); color: #fff; border: none; padding: 0.42rem 0.7rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-encerrar:hover:not(:disabled) { background: var(--cor-erro-hover); }
    .btn-reabrir { background: var(--cor-aviso); color: #fff; border: none; padding: 0.48rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-reabrir:hover:not(:disabled) { background: var(--cor-aviso-hover); }
    .aviso-encerrado, .aviso-inline { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .topo-operacao { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.9rem; }
    .prefixo-titulo { display: block; font-size: 0.82rem; font-weight: 600; color: var(--cor-texto-suave); margin-bottom: 0.1rem; }
    .rodape-formulario { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; padding-top: 0.9rem; margin-top: 0.35rem; border-top: 1px solid var(--cor-borda); }
    .status-pendencias { font-size: 0.8rem; }
    .texto-pendentes { color: var(--cor-texto-suave); }
    .texto-pronto { color: var(--cor-sucesso-texto); font-weight: 600; }
    .acoes-formulario { display: flex; gap: 0.55rem; align-items: center; }
    .btn-salvar-evento { min-width: 170px; padding: 0.65rem 1.25rem; }
    .btn-salvar-evento:disabled { background: var(--cor-superficie-elevada); color: var(--cor-texto-suave); border: 1px solid var(--cor-borda-forte); opacity: 0.8; cursor: not-allowed; }
    .btn-cancelar { background: var(--cor-superficie-suave); color: var(--cor-texto-corpo); border: 1px solid var(--cor-borda-forte); padding: 0.65rem 1rem; border-radius: var(--raio-sm); font-weight: 600; cursor: pointer; }
    .btn-cancelar:hover { background: var(--cor-superficie-elevada); }
    .btn-voltar-sutil { background: transparent; color: var(--cor-texto-secundario); border: 1px solid var(--cor-borda-forte); padding: 0.48rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.84rem; font-weight: 600; cursor: pointer; }
    .btn-voltar-sutil:hover { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); }
    .acoes-evento { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .btn-totem { background: var(--cor-escuro-fundo); color: #f8fafc; border: 1px solid var(--cor-borda-forte); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-totem:hover:not(:disabled) { background: var(--cor-escuro-superficie); border-color: var(--cor-primaria-borda); }
    .btn-acao-neutra { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); border: 1px solid var(--cor-borda-forte); padding: 0.45rem 0.75rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-acao-neutra:hover:not(:disabled) { background: var(--cor-superficie-elevada); border-color: var(--cor-primaria-borda); }
    .sub-abas-evento { display: flex; gap: 0.35rem; flex-wrap: wrap; border-bottom: 1px solid var(--cor-borda); margin-bottom: 1rem; padding-bottom: 0.5rem; }
    .sub-abas-evento.sem-conteudo-aba { margin-bottom: 0; border-bottom: none; padding-bottom: 0; }
    .controles-reabertura { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-top: 0.65rem; }
    .campo-minutos { flex-direction: row; align-items: center; gap: 0.35rem; }
    .campo-minutos input { width: 74px; min-height: 36px; padding: 0.35rem 0.5rem; }
    .sub-aba-btn { display: inline-flex; align-items: center; gap: 0.35rem; background: transparent; border: 1px solid transparent; color: var(--cor-texto-secundario); padding: 0.42rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.83rem; font-weight: 600; cursor: pointer; }
    .sub-aba-btn:hover { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); }
    .sub-aba-btn.ativa { background: var(--cor-primaria-suave); color: var(--cor-info-texto); border-color: var(--cor-primaria-borda); }
    .barra-resumo-totem { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.6rem 0.85rem; margin-bottom: 0.9rem; cursor: pointer; text-align: left; color: var(--cor-texto-principal); font-size: 0.82rem; }
    .barra-resumo-totem:hover { border-color: var(--cor-primaria-borda); background: var(--cor-superficie-elevada); }
    .resumo-totem-texto { display: inline-flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; color: var(--cor-texto-secundario); }
    .resumo-totem-texto strong { color: var(--cor-texto-principal); }
    .resumo-seta { color: var(--cor-texto-suave); }
    .resumo-cor-chip { width: 12px; height: 12px; border-radius: 3px; border: 1px solid var(--cor-borda-forte); display: inline-block; }
    .resumo-hex { font-family: var(--fonte-mono); font-size: 0.76rem; }
    .resumo-totem-editar { font-weight: 600; color: var(--cor-info-texto); }
    .grupo-ajuste { display: inline-flex; background: var(--cor-superficie-elevada); border-radius: var(--raio-sm); padding: 2px; gap: 2px; border: 1px solid var(--cor-borda); }
    .grupo-ajuste button { border: 1px solid transparent; background: transparent; color: var(--cor-texto-secundario); padding: 0.35rem 0.65rem; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .grupo-ajuste button.ativo { background: var(--cor-superficie); color: var(--cor-texto-principal); border-color: var(--cor-borda-forte); box-shadow: var(--sombra-card); }
    .btn-pdf { background: var(--cor-sucesso-fundo); color: var(--cor-sucesso-texto); border: 1px solid var(--cor-sucesso-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-pdf:hover:not(:disabled) { filter: brightness(1.08); }
    .btn-editar { background: var(--cor-primaria-suave); color: var(--cor-info-texto); border: 1px solid var(--cor-primaria-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-editar:hover:not(:disabled) { filter: brightness(1.08); }
    .btn-excluir { background: var(--cor-erro-fundo); color: var(--cor-erro-texto); border: 1px solid var(--cor-erro-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-excluir:hover:not(:disabled) { filter: brightness(1.08); }
    .signalr-status { font-size: 0.8rem; font-weight: 600; color: var(--cor-texto-suave); }
    .signalr-status.online { color: var(--cor-sucesso); }
    .grade-totem { display: grid; grid-template-columns: 1.1fr 1fr; gap: 1.25rem; }
    @media (max-width: 720px) { .grade-totem { grid-template-columns: 1fr; } }
    .box-camera { background: var(--cor-escuro-fundo); border-radius: var(--raio-md); overflow: hidden; min-height: 240px; display: flex; flex-direction: column; justify-content: center; }
    video { width: 100%; height: 240px; object-fit: cover; transform: scaleX(-1); }
    .placeholder-totem { display: flex; justify-content: center; align-items: center; height: 240px; }
    .controles-totem { display: flex; gap: 0.5rem; padding: 0.65rem; background: var(--cor-escuro-superficie); }
    .fallback-form { background: var(--cor-superficie-suave); padding: 0.9rem; border-radius: var(--raio-md); border: 1px solid var(--cor-borda); }
    .fallback-form h4 { margin: 0 0 0.25rem; font-size: 0.92rem; }
    .linha-fallback { display: flex; gap: 0.5rem; margin-top: 0.6rem; }
    .linha-fallback input { flex: 1; }
    .menu-horizontal { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; background: var(--cor-superficie); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.45rem 0.65rem; margin-bottom: 1.25rem; box-shadow: var(--sombra-card); }
    .menu-horizontal-itens { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
    .menu-h-btn { display: inline-flex; align-items: center; gap: 0.4rem; border: 1px solid transparent; background: transparent; color: var(--cor-texto-secundario); padding: 0.48rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.86rem; font-weight: 600; cursor: pointer; }
    .menu-h-btn:hover:not(:disabled) { background: var(--cor-superficie-elevada); color: var(--cor-texto-principal); }
    .menu-h-btn.ativo { background: var(--cor-primaria); color: #fff; }
    .menu-h-badge { font-size: 0.74rem; padding: 0.08rem 0.45rem; border-radius: var(--raio-pill); background: rgba(148, 163, 184, 0.22); color: inherit; }
    .menu-h-btn.ativo .menu-h-badge { background: rgba(255, 255, 255, 0.24); }
    .topo-lista-eventos { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.85rem; }
    .topo-lista-eventos.recolhido { margin-bottom: 0; }
    .topo-lista-eventos h3 { margin: 0; white-space: nowrap; }
    .controles-lista-eventos { display: flex; align-items: center; gap: 0.55rem; flex-wrap: wrap; flex: 1; justify-content: flex-end; }
    .busca-eventos { position: relative; flex: 1 1 220px; max-width: 300px; }
    .busca-eventos input { padding-right: 2rem; min-height: 36px; font-size: 0.84rem; }
    .btn-limpar-busca { position: absolute; right: 0.4rem; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--cor-texto-suave); font-size: 1.1rem; cursor: pointer; padding: 0.1rem 0.35rem; }
    .filtros-status { display: flex; gap: 0.3rem; flex-wrap: wrap; }
    .pill-filtro { border: 1px solid var(--cor-borda); background: var(--cor-superficie-suave); color: var(--cor-texto-secundario); padding: 0.32rem 0.68rem; border-radius: var(--raio-pill); font-size: 0.76rem; font-weight: 600; cursor: pointer; }
    .pill-filtro:hover { border-color: var(--cor-borda-forte); color: var(--cor-texto-principal); }
    .pill-filtro.ativo { background: var(--cor-primaria); border-color: var(--cor-primaria); color: #ffffff; }
    .btn-recolher-lista { border: 1px solid var(--cor-borda); background: transparent; color: var(--cor-texto-secundario); padding: 0.32rem 0.65rem; border-radius: var(--raio-sm); font-size: 0.78rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-recolher-lista:hover { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); }
    .secao-formulario { width: 100%; }
    .grade-form-evento { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; align-items: start; }
    @media (max-width: 860px) { .grade-form-evento { grid-template-columns: 1fr; } }
    .col-form { display: flex; flex-direction: column; gap: 0.85rem; }
    .subtitulo-form { margin: 0 0 0.1rem; font-size: 0.82rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--cor-info-texto); }
    .obrigatorio { color: var(--cor-erro); font-weight: 700; }
    .etiqueta-opcional { font-weight: 500; font-size: 0.76rem; color: var(--cor-texto-suave); }
    .atalhos-form { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .atalhos-rotulo { font-size: 0.76rem; font-weight: 600; color: var(--cor-texto-suave); margin-right: 0.15rem; }
    .chip-atalho { border: 1px solid var(--cor-borda-forte); background: var(--cor-superficie-suave); color: var(--cor-texto-secundario); padding: 0.24rem 0.6rem; border-radius: var(--raio-pill); font-size: 0.75rem; font-weight: 600; cursor: pointer; }
    .chip-atalho:hover { border-color: var(--cor-primaria-borda); background: var(--cor-primaria-suave); color: var(--cor-info-texto); }
    .dica-tolerancia { margin: -0.35rem 0 0; }
    .card-previa-janela { background: var(--cor-primaria-suave); border: 1px solid var(--cor-primaria-borda); border-radius: var(--raio-md); padding: 0.8rem 0.95rem; }
    .card-previa-janela.vazio { background: var(--cor-superficie-suave); border-color: var(--cor-borda); }
    .card-previa-janela.alerta { background: var(--cor-aviso-fundo); border-color: var(--cor-aviso-borda); }
    .previa-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.3rem; font-size: 0.82rem; color: var(--cor-info-texto); }
    .card-previa-janela.alerta .previa-topo { color: var(--cor-aviso-texto); }
    .previa-duracao { font-size: 0.74rem; font-weight: 700; padding: 0.14rem 0.5rem; border-radius: var(--raio-pill); background: var(--cor-superficie); color: var(--cor-texto-principal); border: 1px solid var(--cor-borda); }
    .previa-texto { margin: 0; font-size: 0.82rem; color: var(--cor-texto-principal); }
    .previa-alerta { margin: 0.35rem 0 0; font-size: 0.78rem; font-weight: 600; color: var(--cor-aviso-texto); }
    .previa-placeholder { margin: 0; font-size: 0.8rem; color: var(--cor-texto-suave); }
  `]
})
export class PainelAdminComponent implements OnInit, OnDestroy {
  readonly authService = inject(AuthService);
  readonly signalRService = inject(PresencaSignalRService);
  private readonly eventosService = inject(EventosService);
  private readonly checkInService = inject(CheckInService);
  private readonly fb = inject(FormBuilder);

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('videoTotem');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasTotem');
  private mediaStream: MediaStream | null = null;
  private timerRelogio: ReturnType<typeof setInterval> | null = null;
  private timerDestaquePresenca: ReturnType<typeof setTimeout> | null = null;
  private sincronizacaoExpiracaoPendente = false;

  protected readonly EnumStatusEvento = EnumStatusEvento;
  readonly agoraMs = signal(Date.now());
  readonly secaoAtiva = signal<'eventos' | 'formulario'>('eventos');
  readonly subAbaEvento = signal<'portaria' | 'presencas' | 'totem'>('portaria');
  readonly listaEventosRecolhida = signal(false);
  readonly filtroStatus = signal<'todos' | 'abertos' | 'agendados' | 'encerrados'>('todos');
  readonly buscaEventos = signal('');
  readonly eventos = signal<EventoAulaResponse[]>([]);
  readonly eventosFiltrados = computed(() => {
    const termo = this.buscaEventos().trim().toLowerCase();
    const status = this.filtroStatus();

    return this.eventos().filter((e) => {
      if (status === 'abertos' && e.status !== EnumStatusEvento.EmAndamento) return false;
      if (status === 'agendados' && e.status !== EnumStatusEvento.Agendado) return false;
      if (
        status === 'encerrados' &&
        e.status !== EnumStatusEvento.Encerrado &&
        e.status !== EnumStatusEvento.Cancelado
      ) {
        return false;
      }

      if (!termo) return true;
      return `${e.titulo} ${e.local} ${e.apresentador ?? ''}`.toLowerCase().includes(termo);
    });
  });
  readonly eventoSelecionado = signal<EventoAulaResponse | null>(null);
  readonly eventoQrModal = signal<EventoAulaResponse | null>(null);
  readonly sugestoesLocais = computed(() =>
    Array.from(new Set(this.eventos().map((e) => e.local.trim()).filter(Boolean)))
  );
  readonly sugestoesApresentadores = computed(() =>
    Array.from(new Set(this.eventos().map((e) => (e.apresentador ?? '').trim()).filter(Boolean)))
  );
  readonly eventoEmEdicaoId = signal<string | null>(null);
  readonly eventoEmEdicao = signal<EventoAulaResponse | null>(null);
  readonly inscritos = signal<InscritoPresencaDto[]>([]);
  readonly salvandoEvento = signal(false);
  readonly excluindoEvento = signal(false);
  readonly gerandoPdf = signal(false);
  readonly reabrindoTemporariamente = signal(false);
  readonly minutosReaberturaTemporaria = signal<number>(30);
  readonly opcoesMinutosReabertura = [15, 30, 60, 120];
  readonly cameraTotemAtiva = signal(false);
  readonly validandoRosto = signal(false);
  readonly validandoDocumentoLista = signal<string | null>(null);
  readonly usuarioRecemConfirmadoId = signal<string | null>(null);
  readonly ultimoResultadoCheckIn = signal<CheckInResponse | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly mensagemSucesso = signal<string | null>(null);
  readonly imagemTotemAtual = signal<string | null>(null);
  readonly infoImagemTotem = signal<string | null>(null);
  readonly modoAjusteImagemAtual = signal<'cover' | 'contain'>('cover');
  readonly corFundoTotemAtual = signal<string>('#0f172a');
  readonly modoOperacaoTotemAtual = signal<'atendente' | 'autoatendimento'>('atendente');
  readonly somTotemAtivo = signal<boolean>(true);
  readonly cooldownTotemAtual = signal<number>(4);

  readonly coresSugeridas = [
    { nome: 'Azul Noite (Padrão)', hex: '#0f172a' },
    { nome: 'Ardósia Escuro', hex: '#1e293b' },
    { nome: 'Grafite', hex: '#18181b' },
    { nome: 'Azul Royal', hex: '#1e3a8a' },
    { nome: 'Índigo', hex: '#312e81' },
    { nome: 'Esmeralda', hex: '#064e3b' },
    { nome: 'Cinza Suave', hex: '#f1f5f9' },
    { nome: 'Branco', hex: '#ffffff' }
  ];

  documentoFallback = '';

  readonly formEvento = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(150)]],
    apresentador: ['', Validators.maxLength(150)],
    local: ['', [Validators.required, Validators.maxLength(150)]],
    descricao: ['', Validators.maxLength(1000)],
    dataHoraInicio: ['', Validators.required],
    dataHoraFim: ['', Validators.required],
    toleranciaMinutosAntes: [15, [Validators.required, Validators.min(0)]],
    toleranciaMinutosDepois: [30, [Validators.required, Validators.min(0)]],
    capacidadeMaxima: [40, [Validators.required, Validators.min(1)]]
  });

  constructor() {
    // Atualiza a lista de presença automaticamente quando o SignalR recebe um check-in
    effect(() => {
      const notificacao = this.signalRService.ultimoCheckInRecebido();
      const eventoAtual = this.eventoSelecionado();
      if (notificacao && eventoAtual && notificacao.eventoAulaId === eventoAtual.id) {
        this.marcarUsuarioRecemConfirmado(notificacao.usuarioId);
        this.carregarPresencas(eventoAtual.id);
      }
    });
  }

  ngOnInit(): void {
    this.carregarEventos();
    this.timerRelogio = setInterval(() => {
      const agora = Date.now();
      this.agoraMs.set(agora);

      const possuiAbertoExpirado = this.eventos().some(
        (ev) =>
          (ev.status === EnumStatusEvento.Agendado || ev.status === EnumStatusEvento.EmAndamento) &&
          this.prazoEventoExpiradoEm(ev, agora)
      );

      if (possuiAbertoExpirado && !this.sincronizacaoExpiracaoPendente) {
        this.sincronizacaoExpiracaoPendente = true;
        this.carregarEventos();
      }
    }, 1000);
  }

  async ngOnDestroy(): Promise<void> {
    if (this.timerRelogio !== null) {
      clearInterval(this.timerRelogio);
      this.timerRelogio = null;
    }
    if (this.timerDestaquePresenca !== null) {
      clearTimeout(this.timerDestaquePresenca);
      this.timerDestaquePresenca = null;
    }
    this.desligarCameraTotem();
    const atual = this.eventoSelecionado();
    if (atual) {
      await this.signalRService.sairEDesconectar(atual.id);
    }
  }

  irParaEventos(): void {
    this.secaoAtiva.set('eventos');
  }

  abrirNovoEvento(): void {
    if (this.eventoEmEdicaoId()) {
      this.eventoEmEdicaoId.set(null);
      this.eventoEmEdicao.set(null);
      this.resetarFormularioEvento();
    }
    this.secaoAtiva.set('formulario');
  }

  limparFiltrosEventos(): void {
    this.buscaEventos.set('');
    this.filtroStatus.set('todos');
  }

  alternarListaEventos(): void {
    this.listaEventosRecolhida.update((atual) => !atual);
  }

  definirSubAbaEvento(aba: 'portaria' | 'presencas' | 'totem'): void {
    if (aba !== 'portaria') {
      this.desligarCameraTotem();
    }
    this.subAbaEvento.set(aba);
  }

  abrirReaberturaNoPainel(evento: EventoAulaResponse): void {
    this.subAbaEvento.set('portaria');
    void this.selecionarEvento(evento);
  }

  abrirModalQr(evento: EventoAulaResponse): void {
    this.eventoQrModal.set(evento);
  }

  percentualVagas(evento: EventoAulaResponse): number {
    if (!evento.capacidadeMaxima || evento.capacidadeMaxima <= 0) return 0;
    return Math.min(100, Math.round((evento.totalInscritos / evento.capacidadeMaxima) * 100));
  }

  nivelOcupacao(evento: EventoAulaResponse): 'baixo' | 'medio' | 'alto' {
    const pct = this.percentualVagas(evento);
    if (pct >= 90) return 'alto';
    if (pct >= 75) return 'medio';
    return 'baixo';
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

  carregarEventos(): void {
    this.eventosService.listarTodosAdmin().subscribe({
      next: (lista) => {
        this.sincronizacaoExpiracaoPendente = false;
        this.eventos.set(lista);

        const selecionadoAtual = this.eventoSelecionado();
        if (selecionadoAtual) {
          const atualizado = lista.find((e) => e.id === selecionadoAtual.id) ?? null;
          this.eventoSelecionado.set(atualizado);
          if (atualizado && atualizado.status !== EnumStatusEvento.EmAndamento) {
            this.desligarCameraTotem();
          }
        }
      },
      error: () => {
        this.sincronizacaoExpiracaoPendente = false;
      }
    });
  }

  terminoAntesDoInicio(): boolean {
    const inicio = this.formEvento.controls.dataHoraInicio.value;
    const fim = this.formEvento.controls.dataHoraFim.value;
    if (!inicio || !fim) return false;
    const inicioMs = new Date(inicio).getTime();
    const fimMs = new Date(fim).getTime();
    return !Number.isNaN(inicioMs) && !Number.isNaN(fimMs) && fimMs <= inicioMs;
  }

  vagasAbaixoDosInscritos(): boolean {
    const editando = this.eventoEmEdicao();
    if (!editando) return false;
    const vagas = Number(this.formEvento.controls.capacidadeMaxima.value);
    return !Number.isNaN(vagas) && vagas < editando.totalInscritos;
  }

  resumoJanelaFormulario(): string | null {
    const inicio = this.formEvento.controls.dataHoraInicio.value;
    const fim = this.formEvento.controls.dataHoraFim.value;
    if (!inicio || !fim || this.terminoAntesDoInicio()) return null;

    const inicioMs = new Date(inicio).getTime();
    const fimMs = new Date(fim).getTime();
    if (Number.isNaN(inicioMs) || Number.isNaN(fimMs)) return null;

    const tolAntes = Math.max(0, Number(this.formEvento.controls.toleranciaMinutosAntes.value) || 0);
    const tolDepois = Math.max(0, Number(this.formEvento.controls.toleranciaMinutosDepois.value) || 0);
    const vagas = Math.max(1, Number(this.formEvento.controls.capacidadeMaxima.value) || 1);

    const fmt = (ms: number) => {
      const d = new Date(ms);
      const p = (n: number) => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
    };

    return `Janela de check-in: ${fmt(inicioMs - tolAntes * 60_000)} até ${fmt(fimMs + tolDepois * 60_000)} • ${vagas} vaga(s)`;
  }

  aplicarAtalhoInicio(tipo: 'agora' | 'hoje_mais_1h' | 'amanha_9h' | 'amanha_14h'): void {
    const inicio = new Date();
    inicio.setSeconds(0, 0);

    if (tipo === 'hoje_mais_1h') {
      inicio.setHours(inicio.getHours() + 1, 0, 0, 0);
    } else if (tipo === 'amanha_9h') {
      inicio.setDate(inicio.getDate() + 1);
      inicio.setHours(9, 0, 0, 0);
    } else if (tipo === 'amanha_14h') {
      inicio.setDate(inicio.getDate() + 1);
      inicio.setHours(14, 0, 0, 0);
    }

    const fimAtual = this.formEvento.controls.dataHoraFim.value;
    const inicioAtual = this.formEvento.controls.dataHoraInicio.value;
    let duracaoMs = 2 * 60 * 60_000;
    if (inicioAtual && fimAtual) {
      const diff = new Date(fimAtual).getTime() - new Date(inicioAtual).getTime();
      if (!Number.isNaN(diff) && diff > 0) {
        duracaoMs = diff;
      }
    }

    const fim = new Date(inicio.getTime() + duracaoMs);
    this.formEvento.patchValue({
      dataHoraInicio: this.formatarParaDatetimeLocal(inicio.toISOString()),
      dataHoraFim: this.formatarParaDatetimeLocal(fim.toISOString())
    });
  }

  aplicarDuracaoEvento(minutos: number): void {
    const inicioStr = this.formEvento.controls.dataHoraInicio.value;
    let inicio = inicioStr ? new Date(inicioStr) : new Date();
    if (Number.isNaN(inicio.getTime())) {
      inicio = new Date();
    }
    if (!inicioStr) {
      inicio.setHours(inicio.getHours() + 1, 0, 0, 0);
    }

    const fim = new Date(inicio.getTime() + minutos * 60_000);
    this.formEvento.patchValue({
      dataHoraInicio: this.formatarParaDatetimeLocal(inicio.toISOString()),
      dataHoraFim: this.formatarParaDatetimeLocal(fim.toISOString())
    });
  }

  duracaoEventoFormulario(): string | null {
    const inicio = this.formEvento.controls.dataHoraInicio.value;
    const fim = this.formEvento.controls.dataHoraFim.value;
    if (!inicio || !fim || this.terminoAntesDoInicio()) return null;

    const diffMin = Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60_000);
    if (Number.isNaN(diffMin) || diffMin <= 0) return null;
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h}h` : `${h}h ${m}min`;
  }

  terminoNoPassado(): boolean {
    const fim = this.formEvento.controls.dataHoraFim.value;
    if (!fim || this.terminoAntesDoInicio()) return false;
    const fimMs = new Date(fim).getTime();
    return !Number.isNaN(fimMs) && fimMs < this.agoraMs();
  }

  camposPendentesFormulario(): string | null {
    const faltantes: string[] = [];
    if (this.formEvento.controls.titulo.hasError('required')) faltantes.push('Título');
    if (this.formEvento.controls.local.hasError('required')) faltantes.push('Local');
    if (this.formEvento.controls.dataHoraInicio.hasError('required')) faltantes.push('Início');
    if (this.formEvento.controls.dataHoraFim.hasError('required')) faltantes.push('Término');
    if (this.formEvento.controls.capacidadeMaxima.invalid) faltantes.push('Vagas');

    if (faltantes.length > 0) {
      return `Preencha: ${faltantes.join(', ')}`;
    }
    if (this.terminoAntesDoInicio()) {
      return 'Ajuste o horário de término para ser posterior ao início.';
    }
    if (this.vagasAbaixoDosInscritos()) {
      return 'Aumente o número de vagas para atender aos inscritos atuais.';
    }
    if (this.formEvento.invalid) {
      return 'Revise os campos destacados acima antes de salvar.';
    }
    return null;
  }

  salvarEvento(): void {
    if (this.formEvento.invalid || this.terminoAntesDoInicio() || this.vagasAbaixoDosInscritos()) return;
    this.salvandoEvento.set(true);
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);

    const bruto = this.formEvento.getRawValue();
    const payload = {
      ...bruto,
      toleranciaMinutosAntes: Number(bruto.toleranciaMinutosAntes),
      toleranciaMinutosDepois: Number(bruto.toleranciaMinutosDepois),
      capacidadeMaxima: Number(bruto.capacidadeMaxima),
      dataHoraInicio: new Date(bruto.dataHoraInicio).toISOString(),
      dataHoraFim: new Date(bruto.dataHoraFim).toISOString()
    };

    const eventoIdEdicao = this.eventoEmEdicaoId();

    if (eventoIdEdicao) {
      this.eventosService.atualizar(eventoIdEdicao, payload).subscribe({
        next: (atualizado) => {
          this.salvandoEvento.set(false);
          this.cancelarEdicao();
          this.mensagemSucesso.set('Dados do evento atualizados com sucesso.');
          localStorage.setItem(`olhar_presente_totem_atualizado_${atualizado.id}`, String(Date.now()));
          this.carregarEventos();
          if (this.eventoSelecionado()?.id === atualizado.id) {
            this.eventoSelecionado.set(atualizado);
          }
        },
        error: (err) => {
          this.salvandoEvento.set(false);
          this.mensagemErro.set(err.error?.erro ?? 'Erro ao atualizar evento.');
        }
      });
      return;
    }

    this.eventosService.criar(payload).subscribe({
      next: (novo) => {
        this.salvandoEvento.set(false);
        this.resetarFormularioEvento();
        this.mensagemSucesso.set('Evento cadastrado com sucesso.');
        this.carregarEventos();
        this.secaoAtiva.set('eventos');
        this.selecionarEvento(novo);
      },
      error: (err) => {
        this.salvandoEvento.set(false);
        this.mensagemErro.set(err.error?.erro ?? 'Erro ao criar evento.');
      }
    });
  }

  iniciarEdicaoEvento(evento: EventoAulaResponse): void {
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);
    this.eventoEmEdicaoId.set(evento.id);
    this.eventoEmEdicao.set(evento);
    this.secaoAtiva.set('formulario');
    this.formEvento.patchValue({
      titulo: evento.titulo,
      apresentador: evento.apresentador ?? '',
      local: evento.local,
      descricao: evento.descricao,
      dataHoraInicio: this.formatarParaDatetimeLocal(evento.dataHoraInicio),
      dataHoraFim: this.formatarParaDatetimeLocal(evento.dataHoraFim),
      toleranciaMinutosAntes: evento.toleranciaMinutosAntes ?? 15,
      toleranciaMinutosDepois: evento.toleranciaMinutosDepois ?? 30,
      capacidadeMaxima: evento.capacidadeMaxima
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  duplicarEvento(evento: EventoAulaResponse): void {
    this.mensagemErro.set(null);
    this.eventoEmEdicaoId.set(null);
    this.eventoEmEdicao.set(null);
    this.secaoAtiva.set('formulario');

    const umDiaMs = 86_400_000;
    const inicioOrig = new Date(evento.dataHoraInicio).getTime();
    const fimOrig = new Date(evento.dataHoraFim).getTime();
    const inicioNovo = Number.isNaN(inicioOrig)
      ? ''
      : this.formatarParaDatetimeLocal(new Date(inicioOrig + umDiaMs).toISOString());
    const fimNovo = Number.isNaN(fimOrig)
      ? ''
      : this.formatarParaDatetimeLocal(new Date(fimOrig + umDiaMs).toISOString());

    this.formEvento.patchValue({
      titulo: `Cópia — ${evento.titulo}`.slice(0, 150),
      apresentador: evento.apresentador ?? '',
      local: evento.local,
      descricao: evento.descricao,
      dataHoraInicio: inicioNovo,
      dataHoraFim: fimNovo,
      toleranciaMinutosAntes: evento.toleranciaMinutosAntes ?? 15,
      toleranciaMinutosDepois: evento.toleranciaMinutosDepois ?? 30,
      capacidadeMaxima: evento.capacidadeMaxima
    });
    this.mensagemSucesso.set('Dados copiados para um novo evento. Ajuste as datas e clique em Cadastrar Evento.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicao(): void {
    this.eventoEmEdicaoId.set(null);
    this.eventoEmEdicao.set(null);
    this.resetarFormularioEvento();
    this.secaoAtiva.set('eventos');
  }

  abrirJanelaTotem(evento: EventoAulaResponse): void {
    this.desligarCameraTotem();
    const url = `${window.location.origin}/totem/${evento.id}`;
    window.open(url, `totem_${evento.id}`, 'width=1360,height=860,resizable=yes,scrollbars=yes');
  }

  aoSelecionarImagemTotem(event: Event, eventoId: string): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    this.processarArquivoImagemTotem(arquivo, eventoId);
    input.value = '';
  }

  aoSoltarImagemTotem(arquivo: File, eventoId: string): void {
    this.processarArquivoImagemTotem(arquivo, eventoId);
  }

  private processarArquivoImagemTotem(arquivo: File, eventoId: string): void {
    if (!arquivo.type.startsWith('image/')) {
      this.mensagemErro.set('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
      return;
    }

    this.mensagemErro.set(null);
    const chave = `olhar_presente_totem_imagem_${eventoId}`;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;

      const salvar = (valor: string) => {
        this.imagemTotemAtual.set(valor);
        try {
          localStorage.setItem(chave, valor);
        } catch {
          // Armazenamento local cheio não impede o envio para o servidor
        }
        this.persistirVisualTotemNoServidor(
          eventoId,
          'Imagem do totem salva e sincronizada para este evento.'
        );
      };

      if (arquivo.size > 1_000_000) {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          const escala = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * escala);
          canvas.height = Math.round(img.height * escala);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            salvar(canvas.toDataURL('image/jpeg', 0.85));
          }
        };
        img.src = dataUrl;
      } else {
        salvar(dataUrl);
      }
    };
    reader.readAsDataURL(arquivo);
  }

  removerImagemTotem(eventoId: string): void {
    localStorage.removeItem(`olhar_presente_totem_imagem_${eventoId}`);
    this.imagemTotemAtual.set(null);
    this.infoImagemTotem.set(null);
    this.persistirVisualTotemNoServidor(eventoId, 'Imagem do totem removida.');
  }

  aoCarregarPreviewImagem(event: Event): void {
    const img = event.target as HTMLImageElement;
    const dataUrl = this.imagemTotemAtual();
    const kb = dataUrl ? Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024)) : null;
    const dim = `${img.naturalWidth} × ${img.naturalHeight} px`;
    this.infoImagemTotem.set(kb ? `${dim} • ~${kb} KB (recomendado: 1080 × 1920 ou 1080 × 1350 px)` : dim);
  }

  definirModoAjusteImagem(eventoId: string, modo: 'cover' | 'contain'): void {
    this.modoAjusteImagemAtual.set(modo);
    localStorage.setItem(`olhar_presente_totem_ajuste_${eventoId}`, modo);
    this.persistirVisualTotemNoServidor(eventoId);
  }

  private carregarImagemTotem(eventoId: string): void {
    const evento = this.eventos().find((e) => e.id === eventoId);
    const possuiVisualNoServidor =
      evento !== undefined &&
      (evento.totemImagemBase64 !== undefined ||
        evento.totemCorFundo !== undefined ||
        evento.totemAjusteImagem !== undefined ||
        evento.totemModoOperacao !== undefined ||
        evento.totemCooldownSegundos !== undefined);

    if (possuiVisualNoServidor) {
      const imagem = evento.totemImagemBase64 ?? null;
      const ajuste: 'cover' | 'contain' = evento.totemAjusteImagem === 'contain' ? 'contain' : 'cover';
      const cor = evento.totemCorFundo || '#0f172a';
      const modo: 'atendente' | 'autoatendimento' =
        evento.totemModoOperacao === 'autoatendimento' ? 'autoatendimento' : 'atendente';
      const cooldown =
        evento.totemCooldownSegundos === 3 || evento.totemCooldownSegundos === 6
          ? evento.totemCooldownSegundos
          : 4;

      this.imagemTotemAtual.set(imagem);
      if (!imagem) {
        this.infoImagemTotem.set(null);
      }
      this.modoAjusteImagemAtual.set(ajuste);
      this.corFundoTotemAtual.set(cor);
      this.modoOperacaoTotemAtual.set(modo);
      this.cooldownTotemAtual.set(cooldown);
      this.somTotemAtivo.set(localStorage.getItem('olhar_presente_totem_som') !== '0');
      this.espelharVisualTotemNoStorage(eventoId, imagem, ajuste, cor, modo, cooldown);
      return;
    }

    const salvo = localStorage.getItem(`olhar_presente_totem_imagem_${eventoId}`);
    this.imagemTotemAtual.set(salvo);
    if (!salvo) {
      this.infoImagemTotem.set(null);
    }
    const ajuste = localStorage.getItem(`olhar_presente_totem_ajuste_${eventoId}`);
    this.modoAjusteImagemAtual.set(ajuste === 'contain' ? 'contain' : 'cover');
    const corSalva = localStorage.getItem(`olhar_presente_totem_cor_${eventoId}`);
    this.corFundoTotemAtual.set(corSalva || '#0f172a');
    const modoSalvo = localStorage.getItem(`olhar_presente_totem_modo_${eventoId}`);
    this.modoOperacaoTotemAtual.set(modoSalvo === 'autoatendimento' ? 'autoatendimento' : 'atendente');
    this.somTotemAtivo.set(localStorage.getItem('olhar_presente_totem_som') !== '0');
    const cooldownSalvo = Number(localStorage.getItem(`olhar_presente_totem_cooldown_${eventoId}`));
    this.cooldownTotemAtual.set(cooldownSalvo === 3 || cooldownSalvo === 6 ? cooldownSalvo : 4);
  }

  definirModoOperacaoTotem(eventoId: string, modo: 'atendente' | 'autoatendimento'): void {
    this.modoOperacaoTotemAtual.set(modo);
    localStorage.setItem(`olhar_presente_totem_modo_${eventoId}`, modo);
    this.persistirVisualTotemNoServidor(eventoId);
  }

  definirSomTotem(ativo: boolean): void {
    this.somTotemAtivo.set(ativo);
    localStorage.setItem('olhar_presente_totem_som', ativo ? '1' : '0');
  }

  definirCooldownTotem(eventoId: string, segundos: number): void {
    const valor = segundos === 3 || segundos === 6 ? segundos : 4;
    this.cooldownTotemAtual.set(valor);
    localStorage.setItem(`olhar_presente_totem_cooldown_${eventoId}`, String(valor));
    this.persistirVisualTotemNoServidor(eventoId);
  }

  aplicarVisualTotemApenasNesteEvento(evento: EventoAulaResponse): void {
    const imagem = this.imagemTotemAtual();
    const ajuste = this.modoAjusteImagemAtual();
    const cor = this.corFundoTotemAtual();
    const modo = this.modoOperacaoTotemAtual();
    const cooldown = this.cooldownTotemAtual();

    this.espelharVisualTotemNoStorage(evento.id, imagem, ajuste, cor, modo, cooldown);
    localStorage.setItem('olhar_presente_totem_som', this.somTotemAtivo() ? '1' : '0');
    localStorage.setItem(`olhar_presente_totem_atualizado_${evento.id}`, String(Date.now()));

    this.persistirVisualTotemNoServidor(
      evento.id,
      `Visual do totem salvo e aplicado apenas para o evento "${evento.titulo}".`
    );
  }

  aplicarVisualTotemATodos(): void {
    const lista = this.eventos();
    if (lista.length <= 1) return;
    const confirmou = window.confirm(
      `Aplicar o visual atual do totem (banner, cor, modo e intervalo) para todos os ${lista.length} eventos cadastrados?`
    );
    if (!confirmou) return;

    const imagem = this.imagemTotemAtual();
    const ajuste = this.modoAjusteImagemAtual();
    const cor = this.corFundoTotemAtual();
    const modo = this.modoOperacaoTotemAtual();
    const cooldown = this.cooldownTotemAtual();

    for (const ev of lista) {
      this.espelharVisualTotemNoStorage(ev.id, imagem, ajuste, cor, modo, cooldown);
    }

    if (typeof this.eventosService.atualizarVisualTotemTodos !== 'function') {
      this.mensagemErro.set(null);
      this.mensagemSucesso.set(`Visual do totem aplicado a todos os ${lista.length} eventos.`);
      return;
    }

    this.eventosService
      .atualizarVisualTotemTodos({
        imagemBase64: imagem,
        ajusteImagem: ajuste,
        corFundo: cor,
        modoOperacao: modo,
        cooldownSegundos: cooldown
      })
      .subscribe({
        next: (atualizados) => {
          this.eventos.set(atualizados);
          this.mensagemErro.set(null);
          this.mensagemSucesso.set(`Visual do totem salvo e aplicado a todos os ${atualizados.length} eventos.`);
        },
        error: (err) => {
          this.mensagemErro.set(
            err.error?.erro ?? 'Não foi possível salvar o visual do totem para todos os eventos no servidor.'
          );
        }
      });
  }

  restaurarPadraoTotem(eventoId: string): void {
    this.espelharVisualTotemNoStorage(eventoId, null, 'cover', '#0f172a', 'atendente', 4);
    localStorage.setItem('olhar_presente_totem_som', '1');

    this.imagemTotemAtual.set(null);
    this.infoImagemTotem.set(null);
    this.modoAjusteImagemAtual.set('cover');
    this.corFundoTotemAtual.set('#0f172a');
    this.modoOperacaoTotemAtual.set('atendente');
    this.cooldownTotemAtual.set(4);
    this.somTotemAtivo.set(true);
    this.persistirVisualTotemNoServidor(eventoId, 'Personalização do totem restaurada para o padrão.');
  }

  aoAlterarCorFundoTotem(event: Event, eventoId: string): void {
    const input = event.target as HTMLInputElement;
    this.definirCorFundoTotem(eventoId, input.value);
  }

  definirCorFundoTotem(eventoId: string, hex: string): void {
    const cor = hex || '#0f172a';
    this.corFundoTotemAtual.set(cor);
    localStorage.setItem(`olhar_presente_totem_cor_${eventoId}`, cor);
    this.persistirVisualTotemNoServidor(eventoId);
  }

  private persistirVisualTotemNoServidor(eventoId: string, mensagemSucesso?: string): void {
    if (typeof this.eventosService.atualizarVisualTotem !== 'function') {
      if (mensagemSucesso) {
        this.mensagemErro.set(null);
        this.mensagemSucesso.set(mensagemSucesso);
      }
      return;
    }

    this.eventosService
      .atualizarVisualTotem(eventoId, {
        imagemBase64: this.imagemTotemAtual(),
        ajusteImagem: this.modoAjusteImagemAtual(),
        corFundo: this.corFundoTotemAtual(),
        modoOperacao: this.modoOperacaoTotemAtual(),
        cooldownSegundos: this.cooldownTotemAtual()
      })
      .subscribe({
        next: (atualizado) => {
          this.eventos.update((lista) =>
            lista.map((item) => (item.id === atualizado.id ? atualizado : item))
          );
          if (mensagemSucesso) {
            this.mensagemErro.set(null);
            this.mensagemSucesso.set(mensagemSucesso);
          }
        },
        error: (err) => {
          this.mensagemErro.set(
            err.error?.erro ?? 'Não foi possível sincronizar o visual do totem com o servidor.'
          );
        }
      });
  }

  private espelharVisualTotemNoStorage(
    eventoId: string,
    imagem: string | null,
    ajuste: 'cover' | 'contain',
    cor: string,
    modo: 'atendente' | 'autoatendimento',
    cooldown: number
  ): void {
    try {
      if (imagem) {
        localStorage.setItem(`olhar_presente_totem_imagem_${eventoId}`, imagem);
      } else {
        localStorage.removeItem(`olhar_presente_totem_imagem_${eventoId}`);
      }
      localStorage.setItem(`olhar_presente_totem_ajuste_${eventoId}`, ajuste);
      localStorage.setItem(`olhar_presente_totem_cor_${eventoId}`, cor);
      localStorage.setItem(`olhar_presente_totem_modo_${eventoId}`, modo);
      localStorage.setItem(`olhar_presente_totem_cooldown_${eventoId}`, String(cooldown));
    } catch {
      // Ignora estouro de quota local; a persistência principal está no servidor
    }
  }

  exportarRelatorioPdf(evento: EventoAulaResponse): void {
    this.gerandoPdf.set(true);
    this.mensagemErro.set(null);

    this.eventosService.baixarRelatorioPdf(evento.id).subscribe({
      next: (blob) => {
        this.gerandoPdf.set(false);
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `relatorio-${this.gerarSlug(evento.titulo)}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.gerandoPdf.set(false);
        this.mensagemErro.set('Não foi possível gerar o relatório em PDF deste evento.');
      }
    });
  }

  private gerarSlug(texto: string): string {
    return (
      texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50) || 'evento'
    );
  }

  async excluirEvento(evento: EventoAulaResponse): Promise<void> {
    if (evento.status !== EnumStatusEvento.Encerrado) {
      this.mensagemErro.set('Os dados do evento só podem ser excluídos após o encerramento do evento.');
      return;
    }

    const confirmou = window.confirm(
      `Tem certeza que deseja excluir o evento "${evento.titulo}"? Todas as inscrições e presenças vinculadas também serão removidas.`
    );
    if (!confirmou) return;

    this.excluindoEvento.set(true);
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);

    this.desligarCameraTotem();
    await this.signalRService.sairEDesconectar(evento.id);

    this.eventosService.excluir(evento.id).subscribe({
      next: () => {
        this.excluindoEvento.set(false);
        if (this.eventoEmEdicaoId() === evento.id) {
          this.cancelarEdicao();
        }
        if (this.eventoSelecionado()?.id === evento.id) {
          this.eventoSelecionado.set(null);
          this.inscritos.set([]);
          this.ultimoResultadoCheckIn.set(null);
        }
        this.mensagemSucesso.set(`Evento "${evento.titulo}" excluído com sucesso.`);
        this.carregarEventos();
      },
      error: (err) => {
        this.excluindoEvento.set(false);
        this.mensagemErro.set(err.error?.erro ?? 'Erro ao excluir evento.');
      }
    });
  }

  private resetarFormularioEvento(): void {
    this.formEvento.reset({
      titulo: '',
      apresentador: '',
      local: '',
      descricao: '',
      dataHoraInicio: '',
      dataHoraFim: '',
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 30,
      capacidadeMaxima: 40
    });
  }

  private formatarParaDatetimeLocal(isoDate: string): string {
    const data = new Date(isoDate);
    if (Number.isNaN(data.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`;
  }

  async selecionarEvento(evento: EventoAulaResponse): Promise<void> {
    const anterior = this.eventoSelecionado();
    if (anterior && anterior.id !== evento.id) {
      await this.signalRService.sairEDesconectar(anterior.id);
    }

    this.eventoSelecionado.set(evento);
    this.ultimoResultadoCheckIn.set(null);
    this.carregarImagemTotem(evento.id);
    this.carregarPresencas(evento.id);
    await this.signalRService.conectarEEntrarNoEvento(evento.id);
  }

  iniciarEvento(evento: EventoAulaResponse): void {
    this.eventosService.iniciar(evento.id).subscribe({
      next: () => {
        this.carregarEventos();
        if (this.eventoSelecionado()?.id === evento.id) {
          this.eventoSelecionado.set({ ...evento, status: EnumStatusEvento.EmAndamento });
        }
      },
      error: (err) => this.mensagemErro.set(err.error?.erro ?? 'Erro ao abrir portaria.')
    });
  }

  encerrarEvento(evento: EventoAulaResponse): void {
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);
    this.eventosService.encerrar(evento.id).subscribe({
      next: () => {
        this.desligarCameraTotem();
        if (this.eventoEmEdicaoId() === evento.id) {
          this.cancelarEdicao();
        }
        this.carregarEventos();
        if (this.eventoSelecionado()?.id === evento.id) {
          this.eventoSelecionado.set({ ...evento, status: EnumStatusEvento.Encerrado });
        }
      },
      error: (err) => this.mensagemErro.set(err.error?.erro ?? 'Erro ao encerrar evento.')
    });
  }

  podeReabrirEvento(evento: EventoAulaResponse): boolean {
    if (evento.status !== EnumStatusEvento.Encerrado) return false;
    return !this.prazoEventoExpirado(evento);
  }

  obterInicioJanela(evento: EventoAulaResponse): Date {
    const inicioMs = new Date(evento.dataHoraInicio).getTime();
    return new Date(inicioMs - (evento.toleranciaMinutosAntes ?? 0) * 60_000);
  }

  obterFimJanela(evento: EventoAulaResponse): Date {
    return new Date(this.obterFimJanelaMs(evento));
  }

  janelaAindaNaoAbriu(evento: EventoAulaResponse): boolean {
    const inicioMs = this.obterInicioJanela(evento).getTime();
    return !Number.isNaN(inicioMs) && this.agoraMs() < inicioMs;
  }

  prazoEventoExpirado(evento: EventoAulaResponse): boolean {
    return this.prazoEventoExpiradoEm(evento, this.agoraMs());
  }

  tempoParaAbertura(evento: EventoAulaResponse): string {
    const inicioMs = this.obterInicioJanela(evento).getTime();
    return this.formatarDuracaoMs(Math.max(0, inicioMs - this.agoraMs()));
  }

  tempoRestanteJanela(evento: EventoAulaResponse): string {
    const fimMs = this.obterFimJanelaMs(evento);
    return this.formatarDuracaoMs(Math.max(0, fimMs - this.agoraMs()));
  }

  private obterFimJanelaMs(evento: EventoAulaResponse): number {
    const fimMs = new Date(evento.dataHoraFim).getTime();
    const limitePadraoMs = Number.isNaN(fimMs)
      ? NaN
      : fimMs + (evento.toleranciaMinutosDepois ?? 0) * 60_000;
    const limiteReaberturaMs = evento.dataHoraLimiteReabertura
      ? new Date(evento.dataHoraLimiteReabertura).getTime()
      : NaN;

    if (!Number.isNaN(limiteReaberturaMs) && (Number.isNaN(limitePadraoMs) || limiteReaberturaMs > limitePadraoMs)) {
      return limiteReaberturaMs;
    }

    return limitePadraoMs;
  }

  private prazoEventoExpiradoEm(evento: EventoAulaResponse, referenciaMs: number): boolean {
    const limiteMs = this.obterFimJanelaMs(evento);
    if (Number.isNaN(limiteMs)) return false;
    return referenciaMs > limiteMs;
  }

  private formatarDuracaoMs(duracaoMs: number): string {
    const totalSegundos = Math.max(0, Math.floor(duracaoMs / 1000));
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`;
  }

  reabrirEvento(evento: EventoAulaResponse): void {
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);
    this.eventosService.reabrir(evento.id).subscribe({
      next: () => {
        this.mensagemSucesso.set('Portaria do evento reaberta com sucesso.');
        this.carregarEventos();
        if (this.eventoSelecionado()?.id === evento.id) {
          this.eventoSelecionado.set({ ...evento, status: EnumStatusEvento.EmAndamento });
        }
      },
      error: (err) => this.mensagemErro.set(err.error?.erro ?? 'Erro ao reabrir evento.')
    });
  }

  definirMinutosReabertura(minutos: number): void {
    this.minutosReaberturaTemporaria.set(minutos);
  }

  aoAlterarMinutosReabertura(event: Event): void {
    const input = event.target as HTMLInputElement;
    const valor = Number.parseInt(input.value, 10);
    this.minutosReaberturaTemporaria.set(Number.isNaN(valor) ? 0 : valor);
  }

  minutosReaberturaValido(): boolean {
    const min = this.minutosReaberturaTemporaria();
    return Number.isInteger(min) && min >= 1 && min <= 1440;
  }

  reabrirEventoTemporariamente(evento: EventoAulaResponse): void {
    if (!this.minutosReaberturaValido() || this.reabrindoTemporariamente()) return;

    const minutos = this.minutosReaberturaTemporaria();
    this.reabrindoTemporariamente.set(true);
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);

    this.eventosService.reabrirTemporariamente(evento.id, minutos).subscribe({
      next: (atualizado) => {
        this.reabrindoTemporariamente.set(false);
        localStorage.setItem(`olhar_presente_totem_atualizado_${atualizado.id}`, String(Date.now()));
        if (this.eventoSelecionado()?.id === atualizado.id) {
          this.eventoSelecionado.set(atualizado);
        }
        const limite = this.obterFimJanela(atualizado);
        const pad = (n: number) => String(n).padStart(2, '0');
        const horaLimite = `${pad(limite.getHours())}:${pad(limite.getMinutes())}`;
        this.mensagemSucesso.set(
          `Evento reaberto manualmente por ${minutos} min (até ${horaLimite}). Inscrições e check-in liberados temporariamente.`
        );
        this.carregarEventos();
      },
      error: (err) => {
        this.reabrindoTemporariamente.set(false);
        this.mensagemErro.set(err.error?.erro ?? 'Erro ao reabrir evento temporariamente.');
      }
    });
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
    const evento = this.eventoSelecionado();
    const video = this.videoRef()?.nativeElement;
    const canvas = this.canvasRef()?.nativeElement;
    if (!evento || !video || !canvas) return;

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

        this.checkInService.checkInFacial(evento.id, blob).subscribe({
          next: (res) => {
            this.validandoRosto.set(false);
            this.ultimoResultadoCheckIn.set(res);
            this.carregarPresencas(evento.id);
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
    const evento = this.eventoSelecionado();
    if (!evento || !this.documentoFallback.trim()) return;

    this.mensagemErro.set(null);
    this.checkInService
      .checkInManual(evento.id, { documentoParticipante: this.documentoFallback.trim() })
      .subscribe({
        next: (res) => {
          this.ultimoResultadoCheckIn.set(res);
          this.marcarUsuarioRecemConfirmado(res.usuarioId);
          this.documentoFallback = '';
          this.carregarPresencas(evento.id);
        },
        error: (err) => {
          this.mensagemErro.set(err.error?.erro ?? 'Falha no check-in manual.');
        }
      });
  }

  confirmarPresencaNaLista(evento: EventoAulaResponse, item: InscritoPresencaDto): void {
    if (item.presente || this.validandoDocumentoLista()) return;

    this.validandoDocumentoLista.set(item.documento);
    this.mensagemErro.set(null);

    this.checkInService
      .checkInManual(evento.id, { documentoParticipante: item.documento })
      .subscribe({
        next: (res) => {
          this.validandoDocumentoLista.set(null);
          this.ultimoResultadoCheckIn.set(res);
          this.marcarUsuarioRecemConfirmado(res.usuarioId);
          this.mensagemSucesso.set(res.mensagem);
          this.carregarPresencas(evento.id);
        },
        error: (err) => {
          this.validandoDocumentoLista.set(null);
          this.mensagemErro.set(err.error?.erro ?? 'Falha ao confirmar presença manual.');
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
    }, 12_000);
  }
}