import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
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

@Component({
  selector: 'app-painel-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DatePipe, BotaoTemaComponent],
  template: `
    <div class="admin-container">
      <header class="topo">
        <div>
          <h2>OlharPresente — Painel do Administrador</h2>
          <span>Organizador: <strong>{{ authService.usuarioAtual()?.nomeCompleto }}</strong></span>
        </div>
        <div class="acoes-topo">
          <app-botao-tema />
          <button type="button" class="btn-sair" (click)="authService.logout()">Sair</button>
        </div>
      </header>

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

      <div class="grade-admin">
        <!-- COLUNA ESQUERDA: CRIAR/EDITAR EVENTO E LISTAR -->
        <section class="coluna-eventos">
          <div class="card">
            <h3>{{ eventoEmEdicaoId() ? 'Editar Evento ou Aula' : 'Novo Evento ou Aula' }}</h3>
            <form [formGroup]="formEvento" (ngSubmit)="salvarEvento()" class="formulario">
              <label>
                <span class="label-topo">
                  <span>Título</span>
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
                  <span>Apresentador / Palestrante</span>
                  <span class="contador" [class.excedido]="formEvento.controls.apresentador.value.length > 150">
                    {{ formEvento.controls.apresentador.value.length }} / 150
                  </span>
                </span>
                <input
                  type="text"
                  formControlName="apresentador"
                  [class.campo-invalido]="formEvento.controls.apresentador.hasError('maxlength')"
                  placeholder="Ex: Prof. João Silva" />
                @if (formEvento.controls.apresentador.hasError('maxlength')) {
                  <span class="aviso-limite">Limite máximo de 150 caracteres excedido.</span>
                }
              </label>

              <label>
                <span class="label-topo">
                  <span>Local</span>
                  <span class="contador" [class.excedido]="formEvento.controls.local.value.length > 150">
                    {{ formEvento.controls.local.value.length }} / 150
                  </span>
                </span>
                <input
                  type="text"
                  formControlName="local"
                  [class.campo-invalido]="formEvento.controls.local.hasError('maxlength')"
                  placeholder="Ex: Sala 04 / Auditório" />
                @if (formEvento.controls.local.hasError('maxlength')) {
                  <span class="aviso-limite">Limite máximo de 150 caracteres excedido.</span>
                }
              </label>

              <label>
                <span class="label-topo">
                  <span>Descrição (máx. 1000 caracteres)</span>
                  <span class="contador" [class.excedido]="formEvento.controls.descricao.value.length > 1000">
                    {{ formEvento.controls.descricao.value.length }} / 1000
                  </span>
                </span>
                <textarea
                  rows="3"
                  formControlName="descricao"
                  [class.campo-invalido]="formEvento.controls.descricao.hasError('maxlength')"
                  placeholder="Resumo da aula ou evento"></textarea>
                @if (formEvento.controls.descricao.hasError('maxlength')) {
                  <span class="aviso-limite">
                    Limite máximo de 1000 caracteres excedido (remova {{ formEvento.controls.descricao.value.length - 1000 }} caracteres).
                  </span>
                }
              </label>

              <div class="linha-dupla">
                <label>
                  Início
                  <input type="datetime-local" formControlName="dataHoraInicio" />
                </label>
                <label>
                  Término
                  <input type="datetime-local" formControlName="dataHoraFim" />
                </label>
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
                  Vagas
                  <input
                    type="number"
                    min="1"
                    step="1"
                    formControlName="capacidadeMaxima"
                    [class.campo-invalido]="formEvento.controls.capacidadeMaxima.invalid || vagasAbaixoDosInscritos()" />
                </label>
              </div>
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
              @if (resumoJanelaFormulario(); as resumoJanela) {
                <p class="meta">{{ resumoJanela }}</p>
              }

              <div class="acoes-formulario">
                <button
                  type="submit"
                  class="btn-primario"
                  [disabled]="formEvento.invalid || terminoAntesDoInicio() || vagasAbaixoDosInscritos() || salvandoEvento()">
                  @if (eventoEmEdicaoId()) {
                    {{ salvandoEvento() ? 'Salvando...' : 'Salvar Alterações' }}
                  } @else {
                    {{ salvandoEvento() ? 'Criando...' : 'Cadastrar Evento' }}
                  }
                </button>
                @if (eventoEmEdicaoId()) {
                  <button type="button" class="btn-cancelar" (click)="cancelarEdicao()">
                    Cancelar
                  </button>
                }
              </div>
            </form>
          </div>

          <div class="card">
            <h3>Eventos Cadastrados</h3>
            @if (eventos().length === 0) {
              <div class="estado-vazio"><p>Nenhum evento cadastrado ainda. Use o formulário acima para criar o primeiro.</p></div>
            } @else {
              <div class="lista-eventos">
                @for (ev of eventos(); track ev.id) {
                  <div
                    class="item-evento"
                    tabindex="0"
                    role="button"
                    [attr.aria-pressed]="eventoSelecionado()?.id === ev.id"
                    [class.selecionado]="eventoSelecionado()?.id === ev.id"
                    (click)="selecionarEvento(ev)"
                    (keydown.enter)="selecionarEvento(ev)"
                    (keydown.space)="$event.preventDefault(); selecionarEvento(ev)">
                    <div>
                      <strong>{{ ev.titulo }}</strong>
                      <p class="meta">
                        {{ ev.dataHoraInicio | date: 'dd/MM HH:mm' }} às {{ ev.dataHoraFim | date: 'HH:mm' }} • {{ ev.local }}
                        @if (ev.apresentador) {
                          • {{ ev.apresentador }}
                        }
                      </p>
                      <p class="meta">
                        {{ ev.totalInscritos }} / {{ ev.capacidadeMaxima }} vagas •
                        Tol. -{{ ev.toleranciaMinutosAntes }}/+{{ ev.toleranciaMinutosDepois }} min
                      </p>
                      <span class="status-badge" [attr.data-status]="ev.status">
                        {{ obterNomeStatus(ev.status) }}
                      </span>
                    </div>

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
                          (click)="selecionarEvento(ev)">
                          Reabrir +Tempo
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </section>

        <!-- COLUNA DIREITA: MODO TOTEM + LISTA DE PRESENÇA EM TEMPO REAL -->
        <section class="coluna-operacao">
          @if (eventoSelecionado(); as evento) {
            <div class="card">
              <div class="topo-operacao">
                <div>
                  <h3>Portaria & Totem: {{ evento.titulo }}</h3>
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
                    class="btn-excluir"
                    [disabled]="excluindoEvento() || evento.status !== EnumStatusEvento.Encerrado"
                    [title]="evento.status !== EnumStatusEvento.Encerrado ? 'Os dados só podem ser excluídos após encerrar o evento' : 'Excluir permanentemente os dados deste evento'"
                    (click)="excluirEvento(evento)">
                    {{ excluindoEvento() ? 'Excluindo...' : 'Excluir Evento' }}
                  </button>
                </div>
              </div>

              <!-- GERENCIAMENTO DA IMAGEM DO TOTEM (APENAS NO PAINEL ADMIN) -->
              <div class="painel-banner-totem">
                <input
                  #inputBannerTotem
                  type="file"
                  accept="image/*"
                  hidden
                  (change)="aoSelecionarImagemTotem($event, evento.id)" />

                @if (imagemTotemAtual(); as imgUrl) {
                  <img
                    class="thumb-banner"
                    [src]="imgUrl"
                    alt="Prévia da imagem do totem"
                    (load)="aoCarregarPreviewImagem($event)" />
                }

                <div class="banner-info">
                  <strong>Imagem Lateral do Totem</strong>
                  <span class="meta">
                    @if (infoImagemTotem()) {
                      {{ infoImagemTotem() }}
                    } @else {
                      Nenhuma imagem • Recomendado: 1080 × 1920 px (9:16 Story) ou 1080 × 1350 px (4:5)
                    }
                  </span>
                </div>

                <div class="banner-acoes">
                  @if (imagemTotemAtual()) {
                    <div class="grupo-ajuste" role="group" aria-label="Modo de exibição da imagem">
                      <button
                        type="button"
                        [class.ativo]="modoAjusteImagemAtual() === 'cover'"
                        title="Preenche toda a altura lateral sem faixas"
                        (click)="definirModoAjusteImagem(evento.id, 'cover')">
                        Preencher
                      </button>
                      <button
                        type="button"
                        [class.ativo]="modoAjusteImagemAtual() === 'contain'"
                        title="Exibe a imagem inteira sem cortes"
                        (click)="definirModoAjusteImagem(evento.id, 'contain')">
                        Ajustar
                      </button>
                    </div>
                  }
                  <button type="button" class="btn-imagem" (click)="inputBannerTotem.click()">
                    {{ imagemTotemAtual() ? 'Trocar Imagem' : 'Carregar Imagem' }}
                  </button>
                  @if (imagemTotemAtual()) {
                    <button type="button" class="btn-excluir" (click)="removerImagemTotem(evento.id)">
                      Remover
                    </button>
                  }
                </div>
              </div>

              <!-- COR DE FUNDO DO TOTEM (APENAS NO PAINEL ADMIN) -->
              <div class="painel-cor-totem">
                <div class="cor-cabecalho">
                  <strong>Cor de Fundo do Totem</strong>
                  <span class="meta">Contraste dos textos ajustado automaticamente</span>
                </div>

                <div class="cor-controles">
                  <label class="seletor-cor" title="Escolher cor personalizada">
                    <input
                      type="color"
                      [value]="corFundoTotemAtual()"
                      (input)="aoAlterarCorFundoTotem($event, evento.id)" />
                    <span class="codigo-cor">{{ corFundoTotemAtual().toUpperCase() }}</span>
                  </label>

                  <div class="paleta-cores">
                    @for (cor of coresSugeridas; track cor.hex) {
                      <button
                        type="button"
                        class="swatch-cor"
                        [style.background-color]="cor.hex"
                        [class.ativa]="corFundoTotemAtual().toLowerCase() === cor.hex.toLowerCase()"
                        [title]="cor.nome + ' (' + cor.hex + ')'"
                        (click)="definirCorFundoTotem(evento.id, cor.hex)">
                      </button>
                    }
                  </div>

                  @if (corFundoTotemAtual().toLowerCase() !== '#0f172a') {
                    <button
                      type="button"
                      class="btn-link"
                      (click)="definirCorFundoTotem(evento.id, '#0f172a')">
                      Padrão
                    </button>
                  }
                </div>
              </div>

              <!-- MODO DE OPERAÇÃO DO TOTEM (ATENDENTE VS AUTOATENDIMENTO) -->
              <div class="painel-cor-totem">
                <div class="cor-cabecalho">
                  <strong>Modo da Janela do Totem</strong>
                  <span class="meta">
                    {{ modoOperacaoTotemAtual() === 'autoatendimento'
                      ? 'Autoatendimento: captura automática por aproximação, exibe as 10 últimas presenças e orienta sem biometria ao atendente'
                      : 'Atendente: exibe câmera manual, fallback por documento e lista completa de presenças' }}
                  </span>
                </div>
                <div class="grupo-ajuste" role="group" aria-label="Modo de operação do totem">
                  <button
                    type="button"
                    [class.ativo]="modoOperacaoTotemAtual() === 'atendente'"
                    (click)="definirModoOperacaoTotem(evento.id, 'atendente')">
                    Atendente
                  </button>
                  <button
                    type="button"
                    [class.ativo]="modoOperacaoTotemAtual() === 'autoatendimento'"
                    (click)="definirModoOperacaoTotem(evento.id, 'autoatendimento')">
                    Autoatendimento
                  </button>
                </div>
              </div>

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
                <div class="aviso-portaria">
                  Clique em <strong>Abrir Portaria</strong> neste evento para liberar o check-in facial e manual.
                </div>
              } @else if (prazoEventoExpirado(evento)) {
                <div class="aviso-portaria">
                  O prazo limite para validação de presença deste evento já expirou (tolerância de {{ evento.toleranciaMinutosDepois }} min após o término). O evento está sendo encerrado automaticamente.
                </div>
              } @else {
                @if (janelaAindaNaoAbriu(evento)) {
                  <div class="aviso-portaria" style="margin-bottom: 1rem;">
                    <strong>Check-in ainda não liberado.</strong>
                    A janela abre em <strong>{{ tempoParaAbertura(evento) }}</strong>
                    (a partir de {{ obterInicioJanela(evento) | date: 'dd/MM/yyyy HH:mm' }} — {{ evento.toleranciaMinutosAntes }} min antes do início).
                  </div>
                } @else {
                  <div class="aviso-portaria" style="margin-bottom: 1rem;">
                    <strong>Janela de check-in aberta.</strong>
                    Encerra em <strong>{{ tempoRestanteJanela(evento) }}</strong>
                    (limite às {{ obterFimJanela(evento) | date: 'dd/MM/yyyy HH:mm' }}).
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
            </div>

            <!-- LISTA DE INSCRITOS E PRESENTES -->
            <div class="card">
              <div class="topo-operacao">
                <h3>Lista de Presença ({{ totalPresentes() }} / {{ inscritos().length }} presentes)</h3>
                <button type="button" class="btn-link" (click)="carregarPresencas(evento.id)">
                  Recarregar
                </button>
              </div>

              @if (inscritos().length === 0) {
                <div class="estado-vazio"><p>Nenhum participante inscrito neste evento ainda.</p></div>
              } @else {
                <div class="tabela-wrapper">
                  <table class="tabela-presenca">
                    <thead>
                      <tr>
                        <th>Participante</th>
                        <th>Documento</th>
                        <th>Status</th>
                        <th>Método</th>
                        <th>Horário</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (item of inscritos(); track item.inscricaoId) {
                        <tr [class.linha-presente]="item.presente">
                          <td><strong>{{ item.nomeCompleto }}</strong></td>
                          <td>{{ item.documento }}</td>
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
                </div>
              }
            </div>
          } @else {
            <div class="card">
              <div class="estado-vazio">
                <p>Selecione um evento à esquerda para abrir o terminal de portaria e acompanhar as presenças em tempo real.</p>
              </div>
            </div>
          }
        </section>
      </div>
    </div>
  `,
  styles: [`
    .admin-container { max-width: 1320px; margin: 0 auto; padding: 1.5rem; }
    .topo { display: flex; justify-content: space-between; align-items: center; padding-bottom: 1rem; border-bottom: 1px solid var(--cor-borda); margin-bottom: 1.5rem; }
    .topo h2 { margin: 0 0 0.25rem; color: var(--cor-texto-principal); }
    .grade-admin { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    @media (max-width: 980px) { .grade-admin { grid-template-columns: 1fr; } }
    .coluna-eventos, .coluna-operacao { display: flex; flex-direction: column; gap: 1.5rem; min-width: 0; }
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
    .lista-eventos { display: flex; flex-direction: column; gap: 0.65rem; }
    .item-evento { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.85rem; border: 1px solid var(--cor-borda); border-radius: var(--raio-md); cursor: pointer; background: var(--cor-superficie); transition: border-color var(--transicao-rapida), background-color var(--transicao-rapida); }
    .item-evento:hover { border-color: var(--cor-primaria-borda); background: var(--cor-superficie-suave); }
    .item-evento.selecionado { border-color: var(--cor-primaria); background: var(--cor-primaria-suave); }
    .meta { margin: 0.2rem 0; font-size: 0.8rem; color: var(--cor-texto-suave); }
    .status-badge { display: inline-block; font-size: 0.72rem; font-weight: 700; padding: 0.18rem 0.5rem; border-radius: var(--raio-pill); background: var(--cor-superficie-elevada); color: var(--cor-texto-secundario); }
    .status-badge[data-status="2"] { background: #dcfce7; color: var(--cor-sucesso-hover); }
    .btn-iniciar { background: var(--cor-sucesso); color: #fff; border: none; padding: 0.42rem 0.7rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .btn-iniciar:hover:not(:disabled) { background: var(--cor-sucesso-hover); }
    .btn-encerrar { background: var(--cor-erro); color: #fff; border: none; padding: 0.42rem 0.7rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .btn-encerrar:hover:not(:disabled) { background: var(--cor-erro-hover); }
    .btn-reabrir { background: var(--cor-aviso); color: #fff; border: none; padding: 0.48rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-reabrir:hover:not(:disabled) { background: var(--cor-aviso-hover); }
    .aviso-encerrado { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .topo-operacao { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .acoes-formulario { display: flex; gap: 0.5rem; }
    .acoes-formulario .btn-primario { flex: 1; }
    .btn-cancelar { background: var(--cor-superficie-elevada); color: var(--cor-texto-corpo); border: 1px solid var(--cor-borda-forte); padding: 0.65rem 0.9rem; border-radius: var(--raio-sm); font-weight: 600; cursor: pointer; }
    .acoes-evento { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-totem { background: var(--cor-escuro-fundo); color: #fff; border: 1px solid var(--cor-escuro-fundo); padding: 0.48rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-totem:hover:not(:disabled) { background: var(--cor-escuro-superficie); }
    .btn-imagem { background: var(--cor-superficie-suave); color: var(--cor-texto-corpo); border: 1px solid var(--cor-borda-forte); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-imagem:hover:not(:disabled) { background: var(--cor-superficie-elevada); }
    .painel-banner-totem, .painel-cor-totem { display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap; background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.7rem 0.85rem; margin-bottom: 1rem; }
    .thumb-banner { width: 42px; height: 58px; object-fit: cover; border-radius: 5px; border: 1px solid var(--cor-borda-forte); background: var(--cor-escuro-fundo); }
    .banner-info, .cor-cabecalho { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.84rem; }
    .banner-acoes, .cor-controles { display: flex; gap: 0.55rem; flex-wrap: wrap; align-items: center; }
    .grupo-ajuste { display: inline-flex; background: var(--cor-superficie-elevada); border-radius: var(--raio-sm); padding: 2px; gap: 2px; }
    .grupo-ajuste button { border: none; background: transparent; color: var(--cor-texto-secundario); padding: 0.35rem 0.65rem; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .grupo-ajuste button.ativo { background: var(--cor-superficie); color: var(--cor-texto-principal); box-shadow: var(--sombra-card); }
    .seletor-cor { flex-direction: row; align-items: center; gap: 0.45rem; background: var(--cor-superficie); border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); padding: 0.25rem 0.5rem; cursor: pointer; }
    .seletor-cor input[type="color"] { width: 24px; height: 24px; padding: 0; border: none; background: transparent; cursor: pointer; }
    .codigo-cor { font-family: var(--fonte-mono); font-size: 0.78rem; color: var(--cor-texto-corpo); }
    .paleta-cores { display: flex; align-items: center; gap: 0.35rem; }
    .swatch-cor { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--cor-borda-forte); padding: 0; cursor: pointer; }
    .swatch-cor:hover { transform: scale(1.12); }
    .swatch-cor.ativa { border-color: var(--cor-primaria); box-shadow: 0 0 0 2px var(--cor-primaria-borda); }
    .btn-pdf { background: var(--cor-sucesso-fundo); color: var(--cor-sucesso); border: 1px solid var(--cor-sucesso-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-pdf:hover:not(:disabled) { background: #dcfce7; }
    .btn-editar { background: var(--cor-primaria-suave); color: var(--cor-primaria-hover); border: 1px solid var(--cor-primaria-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-editar:hover:not(:disabled) { background: #dbeafe; }
    .btn-excluir { background: var(--cor-erro-fundo); color: var(--cor-erro-hover); border: 1px solid var(--cor-erro-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-excluir:hover:not(:disabled) { background: #fee2e2; }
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
  private sincronizacaoExpiracaoPendente = false;

  protected readonly EnumStatusEvento = EnumStatusEvento;
  readonly agoraMs = signal(Date.now());
  readonly eventos = signal<EventoAulaResponse[]>([]);
  readonly eventoSelecionado = signal<EventoAulaResponse | null>(null);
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
  readonly ultimoResultadoCheckIn = signal<CheckInResponse | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly mensagemSucesso = signal<string | null>(null);
  readonly imagemTotemAtual = signal<string | null>(null);
  readonly infoImagemTotem = signal<string | null>(null);
  readonly modoAjusteImagemAtual = signal<'cover' | 'contain'>('cover');
  readonly corFundoTotemAtual = signal<string>('#0f172a');
  readonly modoOperacaoTotemAtual = signal<'atendente' | 'autoatendimento'>('atendente');

  readonly coresSugeridas = [
    { nome: 'Azul Noite (Padrão)', hex: '#0f172a' },
    { nome: 'Ardósia Escuro', hex: '#1e293b' },
    { nome: 'Azul Royal', hex: '#1e3a8a' },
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
    this.desligarCameraTotem();
    const atual = this.eventoSelecionado();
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

  cancelarEdicao(): void {
    this.eventoEmEdicaoId.set(null);
    this.eventoEmEdicao.set(null);
    this.resetarFormularioEvento();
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

    if (!arquivo.type.startsWith('image/')) {
      this.mensagemErro.set('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
      input.value = '';
      return;
    }

    this.mensagemErro.set(null);
    const chave = `olhar_presente_totem_imagem_${eventoId}`;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;

      const salvar = (valor: string) => {
        try {
          localStorage.setItem(chave, valor);
          this.imagemTotemAtual.set(valor);
          this.mensagemSucesso.set('Imagem do totem atualizada para este evento.');
        } catch {
          this.mensagemErro.set('Imagem muito grande para armazenamento local. Tente um arquivo menor.');
        }
      };

      if (arquivo.size > 2_000_000) {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1920;
          const escala = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * escala);
          canvas.height = Math.round(img.height * escala);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            salvar(canvas.toDataURL('image/jpeg', 0.9));
          }
        };
        img.src = dataUrl;
      } else {
        salvar(dataUrl);
      }
      input.value = '';
    };
    reader.readAsDataURL(arquivo);
  }

  removerImagemTotem(eventoId: string): void {
    localStorage.removeItem(`olhar_presente_totem_imagem_${eventoId}`);
    this.imagemTotemAtual.set(null);
    this.infoImagemTotem.set(null);
    this.mensagemSucesso.set('Imagem do totem removida.');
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
  }

  private carregarImagemTotem(eventoId: string): void {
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
  }

  definirModoOperacaoTotem(eventoId: string, modo: 'atendente' | 'autoatendimento'): void {
    this.modoOperacaoTotemAtual.set(modo);
    localStorage.setItem(`olhar_presente_totem_modo_${eventoId}`, modo);
  }

  aoAlterarCorFundoTotem(event: Event, eventoId: string): void {
    const input = event.target as HTMLInputElement;
    this.definirCorFundoTotem(eventoId, input.value);
  }

  definirCorFundoTotem(eventoId: string, hex: string): void {
    const cor = hex || '#0f172a';
    this.corFundoTotemAtual.set(cor);
    localStorage.setItem(`olhar_presente_totem_cor_${eventoId}`, cor);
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
          this.documentoFallback = '';
          this.carregarPresencas(evento.id);
        },
        error: (err) => {
          this.mensagemErro.set(err.error?.erro ?? 'Falha no check-in manual.');
        }
      });
  }
}