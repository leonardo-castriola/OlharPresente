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

@Component({
  selector: 'app-painel-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DatePipe],
  template: `
    <div class="admin-container">
      <header class="topo">
        <div>
          <h2>OlharPresente — Painel do Administrador</h2>
          <span>Organizador: <strong>{{ authService.usuarioAtual()?.nomeCompleto }}</strong></span>
        </div>
        <button type="button" class="btn-sair" (click)="authService.logout()">Sair</button>
      </header>

      @if (mensagemErro()) {
        <div class="banner-erro">{{ mensagemErro() }}</div>
      }

      @if (mensagemSucesso()) {
        <div class="banner-sucesso">{{ mensagemSucesso() }}</div>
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

              <div class="linha-tripla">
                <label>
                  Tol. Antes (min)
                  <input type="number" formControlName="toleranciaMinutosAntes" />
                </label>
                <label>
                  Tol. Depois (min)
                  <input type="number" formControlName="toleranciaMinutosDepois" />
                </label>
                <label>
                  Vagas
                  <input type="number" formControlName="capacidadeMaxima" />
                </label>
              </div>

              <div class="acoes-formulario">
                <button type="submit" class="btn-primario" [disabled]="formEvento.invalid || salvandoEvento()">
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
              <p class="vazio">Nenhum evento ativo.</p>
            } @else {
              <div class="lista-eventos">
                @for (ev of eventos(); track ev.id) {
                  <div
                    class="item-evento"
                    [class.selecionado]="eventoSelecionado()?.id === ev.id"
                    (click)="selecionarEvento(ev)">
                    <div>
                      <strong>{{ ev.titulo }}</strong>
                      <p class="meta">
                        {{ ev.dataHoraInicio | date: 'dd/MM HH:mm' }} • {{ ev.local }}
                        @if (ev.apresentador) {
                          • {{ ev.apresentador }}
                        }
                      </p>
                      <span class="status-badge" [attr.data-status]="ev.status">
                        {{ obterNomeStatus(ev.status) }}
                      </span>
                    </div>

                    <div class="acoes-status" (click)="$event.stopPropagation()">
                      @if (ev.status === EnumStatusEvento.Agendado) {
                        <button type="button" class="btn-iniciar" (click)="iniciarEvento(ev)">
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
                  <span class="signalr-status" [class.online]="signalRService.conectado()">
                    {{ signalRService.conectado() ? '● Tempo Real Conectado' : '○ Desconectado' }}
                  </span>
                </div>
                <div class="acoes-evento">
                  <button
                    type="button"
                    class="btn-totem"
                    [disabled]="evento.status !== EnumStatusEvento.EmAndamento"
                    [title]="evento.status !== EnumStatusEvento.EmAndamento ? 'Abra a portaria para iniciar o totem independente' : 'Abrir totem de portaria em nova janela'"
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

                  @if (corFundoTotemAtual().toLowerCase() !== '#ffffff') {
                    <button
                      type="button"
                      class="btn-link"
                      (click)="definirCorFundoTotem(evento.id, '#ffffff')">
                      Padrão
                    </button>
                  }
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
                    <span>
                      Evento <strong>encerrado</strong> (prazo de validação de presença expirado).
                      Você pode baixar o <strong>Relatório PDF</strong> final ou, se desejar, excluir permanentemente os dados deste evento.
                    </span>
                  }
                </div>
              } @else if (evento.status !== EnumStatusEvento.EmAndamento) {
                <div class="aviso-portaria">
                  Clique em <strong>Abrir Portaria</strong> neste evento para liberar o check-in facial e manual.
                </div>
              } @else {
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
                      <p class="meta">Use caso a câmera falhe ou o aluno não tenha biometria.</p>
                      <div class="linha-fallback">
                        <input
                          type="text"
                          [(ngModel)]="documentoFallback"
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
                <p class="vazio">Nenhum participante inscrito neste evento ainda.</p>
              } @else {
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
              }
            </div>
          } @else {
            <div class="card vazio-selecao">
              <p>Selecione um evento à esquerda para abrir o terminal de portaria e acompanhar as presenças.</p>
            </div>
          }
        </section>
      </div>
    </div>
  `,
  styles: [`
    .admin-container { max-width: 1280px; margin: 0 auto; padding: 1.5rem; font-family: system-ui, sans-serif; color: #1e293b; box-sizing: border-box; }
    .admin-container *, .admin-container *::before, .admin-container *::after { box-sizing: border-box; }
    .topo { display: flex; justify-content: space-between; align-items: center; padding-bottom: 1rem; border-bottom: 1px solid #e2e8f0; margin-bottom: 1.5rem; }
    .topo h2 { margin: 0 0 0.25rem; color: #0f172a; }
    .grade-admin { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    @media (max-width: 980px) { .grade-admin { grid-template-columns: 1fr; } }
    .coluna-eventos, .coluna-operacao { display: flex; flex-direction: column; gap: 1.5rem; min-width: 0; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1.25rem; box-shadow: 0 1px 3px rgba(0,0,0,0.05); min-width: 0; overflow: hidden; }
    .card h3 { margin-top: 0; font-size: 1.1rem; color: #0f172a; }
    .formulario { display: flex; flex-direction: column; gap: 0.75rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem; font-weight: 600; color: #475569; min-width: 0; }
    .label-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .contador { font-size: 0.72rem; font-weight: 500; color: #64748b; }
    .contador.excedido { color: #dc2626; font-weight: 700; }
    .aviso-limite { font-size: 0.74rem; font-weight: 500; color: #dc2626; }
    input, textarea { width: 100%; min-width: 0; padding: 0.55rem 0.65rem; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.875rem; font-family: inherit; }
    textarea { resize: vertical; }
    .campo-invalido { border-color: #dc2626; background: #fef2f2; }
    .linha-dupla { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
    .linha-tripla { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; }
    .btn-primario { background: #2563eb; color: #fff; border: none; padding: 0.65rem 1rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-primario:disabled { background: #94a3b8; cursor: not-allowed; }
    .btn-secundario { background: #334155; color: #fff; border: none; padding: 0.55rem 0.9rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .btn-sair { background: transparent; border: 1px solid #cbd5e1; padding: 0.45rem 0.9rem; border-radius: 6px; cursor: pointer; }
    .btn-link { background: none; border: none; color: #2563eb; font-weight: 600; cursor: pointer; }
    .lista-eventos { display: flex; flex-direction: column; gap: 0.65rem; }
    .item-evento { display: flex; justify-content: space-between; align-items: center; padding: 0.85rem; border: 1px solid #e2e8f0; border-radius: 8px; cursor: pointer; transition: 0.15s; }
    .item-evento.selecionado { border-color: #2563eb; background: #eff6ff; }
    .meta { margin: 0.2rem 0; font-size: 0.78rem; color: #64748b; }
    .status-badge { display: inline-block; font-size: 0.72rem; font-weight: 700; padding: 0.15rem 0.45rem; border-radius: 4px; background: #e2e8f0; color: #334155; }
    .status-badge[data-status="2"] { background: #dcfce7; color: #166534; }
    .btn-iniciar { background: #16a34a; color: #fff; border: none; padding: 0.4rem 0.65rem; border-radius: 5px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .btn-encerrar { background: #dc2626; color: #fff; border: none; padding: 0.4rem 0.65rem; border-radius: 5px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .btn-reabrir { background: #d97706; color: #fff; border: none; padding: 0.45rem 0.75rem; border-radius: 5px; font-size: 0.78rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-reabrir:hover { background: #b45309; }
    .aviso-encerrado { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .topo-operacao { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .acoes-formulario { display: flex; gap: 0.5rem; }
    .acoes-formulario .btn-primario { flex: 1; }
    .btn-cancelar { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; padding: 0.65rem 0.9rem; border-radius: 6px; font-weight: 600; cursor: pointer; }
    .acoes-evento { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-totem { background: #0f172a; color: #fff; border: 1px solid #0f172a; padding: 0.45rem 0.85rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-totem:hover:not(:disabled) { background: #1e293b; }
    .btn-imagem { background: #f8fafc; color: #334155; border: 1px solid #cbd5e1; padding: 0.45rem 0.8rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-imagem:hover { background: #e2e8f0; }
    .painel-banner-totem { display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 0.7rem 0.85rem; margin-bottom: 1rem; }
    .thumb-banner { width: 42px; height: 58px; object-fit: cover; border-radius: 5px; border: 1px solid #cbd5e1; background: #0f172a; }
    .banner-info { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.84rem; }
    .banner-acoes { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .grupo-ajuste { display: inline-flex; background: #e2e8f0; border-radius: 6px; padding: 2px; gap: 2px; }
    .grupo-ajuste button { border: none; background: transparent; color: #475569; padding: 0.35rem 0.6rem; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .grupo-ajuste button.ativo { background: #fff; color: #0f172a; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
    .painel-cor-totem { display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 0.65rem 0.85rem; margin-bottom: 1rem; }
    .cor-cabecalho { display: flex; flex-direction: column; gap: 0.1rem; font-size: 0.84rem; }
    .cor-controles { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .seletor-cor { flex-direction: row; align-items: center; gap: 0.45rem; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 0.25rem 0.5rem; cursor: pointer; }
    .seletor-cor input[type="color"] { width: 24px; height: 24px; padding: 0; border: none; background: transparent; cursor: pointer; }
    .codigo-cor { font-family: ui-monospace, monospace; font-size: 0.78rem; color: #334155; }
    .paleta-cores { display: flex; align-items: center; gap: 0.35rem; }
    .swatch-cor { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #cbd5e1; padding: 0; cursor: pointer; transition: transform 0.12s; }
    .swatch-cor:hover { transform: scale(1.12); }
    .swatch-cor.ativa { border-color: #2563eb; box-shadow: 0 0 0 2px #bfdbfe; }
    .btn-pdf { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; padding: 0.45rem 0.8rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-pdf:hover:not(:disabled) { background: #dcfce7; }
    .btn-editar { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 0.45rem 0.8rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-editar:hover:not(:disabled) { background: #dbeafe; }
    .btn-excluir { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.45rem 0.8rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .btn-excluir:hover:not(:disabled) { background: #fee2e2; }
    .btn-totem:disabled, .btn-pdf:disabled, .btn-editar:disabled, .btn-excluir:disabled { opacity: 0.55; cursor: not-allowed; }
    .banner-sucesso { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 0.85rem; border-radius: 8px; margin-bottom: 1rem; font-weight: 500; }
    .signalr-status { font-size: 0.78rem; font-weight: 600; color: #94a3b8; }
    .signalr-status.online { color: #16a34a; }
    .grade-totem { display: grid; grid-template-columns: 1.1fr 1fr; gap: 1.25rem; }
    @media (max-width: 720px) { .grade-totem { grid-template-columns: 1fr; } }
    .box-camera { background: #0f172a; border-radius: 8px; overflow: hidden; min-height: 240px; display: flex; flex-direction: column; justify-content: center; }
    video { width: 100%; height: 240px; object-fit: cover; transform: scaleX(-1); }
    .placeholder-totem { display: flex; justify-content: center; align-items: center; height: 240px; }
    .controles-totem { display: flex; gap: 0.5rem; padding: 0.65rem; background: #1e293b; }
    .btn-capturar { flex: 1; background: #16a34a; color: #fff; border: none; padding: 0.6rem; border-radius: 6px; font-weight: 700; cursor: pointer; }
    .card-confirmado { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; padding: 0.85rem; border-radius: 8px; margin-bottom: 1rem; }
    .card-aviso { background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; padding: 0.85rem; border-radius: 8px; margin-bottom: 1rem; }
    .fallback-form { background: #f8fafc; padding: 0.85rem; border-radius: 8px; border: 1px solid #e2e8f0; }
    .fallback-form h4 { margin: 0 0 0.25rem; font-size: 0.9rem; }
    .linha-fallback { display: flex; gap: 0.5rem; margin-top: 0.6rem; }
    .linha-fallback input { flex: 1; }
    .tabela-presenca { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .tabela-presenca th, .tabela-presenca td { text-align: left; padding: 0.65rem 0.5rem; border-bottom: 1px solid #e2e8f0; }
    .linha-presente { background: #f0fdf4; }
    .tag-presente { background: #dcfce7; color: #166534; font-weight: 700; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; }
    .tag-ausente { background: #f1f5f9; color: #64748b; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; }
    .banner-erro { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 0.85rem; border-radius: 8px; margin-bottom: 1rem; }
    .aviso-portaria { background: #eff6ff; color: #1e40af; padding: 1rem; border-radius: 8px; font-size: 0.9rem; }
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

  protected readonly EnumStatusEvento = EnumStatusEvento;
  readonly eventos = signal<EventoAulaResponse[]>([]);
  readonly eventoSelecionado = signal<EventoAulaResponse | null>(null);
  readonly eventoEmEdicaoId = signal<string | null>(null);
  readonly inscritos = signal<InscritoPresencaDto[]>([]);
  readonly salvandoEvento = signal(false);
  readonly excluindoEvento = signal(false);
  readonly gerandoPdf = signal(false);
  readonly cameraTotemAtiva = signal(false);
  readonly validandoRosto = signal(false);
  readonly ultimoResultadoCheckIn = signal<CheckInResponse | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly mensagemSucesso = signal<string | null>(null);
  readonly imagemTotemAtual = signal<string | null>(null);
  readonly infoImagemTotem = signal<string | null>(null);
  readonly modoAjusteImagemAtual = signal<'cover' | 'contain'>('cover');
  readonly corFundoTotemAtual = signal<string>('#ffffff');

  readonly coresSugeridas = [
    { nome: 'Branco', hex: '#ffffff' },
    { nome: 'Cinza Suave', hex: '#f1f5f9' },
    { nome: 'Azul Noite', hex: '#0f172a' },
    { nome: 'Azul Royal', hex: '#1e3a8a' },
    { nome: 'Esmeralda', hex: '#064e3b' },
    { nome: 'Vinho', hex: '#4c0519' }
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
  }

  async ngOnDestroy(): Promise<void> {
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
      next: (lista) => this.eventos.set(lista)
    });
  }

  salvarEvento(): void {
    if (this.formEvento.invalid) return;
    this.salvandoEvento.set(true);
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);

    const bruto = this.formEvento.getRawValue();
    const payload = {
      ...bruto,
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
    this.corFundoTotemAtual.set(corSalva || '#ffffff');
  }

  aoAlterarCorFundoTotem(event: Event, eventoId: string): void {
    const input = event.target as HTMLInputElement;
    this.definirCorFundoTotem(eventoId, input.value);
  }

  definirCorFundoTotem(eventoId: string, hex: string): void {
    const cor = hex || '#ffffff';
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
    const fimMs = new Date(evento.dataHoraFim).getTime();
    if (Number.isNaN(fimMs)) return false;
    const limiteMs = fimMs + (evento.toleranciaMinutosDepois ?? 0) * 60_000;
    return Date.now() <= limiteMs;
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