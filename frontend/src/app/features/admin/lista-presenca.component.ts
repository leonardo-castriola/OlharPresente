import {
  Component,
  computed,
  effect,
  input,
  output,
  signal
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InscritoPresencaDto } from '../../core/models/evento.model';

export type FiltroPresenca = 'todos' | 'presentes' | 'aguardando' | 'facial' | 'manual';
export type OrdenacaoPresenca = 'recentes' | 'alfabetica' | 'aguardando';

@Component({
  selector: 'app-lista-presenca',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <div class="card card-presenca">
      <!-- CABEÇALHO -->
      <div class="lp-topo">
        <div class="lp-titulo-bloco">
          <h3>Lista de Presença</h3>
          <p class="lp-subtitulo">
            <span>{{ tituloEvento() }}</span>
            <span class="lp-sep">•</span>
            <span class="lp-realtime" [class.online]="conectadoTempoReal()">
              {{ conectadoTempoReal() ? '● Tempo Real Conectado' : '○ Desconectado' }}
            </span>
          </p>
        </div>

        <div class="lp-acoes-topo">
          <button
            type="button"
            class="lp-btn lp-btn-lgpd"
            [class.ativo]="ocultarDocumentos()"
            [attr.aria-pressed]="ocultarDocumentos()"
            (click)="alternarOcultarDocumentos()">
            @if (ocultarDocumentos()) {
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
              <span>CPFs Ocultos</span>
            } @else {
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              <span>Ocultar CPFs</span>
            }
          </button>

          <button
            type="button"
            class="lp-btn lp-btn-csv"
            [disabled]="inscritos().length === 0"
            (click)="exportarCsv()">
            Exportar CSV
          </button>

          <button
            type="button"
            class="lp-btn lp-btn-recarregar"
            (click)="recarregar.emit()">
            Recarregar
          </button>
        </div>
      </div>

      <!-- RESUMO KPIs + BARRA DE PROGRESSO -->
      <div class="lp-painel-kpi">
        <div class="lp-kpis">
          <span class="lp-kpi kpi-neutro">
            <span class="dot"></span>
            <strong>{{ inscritos().length }}</strong> Inscritos
          </span>
          <span class="lp-kpi kpi-presente">
            <span class="dot"></span>
            <strong>{{ totalPresentes() }}</strong> Presentes
          </span>
          <span class="lp-kpi kpi-aguardando">
            <span class="dot"></span>
            <strong>{{ totalAguardando() }}</strong> Aguardando
          </span>
          <span class="lp-kpi kpi-facial">
            <span class="dot"></span>
            <strong>{{ totalFacial() }}</strong> Facial
          </span>
          <span class="lp-kpi kpi-manual">
            <span class="dot"></span>
            <strong>{{ totalManual() }}</strong> Manual
          </span>
        </div>

        <div class="lp-progresso-bloco">
          <div class="lp-progresso-meta">
            <span>{{ percentualPresenca() }}% de presença confirmada</span>
          </div>
          <div
            class="lp-progresso-trilha"
            role="progressbar"
            [attr.aria-valuenow]="percentualPresenca()"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Percentual de presença confirmada">
            <div class="lp-progresso-barra" [style.width.%]="percentualPresenca()"></div>
          </div>
        </div>
      </div>

      <!-- BUSCA + FILTROS + ORDENAÇÃO -->
      <div class="lp-toolbar">
        <div class="lp-busca">
          <svg class="lp-busca-icone" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="search"
            [ngModel]="termoBusca()"
            (ngModelChange)="atualizarBusca($event)"
            aria-label="Buscar por nome ou CPF/matrícula"
            placeholder="Buscar por nome ou CPF/matrícula..." />
          @if (termoBusca()) {
            <button type="button" class="lp-busca-limpar" aria-label="Limpar busca" (click)="atualizarBusca('')">×</button>
          }
        </div>

        <div class="lp-filtros" role="group" aria-label="Filtrar lista de presença">
          <button type="button" [class.ativo]="filtro() === 'todos'" (click)="definirFiltro('todos')">
            Todos ({{ inscritos().length }})
          </button>
          <button type="button" [class.ativo]="filtro() === 'presentes'" (click)="definirFiltro('presentes')">
            Presentes ({{ totalPresentes() }})
          </button>
          <button type="button" [class.ativo]="filtro() === 'aguardando'" (click)="definirFiltro('aguardando')">
            Aguardando ({{ totalAguardando() }})
          </button>
          <button type="button" [class.ativo]="filtro() === 'facial'" (click)="definirFiltro('facial')">
            Facial ({{ totalFacial() }})
          </button>
          <button type="button" [class.ativo]="filtro() === 'manual'" (click)="definirFiltro('manual')">
            Manual ({{ totalManual() }})
          </button>
        </div>

        <label class="lp-ordenacao">
          <span class="sr-only">Ordenar lista</span>
          <select
            [ngModel]="ordenacao()"
            (ngModelChange)="definirOrdenacao($event)"
            aria-label="Ordenar lista de presença">
            <option value="recentes">Ordenar: Mais recentes</option>
            <option value="alfabetica">Ordenar: Nome (A–Z)</option>
            <option value="aguardando">Ordenar: Aguardando primeiro</option>
          </select>
        </label>
      </div>

      <!-- TABELA -->
      @if (inscritos().length === 0) {
        <div class="estado-vazio">
          <p>Nenhum participante inscrito neste evento ainda.</p>
        </div>
      } @else if (inscritosFiltrados().length === 0) {
        <div class="estado-vazio">
          <p>Nenhum participante encontrado para o filtro ou busca informada.</p>
        </div>
      } @else {
        <div class="lp-tabela-scroll">
          <table class="tabela-presenca lp-tabela">
            <thead>
              <tr>
                <th>Participante</th>
                <th>{{ ocultarDocumentos() ? 'Documento (LGPD)' : 'Documento' }}</th>
                <th>Status</th>
                <th>Método</th>
                <th>Horário</th>
                <th class="col-acao">Ação</th>
              </tr>
            </thead>
            <tbody>
              @for (item of inscritosPaginados(); track item.inscricaoId) {
                <tr
                  [class.linha-presente]="item.presente"
                  [class.linha-recem-chegada]="ehRecemConfirmado(item.usuarioId)">
                  <td>
                    <div class="lp-celula-nome">
                      <strong>{{ item.nomeCompleto }}</strong>
                      @if (ehRecemConfirmado(item.usuarioId)) {
                        <span class="lp-tag-novo">NOVO</span>
                      }
                    </div>
                  </td>
                  <td class="lp-doc">
                    {{ ocultarDocumentos() ? mascararDocumento(item.documento) : item.documento }}
                  </td>
                  <td>
                    <span [class]="item.presente ? 'tag-presente' : 'tag-ausente'">
                      {{ item.presente ? 'Presente' : 'Aguardando' }}
                    </span>
                  </td>
                  <td>
                    @if (item.presente && ehMetodoFacial(item.metodoCheckIn)) {
                      <span class="lp-tag-metodo metodo-facial">
                        Facial @if (item.nivelConfianca !== null && item.nivelConfianca !== undefined) { • {{ (item.nivelConfianca * 100).toFixed(0) }}% }
                      </span>
                    } @else if (item.presente && item.metodoCheckIn) {
                      <span class="lp-tag-metodo metodo-manual">Manual</span>
                    } @else {
                      <span class="lp-traco">—</span>
                    }
                  </td>
                  <td class="lp-hora">
                    {{ item.dataHoraCheckIn ? (item.dataHoraCheckIn | date: 'HH:mm:ss') : '—' }}
                  </td>
                  <td class="col-acao">
                    @if (item.presente) {
                      <span class="lp-confirmado">✓ Confirmado</span>
                    } @else {
                      <button
                        type="button"
                        class="lp-btn-validar"
                        [disabled]="!podeValidarManual() || validandoDocumento() === item.documento"
                        [title]="!podeValidarManual() ? 'Abra a portaria dentro da janela de check-in para validar presença' : 'Confirmar presença manual deste participante'"
                        (click)="validarManual.emit(item)">
                        {{ validandoDocumento() === item.documento ? 'Validando...' : 'Validar' }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- RODAPÉ DE PAGINAÇÃO -->
        <div class="lp-rodape">
          <span class="lp-contagem">
            Exibindo {{ inicioExibicao() }}–{{ fimExibicao() }} de {{ inscritosFiltrados().length }} participantes
          </span>

          <div class="lp-paginacao-controles">
            <select
              class="lp-select-pagina"
              [ngModel]="itensPorPagina()"
              (ngModelChange)="alterarItensPorPagina($event)"
              aria-label="Itens por página">
              <option [ngValue]="20">20 por página</option>
              <option [ngValue]="50">50 por página</option>
              <option [ngValue]="0">Exibir todos</option>
            </select>

            @if (totalPaginas() > 1) {
              <div class="lp-paginas" role="navigation" aria-label="Paginação da lista de presença">
                <button
                  type="button"
                  class="lp-pag-btn"
                  [disabled]="paginaAtual() <= 1"
                  (click)="irParaPagina(paginaAtual() - 1)">
                  ‹ Anterior
                </button>
                @for (pag of paginasVisiveis(); track pag) {
                  <button
                    type="button"
                    class="lp-pag-num"
                    [class.ativa]="paginaAtual() === pag"
                    (click)="irParaPagina(pag)">
                    {{ pag }}
                  </button>
                }
                <button
                  type="button"
                  class="lp-pag-btn"
                  [disabled]="paginaAtual() >= totalPaginas()"
                  (click)="irParaPagina(paginaAtual() + 1)">
                  Próxima ›
                </button>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .card-presenca { display: flex; flex-direction: column; gap: 1rem; }
    .lp-topo { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .lp-titulo-bloco h3 { margin: 0 0 0.25rem; font-size: 1.15rem; color: var(--cor-texto-principal); }
    .lp-subtitulo { margin: 0; font-size: 0.82rem; color: var(--cor-texto-suave); display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .lp-realtime { font-weight: 600; color: var(--cor-texto-suave); }
    .lp-realtime.online { color: var(--cor-sucesso-texto); }
    .lp-acoes-topo { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .lp-btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; border: 1px solid var(--cor-borda-forte); background: var(--cor-superficie-suave); color: var(--cor-texto-principal); }
    .lp-btn:hover:not(:disabled) { background: var(--cor-superficie-elevada); }
    .lp-btn-lgpd.ativo { background: var(--cor-primaria-suave); border-color: var(--cor-primaria-borda); color: var(--cor-info-texto); }
    .lp-btn-csv { background: var(--cor-sucesso-fundo); border-color: var(--cor-sucesso-borda); color: var(--cor-sucesso-texto); }
    .lp-btn-csv:hover:not(:disabled) { filter: brightness(1.08); }

    .lp-painel-kpi { background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.85rem 1rem; display: flex; flex-direction: column; gap: 0.7rem; }
    .lp-kpis { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    .lp-kpi { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; font-weight: 600; padding: 0.28rem 0.7rem; border-radius: var(--raio-pill); border: 1px solid var(--cor-borda); background: var(--cor-superficie); color: var(--cor-texto-secundario); }
    .lp-kpi .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
    .kpi-presente { background: var(--cor-sucesso-fundo); border-color: var(--cor-sucesso-borda); color: var(--cor-sucesso-texto); }
    .kpi-facial { background: var(--cor-info-fundo); border-color: var(--cor-info-borda); color: var(--cor-info-texto); }
    .kpi-manual { background: var(--cor-aviso-fundo); border-color: var(--cor-aviso-borda); color: var(--cor-aviso-texto); }
    .lp-progresso-bloco { display: flex; flex-direction: column; gap: 0.35rem; }
    .lp-progresso-meta { display: flex; justify-content: flex-end; font-size: 0.78rem; font-weight: 600; color: var(--cor-texto-secundario); }
    .lp-progresso-trilha { width: 100%; height: 8px; border-radius: var(--raio-pill); background: var(--cor-superficie-elevada); overflow: hidden; }
    .lp-progresso-barra { height: 100%; border-radius: var(--raio-pill); background: linear-gradient(90deg, #10b981 0%, #3b82f6 100%); transition: width 0.35s ease; }

    .lp-toolbar { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .lp-busca { position: relative; flex: 1; min-width: 200px; }
    .lp-busca-icone { position: absolute; left: 0.65rem; top: 50%; transform: translateY(-50%); color: var(--cor-texto-suave); pointer-events: none; }
    .lp-busca input { width: 100%; min-height: 38px; padding: 0.45rem 2rem 0.45rem 2.1rem; border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); background: var(--cor-superficie-suave); color: var(--cor-texto-principal); font-size: 0.85rem; }
    .lp-busca-limpar { position: absolute; right: 0.4rem; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--cor-texto-suave); font-size: 1.05rem; cursor: pointer; padding: 0.1rem 0.35rem; }
    .lp-filtros { display: inline-flex; flex-wrap: wrap; gap: 2px; background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-sm); padding: 2px; }
    .lp-filtros button { border: none; background: transparent; color: var(--cor-texto-secundario); padding: 0.4rem 0.65rem; border-radius: 5px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .lp-filtros button:hover { color: var(--cor-texto-principal); }
    .lp-filtros button.ativo { background: var(--cor-primaria); color: #ffffff; }
    .lp-ordenacao select, .lp-select-pagina { min-height: 38px; padding: 0.4rem 0.7rem; border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); background: var(--cor-superficie-suave); color: var(--cor-texto-principal); font-size: 0.82rem; font-weight: 600; cursor: pointer; }

    .lp-tabela-scroll { max-height: 460px; overflow: auto; border: 1px solid var(--cor-borda); border-radius: var(--raio-md); scrollbar-width: thin; }
    .lp-tabela thead th { position: sticky; top: 0; z-index: 2; background: var(--cor-superficie-elevada); }
    .lp-celula-nome { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .lp-tag-novo { font-size: 0.66rem; font-weight: 800; letter-spacing: 0.04em; padding: 0.12rem 0.45rem; border-radius: var(--raio-pill); background: var(--cor-sucesso-fundo); color: var(--cor-sucesso-texto); border: 1px solid var(--cor-sucesso-borda); }
    .linha-recem-chegada td:first-child { box-shadow: inset 3px 0 0 #10b981; }
    .lp-doc, .lp-hora { font-family: var(--fonte-mono); font-size: 0.83rem; white-space: nowrap; }
    .lp-tag-metodo { display: inline-block; font-size: 0.74rem; font-weight: 700; padding: 0.2rem 0.55rem; border-radius: var(--raio-pill); white-space: nowrap; }
    .metodo-facial { background: var(--cor-info-fundo); color: var(--cor-info-texto); border: 1px solid var(--cor-info-borda); }
    .metodo-manual { background: var(--cor-aviso-fundo); color: var(--cor-aviso-texto); border: 1px solid var(--cor-aviso-borda); }
    .lp-traco { color: var(--cor-texto-suave); }
    .col-acao { text-align: right; white-space: nowrap; }
    .lp-confirmado { color: var(--cor-sucesso-texto); font-size: 0.82rem; font-weight: 700; }
    .lp-btn-validar { padding: 0.32rem 0.75rem; border-radius: var(--raio-sm); font-size: 0.78rem; font-weight: 700; cursor: pointer; background: var(--cor-primaria-suave); color: var(--cor-info-texto); border: 1px solid var(--cor-primaria-borda); }
    .lp-btn-validar:hover:not(:disabled) { background: var(--cor-primaria); color: #ffffff; border-color: var(--cor-primaria); }

    .lp-rodape { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding-top: 0.25rem; }
    .lp-contagem { font-size: 0.8rem; color: var(--cor-texto-suave); }
    .lp-paginacao-controles { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .lp-paginas { display: inline-flex; align-items: center; gap: 0.25rem; }
    .lp-pag-btn, .lp-pag-num { border: 1px solid transparent; background: transparent; color: var(--cor-texto-secundario); padding: 0.32rem 0.6rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .lp-pag-btn:hover:not(:disabled), .lp-pag-num:hover { background: var(--cor-superficie-elevada); color: var(--cor-texto-principal); }
    .lp-pag-num.ativa { background: var(--cor-primaria); color: #ffffff; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0; }
  `]
})
export class ListaPresencaComponent {
  readonly inscritos = input<InscritoPresencaDto[]>([]);
  readonly tituloEvento = input<string>('');
  readonly conectadoTempoReal = input<boolean>(false);
  readonly podeValidarManual = input<boolean>(false);
  readonly validandoDocumento = input<string | null>(null);
  readonly usuarioRecemConfirmadoId = input<string | null>(null);

  readonly recarregar = output<void>();
  readonly validarManual = output<InscritoPresencaDto>();

  readonly ocultarDocumentos = signal(true);
  readonly termoBusca = signal('');
  readonly filtro = signal<FiltroPresenca>('todos');
  readonly ordenacao = signal<OrdenacaoPresenca>('recentes');
  readonly itensPorPagina = signal<number>(20);
  readonly paginaAtual = signal<number>(1);

  readonly totalPresentes = computed(() => this.inscritos().filter((i) => i.presente).length);
  readonly totalAguardando = computed(() => this.inscritos().length - this.totalPresentes());
  readonly totalFacial = computed(
    () => this.inscritos().filter((i) => i.presente && this.ehMetodoFacial(i.metodoCheckIn)).length
  );
  readonly totalManual = computed(
    () => this.inscritos().filter((i) => i.presente && !this.ehMetodoFacial(i.metodoCheckIn)).length
  );
  readonly percentualPresenca = computed(() => {
    const total = this.inscritos().length;
    if (total === 0) return 0;
    return Math.round((this.totalPresentes() / total) * 100);
  });

  readonly inscritosFiltrados = computed(() => {
    const lista = this.inscritos();
    const filtroAtual = this.filtro();
    const termo = this.termoBusca().trim().toLowerCase();
    const ord = this.ordenacao();

    let resultado = lista;
    if (filtroAtual === 'presentes') {
      resultado = resultado.filter((i) => i.presente);
    } else if (filtroAtual === 'aguardando') {
      resultado = resultado.filter((i) => !i.presente);
    } else if (filtroAtual === 'facial') {
      resultado = resultado.filter((i) => i.presente && this.ehMetodoFacial(i.metodoCheckIn));
    } else if (filtroAtual === 'manual') {
      resultado = resultado.filter((i) => i.presente && !this.ehMetodoFacial(i.metodoCheckIn));
    }

    if (termo) {
      resultado = resultado.filter(
        (i) =>
          i.nomeCompleto.toLowerCase().includes(termo) ||
          i.documento.toLowerCase().includes(termo)
      );
    }

    return [...resultado].sort((a, b) => {
      if (ord === 'alfabetica') {
        return a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR');
      }
      if (ord === 'aguardando') {
        if (a.presente !== b.presente) return a.presente ? 1 : -1;
        return a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR');
      }
      // 'recentes': presentes ordenados do mais recente ao mais antigo, depois aguardando em ordem alfabética
      if (a.presente !== b.presente) return a.presente ? -1 : 1;
      if (a.presente && b.presente) {
        const tA = a.dataHoraCheckIn ? new Date(a.dataHoraCheckIn).getTime() : 0;
        const tB = b.dataHoraCheckIn ? new Date(b.dataHoraCheckIn).getTime() : 0;
        if (tA !== tB) return tB - tA;
      }
      return a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR');
    });
  });

  readonly totalPaginas = computed(() => {
    const porPagina = this.itensPorPagina();
    if (porPagina <= 0) return 1;
    return Math.max(1, Math.ceil(this.inscritosFiltrados().length / porPagina));
  });

  readonly inscritosPaginados = computed(() => {
    const filtrados = this.inscritosFiltrados();
    const porPagina = this.itensPorPagina();
    if (porPagina <= 0) return filtrados;

    const paginaSegura = Math.min(this.paginaAtual(), this.totalPaginas());
    const inicio = (paginaSegura - 1) * porPagina;
    return filtrados.slice(inicio, inicio + porPagina);
  });

  readonly inicioExibicao = computed(() => {
    const total = this.inscritosFiltrados().length;
    if (total === 0) return 0;
    const porPagina = this.itensPorPagina();
    if (porPagina <= 0) return 1;
    return (Math.min(this.paginaAtual(), this.totalPaginas()) - 1) * porPagina + 1;
  });

  readonly fimExibicao = computed(() => {
    const total = this.inscritosFiltrados().length;
    if (total === 0) return 0;
    const porPagina = this.itensPorPagina();
    if (porPagina <= 0) return total;
    return Math.min(Math.min(this.paginaAtual(), this.totalPaginas()) * porPagina, total);
  });

  readonly paginasVisiveis = computed(() => {
    const total = this.totalPaginas();
    const atual = Math.min(this.paginaAtual(), total);
    const maxBotoes = 5;
    let inicio = Math.max(1, atual - Math.floor(maxBotoes / 2));
    const fim = Math.min(total, inicio + maxBotoes - 1);
    inicio = Math.max(1, fim - maxBotoes + 1);

    const paginas: number[] = [];
    for (let p = inicio; p <= fim; p++) {
      paginas.push(p);
    }
    return paginas;
  });

  constructor() {
    effect(() => {
      const total = this.totalPaginas();
      if (this.paginaAtual() > total) {
        this.paginaAtual.set(total);
      }
    });
  }

  alternarOcultarDocumentos(): void {
    this.ocultarDocumentos.update((v) => !v);
  }

  atualizarBusca(valor: string): void {
    this.termoBusca.set(valor);
    this.paginaAtual.set(1);
  }

  definirFiltro(novo: FiltroPresenca): void {
    this.filtro.set(novo);
    this.paginaAtual.set(1);
  }

  definirOrdenacao(nova: OrdenacaoPresenca): void {
    this.ordenacao.set(nova);
    this.paginaAtual.set(1);
  }

  alterarItensPorPagina(qtd: number): void {
    this.itensPorPagina.set(Number(qtd));
    this.paginaAtual.set(1);
  }

  irParaPagina(pagina: number): void {
    const segura = Math.max(1, Math.min(pagina, this.totalPaginas()));
    this.paginaAtual.set(segura);
  }

  ehMetodoFacial(metodo: string | null | undefined): boolean {
    return !!metodo && /facial/i.test(metodo);
  }

  ehRecemConfirmado(usuarioId: string): boolean {
    return !!this.usuarioRecemConfirmadoId() && this.usuarioRecemConfirmadoId() === usuarioId;
  }

  mascararDocumento(documento: string): string {
    const limpo = (documento ?? '').trim();
    if (!limpo) return '—';

    const digitos = limpo.replace(/\D/g, '');
    if (digitos.length === 11) {
      return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
    }

    if (limpo.length <= 4) {
      return '****';
    }

    const visiveis = limpo.slice(2, Math.max(4, limpo.length - 2));
    return `**${visiveis}**`;
  }

  exportarCsv(): void {
    const lista = this.inscritosFiltrados();
    if (lista.length === 0) return;

    const escapar = (valor: string) => `"${valor.replace(/"/g, '""')}"`;
    const cabecalho = ['Participante', 'Documento', 'Status', 'Método', 'Similaridade', 'Horário'];
    const linhas = lista.map((item) => {
      const doc = this.ocultarDocumentos() ? this.mascararDocumento(item.documento) : item.documento;
      const status = item.presente ? 'Presente' : 'Aguardando';
      const metodo = !item.presente
        ? ''
        : this.ehMetodoFacial(item.metodoCheckIn)
          ? 'Facial'
          : 'Manual';
      const similaridade =
        item.presente && item.nivelConfianca !== null && item.nivelConfianca !== undefined
          ? `${(item.nivelConfianca * 100).toFixed(1)}%`
          : '';
      const horario = item.dataHoraCheckIn
        ? new Date(item.dataHoraCheckIn).toLocaleString('pt-BR')
        : '';

      return [item.nomeCompleto, doc, status, metodo, similaridade, horario].map(escapar).join(';');
    });

    const conteudo = '\uFEFF' + [cabecalho.map(escapar).join(';'), ...linhas].join('\r\n');
    const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = (this.tituloEvento() || 'evento')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 45);
    link.href = url;
    link.download = `presencas-${slug || 'evento'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
