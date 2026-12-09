import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface CorSugeridaTotem {
  nome: string;
  hex: string;
}

@Component({
  selector: 'app-personalizar-totem',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="pt-stack">
      <!-- IMAGEM LATERAL DO TOTEM -->
      <div class="pt-painel">
        <input
          #inputBannerTotem
          type="file"
          accept="image/*"
          hidden
          (change)="selecionarImagem.emit($event)" />

        @if (imagemUrl(); as imgUrl) {
          <img
            class="pt-thumb"
            [src]="imgUrl"
            alt="Prévia da imagem do totem"
            (load)="carregarPreviewImagem.emit($event)" />
        }

        <div class="pt-info">
          <strong>Imagem Lateral do Totem</strong>
          <span class="meta">
            @if (infoImagem()) {
              {{ infoImagem() }}
            } @else {
              Nenhuma imagem • Recomendado: 1080 × 1920 px (9:16 Story) ou 1080 × 1350 px (4:5)
            }
          </span>
        </div>

        <div class="pt-acoes">
          @if (imagemUrl()) {
            <div class="pt-toggle" role="group" aria-label="Modo de exibição da imagem">
              <button
                type="button"
                [class.ativo]="modoAjusteImagem() === 'cover'"
                title="Preenche toda a altura lateral sem faixas"
                (click)="alterarModoAjuste.emit('cover')">
                Preencher
              </button>
              <button
                type="button"
                [class.ativo]="modoAjusteImagem() === 'contain'"
                title="Exibe a imagem inteira sem cortes"
                (click)="alterarModoAjuste.emit('contain')">
                Ajustar
              </button>
            </div>
          }
          <button type="button" class="pt-btn-imagem" (click)="inputBannerTotem.click()">
            {{ imagemUrl() ? 'Trocar Imagem' : 'Carregar Imagem' }}
          </button>
          @if (imagemUrl()) {
            <button type="button" class="pt-btn-remover" (click)="removerImagem.emit()">
              Remover
            </button>
          }
        </div>
      </div>

      <!-- COR DE FUNDO DO TOTEM -->
      <div class="pt-painel">
        <div class="pt-info">
          <strong>Cor de Fundo do Totem</strong>
          <span class="meta">Contraste dos textos ajustado automaticamente</span>
        </div>

        <div class="pt-acoes">
          <label class="pt-seletor-cor" title="Escolher cor personalizada">
            <input
              type="color"
              [value]="corFundo()"
              (input)="alterarCorInput.emit($event)" />
            <span class="pt-codigo-cor">{{ corFundo().toUpperCase() }}</span>
          </label>

          <div class="pt-paleta">
            @for (cor of coresSugeridas(); track cor.hex) {
              <button
                type="button"
                class="pt-swatch"
                [style.background-color]="cor.hex"
                [class.ativa]="corFundo().toLowerCase() === cor.hex.toLowerCase()"
                [title]="cor.nome + ' (' + cor.hex + ')'"
                (click)="alterarCor.emit(cor.hex)">
              </button>
            }
          </div>

          @if (corFundo().toLowerCase() !== '#0f172a') {
            <button type="button" class="btn-link" (click)="alterarCor.emit('#0f172a')">
              Padrão
            </button>
          }
        </div>
      </div>

      <!-- MODO DE OPERAÇÃO DO TOTEM -->
      <div class="pt-painel">
        <div class="pt-info">
          <strong>Modo da Janela do Totem</strong>
          <span class="meta">
            {{ modoOperacao() === 'autoatendimento'
              ? 'Autoatendimento: captura automática por aproximação, exibe as 10 últimas presenças e orienta sem biometria ao atendente'
              : 'Atendente: exibe câmera manual, fallback por documento e lista completa de presenças' }}
          </span>
        </div>

        <div class="pt-toggle" role="group" aria-label="Modo de operação do totem">
          <button
            type="button"
            [class.ativo]="modoOperacao() === 'atendente'"
            (click)="alterarModoOperacao.emit('atendente')">
            Atendente
          </button>
          <button
            type="button"
            [class.ativo]="modoOperacao() === 'autoatendimento'"
            (click)="alterarModoOperacao.emit('autoatendimento')">
            Autoatendimento
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .pt-stack { display: flex; flex-direction: column; gap: 0.85rem; }
    .pt-painel { display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap; background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.75rem 0.9rem; }
    .pt-thumb { width: 42px; height: 58px; object-fit: cover; border-radius: 5px; border: 1px solid var(--cor-borda-forte); background: var(--cor-escuro-fundo); }
    .pt-info { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.84rem; color: var(--cor-texto-principal); }
    .meta { margin: 0; font-size: 0.8rem; color: var(--cor-texto-suave); }
    .pt-acoes { display: flex; gap: 0.55rem; flex-wrap: wrap; align-items: center; }
    .pt-toggle { display: inline-flex; background: var(--cor-superficie-elevada); border-radius: var(--raio-sm); padding: 2px; gap: 2px; border: 1px solid var(--cor-borda); }
    .pt-toggle button { border: 1px solid transparent; background: transparent; color: var(--cor-texto-secundario); padding: 0.35rem 0.65rem; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .pt-toggle button.ativo { background: var(--cor-superficie); color: var(--cor-texto-principal); border-color: var(--cor-borda-forte); box-shadow: var(--sombra-card); }
    .pt-btn-imagem { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); border: 1px solid var(--cor-borda-forte); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .pt-btn-imagem:hover { background: var(--cor-superficie-elevada); }
    .pt-btn-remover { background: var(--cor-erro-fundo); color: var(--cor-erro-texto); border: 1px solid var(--cor-erro-borda); padding: 0.45rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .pt-btn-remover:hover { filter: brightness(1.08); }
    .pt-seletor-cor { display: inline-flex; align-items: center; gap: 0.45rem; background: var(--cor-superficie); border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); padding: 0.25rem 0.5rem; cursor: pointer; }
    .pt-seletor-cor input[type="color"] { width: 24px; height: 24px; padding: 0; border: 1px solid var(--cor-borda-forte); border-radius: 4px; background: transparent; cursor: pointer; }
    .pt-codigo-cor { font-family: var(--fonte-mono); font-size: 0.78rem; color: var(--cor-texto-corpo); }
    .pt-paleta { display: flex; align-items: center; gap: 0.35rem; }
    .pt-swatch { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--cor-borda-forte); padding: 0; cursor: pointer; }
    .pt-swatch:hover { transform: scale(1.12); }
    .pt-swatch.ativa { border-color: var(--cor-primaria); box-shadow: 0 0 0 2px var(--cor-primaria-borda); }
  `]
})
export class PersonalizarTotemComponent {
  readonly imagemUrl = input<string | null>(null);
  readonly infoImagem = input<string | null>(null);
  readonly modoAjusteImagem = input<'cover' | 'contain'>('cover');
  readonly corFundo = input<string>('#0f172a');
  readonly modoOperacao = input<'atendente' | 'autoatendimento'>('atendente');
  readonly coresSugeridas = input<CorSugeridaTotem[]>([]);

  readonly selecionarImagem = output<Event>();
  readonly carregarPreviewImagem = output<Event>();
  readonly removerImagem = output<void>();
  readonly alterarModoAjuste = output<'cover' | 'contain'>();
  readonly alterarCorInput = output<Event>();
  readonly alterarCor = output<string>();
  readonly alterarModoOperacao = output<'atendente' | 'autoatendimento'>();
}
