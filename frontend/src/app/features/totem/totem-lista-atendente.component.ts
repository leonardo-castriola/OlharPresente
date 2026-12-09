import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InscritoPresencaDto } from '../../core/models/evento.model';

@Component({
  selector: 'app-totem-lista-atendente',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <section class="totem-card">
      <div class="tla-topo">
        <div>
          <h3>Lista de Presença ({{ totalPresentes() }} / {{ inscritos().length }} presentes)</h3>
        </div>
        <button type="button" class="btn-link-totem" (click)="recarregar.emit()">
          Recarregar
        </button>
      </div>

      @if (inscritos().length > 0) {
        <div class="tla-kpis" aria-label="Resumo da presença">
          <div class="tla-chips">
            <span class="tla-chip sucesso">● {{ totalPresentes() }} Presentes</span>
            <span class="tla-chip neutro">● {{ totalAusentes() }} Aguardando</span>
            <span class="tla-chip info">● {{ totalFacial() }} Facial</span>
            <span class="tla-chip aviso">● {{ totalManual() }} Manual</span>
          </div>
          <span class="tla-pct">{{ percentualPresenca() }}% confirmado</span>
        </div>

        <div class="tla-trilha" aria-hidden="true">
          <div class="tla-barra" [style.width.%]="percentualPresenca()"></div>
        </div>

        <div class="tla-controles">
          <div class="tla-busca">
            <input
              type="search"
              [ngModel]="termoBusca()"
              (ngModelChange)="termoBusca.set($event)"
              aria-label="Buscar participante na lista de presença"
              placeholder="Filtrar lista por nome ou CPF..." />
            @if (termoBusca()) {
              <button
                type="button"
                class="tla-btn-limpar"
                aria-label="Limpar filtro da lista"
                (click)="termoBusca.set('')">
                ×
              </button>
            }
          </div>

          <div class="tla-filtros" role="group" aria-label="Filtrar lista por status">
            <button
              type="button"
              class="tla-pill"
              [class.ativa]="filtroStatus() === 'todos'"
              (click)="filtroStatus.set('todos')">
              Todos ({{ inscritos().length }})
            </button>
            <button
              type="button"
              class="tla-pill"
              [class.ativa]="filtroStatus() === 'aguardando'"
              (click)="filtroStatus.set('aguardando')">
              Aguardando ({{ totalAusentes() }})
            </button>
            <button
              type="button"
              class="tla-pill"
              [class.ativa]="filtroStatus() === 'presentes'"
              (click)="filtroStatus.set('presentes')">
              Presentes ({{ totalPresentes() }})
            </button>
          </div>
        </div>
      }

      @if (inscritos().length === 0) {
        <p class="vazio">Nenhum participante inscrito neste evento ainda.</p>
      } @else if (listaFiltrada().length === 0) {
        <p class="vazio">Nenhum participante encontrado para o filtro informado.</p>
      } @else {
        <div class="tabela-wrapper">
          <table class="tabela-presenca tabela-totem">
            <thead>
              <tr>
                <th>Participante</th>
                <th>Status</th>
                <th>Método</th>
                <th>Horário</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              @for (item of listaFiltrada(); track item.inscricaoId) {
                <tr
                  [class.linha-presente]="item.presente"
                  [class.linha-recem-confirmada]="usuarioRecemConfirmadoId() === item.usuarioId">
                  <td>
                    <div class="tla-nome-celula">
                      <strong>{{ item.nomeCompleto }}</strong>
                      @if (usuarioRecemConfirmadoId() === item.usuarioId) {
                        <span class="tla-badge-novo">NOVO</span>
                      }
                    </div>
                  </td>
                  <td>
                    <span [class]="item.presente ? 'tag-presente' : 'tag-ausente'">
                      {{ item.presente ? 'Presente' : 'Aguardando' }}
                    </span>
                  </td>
                  <td>{{ formatarMetodo(item.metodoCheckIn) }}</td>
                  <td>{{ item.dataHoraCheckIn ? (item.dataHoraCheckIn | date: 'HH:mm:ss') : '-' }}</td>
                  <td>
                    @if (!item.presente) {
                      <button
                        type="button"
                        class="tla-btn-validar"
                        [disabled]="!podeValidar() || validandoDocumento() !== null"
                        (click)="validarManual.emit(item)">
                        {{ validandoDocumento() === item.documento ? 'Validando...' : '✓ Validar' }}
                      </button>
                    } @else {
                      <span class="tla-ok" aria-label="Presença confirmada">✓</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: [`
    .totem-card { background: var(--totem-card-bg); border: 1px solid var(--totem-card-borda); border-radius: var(--raio-lg); padding: 1.35rem; color: var(--totem-texto); box-shadow: var(--sombra-card); }
    .tla-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; margin-bottom: 0.8rem; }
    .tla-topo h3 { margin: 0; font-size: 1.12rem; color: var(--totem-titulo); }
    .btn-link-totem { background: none; border: none; color: var(--totem-link); font-weight: 700; cursor: pointer; padding: 0.35rem 0.55rem; border-radius: var(--raio-sm); }
    .tla-kpis { display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 0.55rem; }
    .tla-chips { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .tla-chip { font-size: 0.76rem; font-weight: 700; padding: 0.22rem 0.6rem; border-radius: var(--raio-pill); border: 1px solid var(--totem-pill-borda); background: var(--totem-pill-bg); color: var(--totem-texto); }
    .tla-chip.sucesso { color: #34d399; border-color: rgba(16, 185, 129, 0.4); }
    .tla-chip.info { color: #60a5fa; border-color: rgba(59, 130, 246, 0.4); }
    .tla-chip.aviso { color: #fbbf24; border-color: rgba(245, 158, 11, 0.4); }
    .tla-pct { font-size: 0.8rem; font-weight: 700; color: var(--totem-texto-suave); }
    .tla-trilha { width: 100%; height: 6px; border-radius: var(--raio-pill); background: var(--totem-pill-bg); overflow: hidden; margin-bottom: 0.9rem; }
    .tla-barra { height: 100%; border-radius: var(--raio-pill); background: linear-gradient(90deg, #10b981 0%, #3b82f6 100%); transition: width 0.3s ease; }
    .tla-controles { display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 0.85rem; }
    .tla-busca { position: relative; flex: 1 1 220px; max-width: 340px; }
    .tla-busca input { width: 100%; min-height: 40px; padding: 0.48rem 2rem 0.48rem 0.75rem; border: 1px solid var(--totem-input-borda); border-radius: var(--raio-sm); background: var(--totem-input-bg); color: var(--totem-texto); font-size: 0.88rem; }
    .tla-btn-limpar { position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--totem-texto-suave); font-size: 1.1rem; cursor: pointer; padding: 0.1rem 0.35rem; }
    .tla-filtros { display: flex; gap: 0.35rem; flex-wrap: wrap; }
    .tla-pill { border: 1px solid var(--totem-pill-borda); background: var(--totem-pill-bg); color: var(--totem-texto-suave); padding: 0.34rem 0.7rem; border-radius: var(--raio-pill); font-size: 0.78rem; font-weight: 700; cursor: pointer; }
    .tla-pill.ativa { background: var(--cor-primaria); border-color: var(--cor-primaria); color: #ffffff; }
    .tabela-totem th { color: var(--totem-texto-suave); border-bottom-color: var(--totem-borda-tabela); }
    .tabela-totem td { color: var(--totem-texto); border-bottom-color: var(--totem-borda-tabela); }
    .tabela-totem tr.linha-presente { background: var(--totem-linha-presente); }
    .tabela-totem tr.linha-recem-confirmada { box-shadow: inset 3px 0 0 #10b981; }
    .tla-nome-celula { display: inline-flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .tla-badge-novo { font-size: 0.66rem; font-weight: 800; padding: 0.12rem 0.4rem; border-radius: var(--raio-pill); background: #10b981; color: #ffffff; letter-spacing: 0.04em; }
    .tla-btn-validar { background: var(--cor-primaria); color: #ffffff; border: none; padding: 0.36rem 0.7rem; border-radius: var(--raio-sm); font-size: 0.78rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .tla-btn-validar:hover:not(:disabled) { background: var(--cor-primaria-hover); }
    .tla-btn-validar:disabled { opacity: 0.55; cursor: not-allowed; }
    .tla-ok { color: #10b981; font-weight: 800; }
    .vazio { color: var(--totem-texto-suave); margin: 0.5rem 0 0; }
  `]
})
export class TotemListaAtendenteComponent {
  readonly inscritos = input<InscritoPresencaDto[]>([]);
  readonly podeValidar = input<boolean>(false);
  readonly validandoDocumento = input<string | null>(null);
  readonly usuarioRecemConfirmadoId = input<string | null>(null);

  readonly recarregar = output<void>();
  readonly validarManual = output<InscritoPresencaDto>();

  readonly termoBusca = signal('');
  readonly filtroStatus = signal<'todos' | 'aguardando' | 'presentes'>('todos');

  readonly totalPresentes = computed(() => this.inscritos().filter((i) => i.presente).length);
  readonly totalAusentes = computed(() => this.inscritos().length - this.totalPresentes());
  readonly totalFacial = computed(
    () => this.inscritos().filter((i) => i.presente && i.metodoCheckIn === 'ReconhecimentoFacial').length
  );
  readonly totalManual = computed(
    () => this.inscritos().filter((i) => i.presente && i.metodoCheckIn === 'ManualFallback').length
  );
  readonly percentualPresenca = computed(() => {
    const total = this.inscritos().length;
    return total > 0 ? Math.round((this.totalPresentes() / total) * 100) : 0;
  });

  readonly listaFiltrada = computed(() => {
    const termo = this.termoBusca().trim().toLowerCase();
    const status = this.filtroStatus();

    return this.inscritos().filter((item) => {
      if (status === 'aguardando' && item.presente) return false;
      if (status === 'presentes' && !item.presente) return false;
      if (!termo) return true;
      return `${item.nomeCompleto} ${item.documento}`.toLowerCase().includes(termo);
    });
  });

  formatarMetodo(metodo: string | null): string {
    if (!metodo) return '-';
    if (metodo === 'ReconhecimentoFacial') return 'Facial';
    if (metodo === 'ManualFallback') return 'Manual';
    return metodo;
  }
}
