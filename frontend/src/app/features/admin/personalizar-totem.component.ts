import { Component, computed, input, output, signal } from '@angular/core';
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
    <div class="pt-layout">
      <!-- COLUNA ESQUERDA: CONTROLES DE PERSONALIZAÇÃO -->
      <div class="pt-controles">
        <!-- 1. MODO DA JANELA DO TOTEM (CARDS VISUAIS) -->
        <div class="pt-bloco">
          <div class="pt-bloco-topo">
            <strong>Modo da Janela do Totem</strong>
            <span class="meta">Escolha como o terminal será operado na portaria</span>
          </div>

          <div class="pt-modos-grade" role="radiogroup" aria-label="Modo de operação do totem">
            <button
              type="button"
              role="radio"
              class="pt-modo-card"
              [class.ativo]="modoOperacao() === 'atendente'"
              [attr.aria-checked]="modoOperacao() === 'atendente'"
              (click)="alterarModoOperacao.emit('atendente')">
              <div class="pt-modo-topo">
                <strong>Atendente</strong>
                @if (modoOperacao() === 'atendente') {
                  <span class="pt-modo-ativo-badge">Ativo</span>
                }
              </div>
              <ul class="pt-modo-lista">
                <li>Captura manual ou híbrida (Auto-captura)</li>
                <li>Atalhos de teclado (Espaço, F2, Esc)</li>
                <li>Fallback com autocomplete e lista completa</li>
              </ul>
            </button>

            <button
              type="button"
              role="radio"
              class="pt-modo-card"
              [class.ativo]="modoOperacao() === 'autoatendimento'"
              [attr.aria-checked]="modoOperacao() === 'autoatendimento'"
              (click)="alterarModoOperacao.emit('autoatendimento')">
              <div class="pt-modo-topo">
                <strong>Autoatendimento</strong>
                @if (modoOperacao() === 'autoatendimento') {
                  <span class="pt-modo-ativo-badge">Ativo</span>
                }
              </div>
              <ul class="pt-modo-lista">
                <li>Captura automática sem toque na tela</li>
                <li>Overlay de boas-vindas e modo quiosque</li>
                <li>QR Code offline e 10 últimas presenças</li>
              </ul>
            </button>
          </div>
        </div>

        <!-- 2. IMAGEM LATERAL COM DRAG & DROP -->
        <div
          class="pt-bloco pt-dropzone"
          [class.arrastando]="arrastandoImagem()"
          (dragover)="aoArrastarSobre($event)"
          (dragleave)="aoSairArraste($event)"
          (drop)="aoSoltarArquivo($event)">
          <input
            #inputBannerTotem
            type="file"
            accept="image/*"
            hidden
            (change)="selecionarImagem.emit($event)" />

          <div class="pt-painel-linha">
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
                @if (arrastandoImagem()) {
                  Solte a imagem aqui para aplicar ao totem
                } @else if (infoImagem()) {
                  {{ infoImagem() }}
                } @else {
                  Arraste uma imagem aqui (PNG, JPG ou WebP) • Recomendado: 1080 × 1920 px (9:16) ou 1080 × 1350 px (4:5)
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
        </div>

        <!-- 3. COR DE FUNDO + CONTRASTE AUTOMÁTICO -->
        <div class="pt-bloco">
          <div class="pt-painel-linha">
            <div class="pt-info">
              <div class="pt-titulo-badge">
                <strong>Cor de Fundo do Totem</strong>
                <span class="pt-contraste-badge">
                  {{ ehFundoEscuro() ? 'Texto claro automático (WCAG)' : 'Texto escuro automático (WCAG)' }}
                </span>
              </div>
              <span class="meta">Contraste dos cabeçalhos, cards e feedbacks ajustado automaticamente</span>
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
        </div>

        <!-- 4. SOM E INTERVALO DE AUTOATENDIMENTO -->
        <div class="pt-bloco">
          <div class="pt-extras-grade">
            <div class="pt-extra-item">
              <div class="pt-info">
                <strong>Som do Totem</strong>
                <span class="meta">Bipe suave na confirmação e alerta em erros</span>
              </div>
              <div class="pt-toggle" role="group" aria-label="Som do totem">
                <button
                  type="button"
                  [class.ativo]="somAtivo()"
                  (click)="alterarSom.emit(true)">
                  Ligado
                </button>
                <button
                  type="button"
                  [class.ativo]="!somAtivo()"
                  (click)="alterarSom.emit(false)">
                  Mudo
                </button>
              </div>
            </div>

            <div class="pt-extra-item">
              <div class="pt-info">
                <strong>Intervalo na Fila (Autoatendimento)</strong>
                <span class="meta">Tempo de espera antes de liberar o próximo</span>
              </div>
              <div class="pt-toggle" role="group" aria-label="Intervalo de cooldown do autoatendimento">
                <button
                  type="button"
                  [class.ativo]="cooldownSegundos() === 3"
                  title="Fila rápida (3 segundos)"
                  (click)="alterarCooldown.emit(3)">
                  3s
                </button>
                <button
                  type="button"
                  [class.ativo]="cooldownSegundos() === 4"
                  title="Padrão equilibrado (4 segundos)"
                  (click)="alterarCooldown.emit(4)">
                  4s
                </button>
                <button
                  type="button"
                  [class.ativo]="cooldownSegundos() === 6"
                  title="Ritmo calmo (6 segundos)"
                  (click)="alterarCooldown.emit(6)">
                  6s
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 5. AÇÕES DE APLICAÇÃO / RESTAURAR PADRÃO -->
        <div class="pt-barra-rodape">
          <button
            type="button"
            class="pt-btn-evento-unico"
            (click)="aplicarApenasNesteEvento.emit()">
            Aplicar este visual apenas para este evento
          </button>
          @if (totalEventos() > 1) {
            <button
              type="button"
              class="pt-btn-lote"
              (click)="aplicarATodosEventos.emit()">
              Aplicar este visual a todos os {{ totalEventos() }} eventos
            </button>
          }
          <button
            type="button"
            class="pt-btn-reset"
            (click)="restaurarPadrao.emit()">
            Restaurar padrão
          </button>
        </div>
      </div>

      <!-- COLUNA DIREITA: PRÉVIA AO VIVO 16:9 -->
      <aside class="pt-preview-coluna" aria-label="Prévia ao vivo do Totem">
        <div class="pt-preview-card">
          <div class="pt-preview-topo">
            <strong>Prévia ao Vivo (16:9)</strong>
            <span class="pt-preview-tag">
              {{ modoOperacao() === 'autoatendimento' ? 'Autoatendimento' : 'Atendente' }}
            </span>
          </div>

          <div
            class="pt-tela-preview"
            [style.background-color]="corFundo()"
            [class.preview-claro]="!ehFundoEscuro()">
            <!-- Mini Poster Lateral -->
            <div class="pv-poster" [class.pv-contain]="imagemUrl() && modoAjusteImagem() === 'contain'">
              @if (imagemUrl(); as imgUrl) {
                <img [src]="imgUrl" alt="Prévia lateral do banner" />
              } @else {
                <div class="pv-poster-padrao">
                  <span class="pv-marca">OlharPresente</span>
                  <strong class="pv-poster-titulo">{{ tituloEvento() }}</strong>
                  @if (apresentador()) {
                    <span class="pv-poster-sub">{{ apresentador() }}</span>
                  }
                  @if (localEvento()) {
                    <span class="pv-poster-local">{{ localEvento() }}</span>
                  }
                </div>
              }
            </div>

            <!-- Mini Área Operacional -->
            <div class="pv-operacao">
              <div class="pv-header">
                <span class="pv-pill">
                  {{ modoOperacao() === 'autoatendimento' ? 'Autoatendimento' : 'Modo Totem' }}
                </span>
                <strong class="pv-titulo">{{ tituloEvento() }}</strong>
              </div>

              <div class="pv-corpo">
                <div class="pv-camera">
                  <div class="pv-oval" [class.auto]="modoOperacao() === 'autoatendimento'"></div>
                  <span class="pv-camera-bar">
                    {{ modoOperacao() === 'autoatendimento'
                      ? '● Captura automática (' + cooldownSegundos() + 's)'
                      : 'Validar Presença' }}
                  </span>
                </div>

                <div class="pv-lateral">
                  @if (modoOperacao() === 'autoatendimento') {
                    <div class="pv-box pv-box-sucesso">
                      <span>✓ Aproxime o rosto</span>
                    </div>
                    <div class="pv-box pv-box-qr">
                      <span class="pv-qr-quadrado"></span>
                      <span>QR Cadastro</span>
                    </div>
                  } @else {
                    <div class="pv-box">
                      <span>Check-in Manual</span>
                      <span class="pv-input-fake">Nome / CPF...</span>
                    </div>
                  }
                </div>
              </div>

              <div class="pv-lista">
                <span>
                  {{ modoOperacao() === 'autoatendimento'
                    ? 'Últimas 10 Presenças Confirmadas'
                    : 'Lista de Presença • KPIs • ✓ Validar' }}
                </span>
              </div>
            </div>
          </div>

          <div class="pt-preview-rodape">
            <span class="meta">
              {{ somAtivo() ? 'Som ligado' : 'Som mudo' }} • {{ corFundo().toUpperCase() }}
            </span>
            <button
              type="button"
              class="pt-btn-abrir-totem"
              [disabled]="!podeAbrirTotem()"
              [title]="podeAbrirTotem() ? 'Abrir janela do totem para testar' : 'Abra a portaria deste evento para testar o totem'"
              (click)="abrirTotem.emit()">
              Abrir Totem para Testar
            </button>
          </div>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    .pt-layout { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(300px, 0.85fr); gap: 1.15rem; align-items: start; }
    @media (max-width: 1024px) { .pt-layout { grid-template-columns: 1fr; } }
    .pt-controles { display: flex; flex-direction: column; gap: 0.85rem; min-width: 0; }
    .pt-bloco { background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.85rem 0.95rem; }
    .pt-bloco-topo { display: flex; flex-direction: column; gap: 0.12rem; margin-bottom: 0.7rem; font-size: 0.86rem; color: var(--cor-texto-principal); }
    .pt-modos-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    @media (max-width: 640px) { .pt-modos-grade { grid-template-columns: 1fr; } }
    .pt-modo-card { text-align: left; background: var(--cor-superficie); border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-md); padding: 0.75rem 0.85rem; cursor: pointer; color: var(--cor-texto-principal); transition: border-color var(--transicao-rapida), background-color var(--transicao-rapida); }
    .pt-modo-card:hover { border-color: var(--cor-primaria-borda); }
    .pt-modo-card.ativo { border-color: var(--cor-primaria); background: var(--cor-primaria-suave); box-shadow: 0 0 0 1px var(--cor-primaria); }
    .pt-modo-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.45rem; font-size: 0.88rem; }
    .pt-modo-ativo-badge { font-size: 0.68rem; font-weight: 700; padding: 0.12rem 0.45rem; border-radius: var(--raio-pill); background: var(--cor-primaria); color: #ffffff; }
    .pt-modo-lista { margin: 0; padding-left: 1.05rem; font-size: 0.77rem; color: var(--cor-texto-secundario); display: flex; flex-direction: column; gap: 0.2rem; }
    .pt-dropzone { border-style: dashed; transition: border-color var(--transicao-rapida), background-color var(--transicao-rapida); }
    .pt-dropzone.arrastando { border-color: var(--cor-primaria); background: var(--cor-primaria-suave); }
    .pt-painel-linha { display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap; }
    .pt-thumb { width: 44px; height: 60px; object-fit: cover; border-radius: 5px; border: 1px solid var(--cor-borda-forte); background: var(--cor-escuro-fundo); }
    .pt-info { flex: 1; min-width: 170px; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.84rem; color: var(--cor-texto-principal); }
    .pt-titulo-badge { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .pt-contraste-badge { font-size: 0.7rem; font-weight: 600; padding: 0.1rem 0.45rem; border-radius: var(--raio-pill); background: var(--cor-superficie); border: 1px solid var(--cor-borda); color: var(--cor-texto-secundario); }
    .meta { margin: 0; font-size: 0.78rem; color: var(--cor-texto-suave); }
    .pt-acoes { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .pt-toggle { display: inline-flex; background: var(--cor-superficie-elevada); border-radius: var(--raio-sm); padding: 2px; gap: 2px; border: 1px solid var(--cor-borda); }
    .pt-toggle button { border: 1px solid transparent; background: transparent; color: var(--cor-texto-secundario); padding: 0.34rem 0.62rem; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .pt-toggle button.ativo { background: var(--cor-superficie); color: var(--cor-texto-principal); border-color: var(--cor-borda-forte); box-shadow: var(--sombra-card); }
    .pt-btn-imagem { background: var(--cor-superficie); color: var(--cor-texto-principal); border: 1px solid var(--cor-borda-forte); padding: 0.44rem 0.78rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-imagem:hover { background: var(--cor-superficie-elevada); }
    .pt-btn-remover { background: var(--cor-erro-fundo); color: var(--cor-erro-texto); border: 1px solid var(--cor-erro-borda); padding: 0.44rem 0.78rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-remover:hover { filter: brightness(1.08); }
    .pt-seletor-cor { display: inline-flex; align-items: center; gap: 0.45rem; background: var(--cor-superficie); border: 1px solid var(--cor-borda-forte); border-radius: var(--raio-sm); padding: 0.25rem 0.5rem; cursor: pointer; }
    .pt-seletor-cor input[type="color"] { width: 24px; height: 24px; padding: 0; border: 1px solid var(--cor-borda-forte); border-radius: 4px; background: transparent; cursor: pointer; }
    .pt-codigo-cor { font-family: var(--fonte-mono); font-size: 0.78rem; color: var(--cor-texto-corpo); }
    .pt-paleta { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .pt-swatch { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--cor-borda-forte); padding: 0; cursor: pointer; }
    .pt-swatch:hover { transform: scale(1.12); }
    .pt-swatch.ativa { border-color: var(--cor-primaria); box-shadow: 0 0 0 2px var(--cor-primaria-borda); }
    .pt-extras-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
    @media (max-width: 700px) { .pt-extras-grade { grid-template-columns: 1fr; } }
    .pt-extra-item { display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .pt-barra-rodape { display: flex; justify-content: flex-end; align-items: center; gap: 0.55rem; flex-wrap: wrap; }
    .pt-btn-evento-unico { background: var(--cor-sucesso-fundo); color: var(--cor-sucesso-texto); border: 1px solid var(--cor-sucesso-borda); padding: 0.46rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-evento-unico:hover { filter: brightness(1.08); }
    .pt-btn-lote { background: var(--cor-primaria-suave); color: var(--cor-info-texto); border: 1px solid var(--cor-primaria-borda); padding: 0.46rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-lote:hover { filter: brightness(1.08); }
    .pt-btn-reset { background: transparent; color: var(--cor-texto-secundario); border: 1px solid var(--cor-borda-forte); padding: 0.46rem 0.8rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-reset:hover { background: var(--cor-superficie-suave); color: var(--cor-texto-principal); }

    /* PRÉVIA AO VIVO 16:9 */
    .pt-preview-coluna { position: sticky; top: 1rem; min-width: 0; }
    .pt-preview-card { background: var(--cor-superficie-suave); border: 1px solid var(--cor-borda); border-radius: var(--raio-md); padding: 0.85rem; display: flex; flex-direction: column; gap: 0.7rem; }
    .pt-preview-topo { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; font-size: 0.84rem; color: var(--cor-texto-principal); }
    .pt-preview-tag { font-size: 0.72rem; font-weight: 700; padding: 0.14rem 0.5rem; border-radius: var(--raio-pill); background: var(--cor-primaria-suave); color: var(--cor-info-texto); border: 1px solid var(--cor-primaria-borda); }
    .pt-tela-preview { aspect-ratio: 16 / 10; border-radius: var(--raio-md); border: 1px solid var(--cor-borda-forte); padding: 0.65rem; display: grid; grid-template-columns: 0.34fr 0.66fr; gap: 0.55rem; color: #f8fafc; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
    .pt-tela-preview.preview-claro { color: #0f172a; box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.08); }
    .pv-poster { border-radius: 6px; overflow: hidden; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148, 163, 184, 0.25); display: flex; align-items: center; justify-content: center; }
    .pv-poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .pv-poster.pv-contain { background: transparent; border-color: transparent; }
    .pv-poster.pv-contain img { object-fit: contain; }
    .pv-poster-padrao { padding: 0.5rem; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.25rem; color: #f8fafc; }
    .pv-marca { font-size: 0.52rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #60a5fa; }
    .pv-poster-titulo { font-size: 0.64rem; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .pv-poster-sub { font-size: 0.54rem; color: #93c5fd; }
    .pv-poster-local { font-size: 0.5rem; color: #94a3b8; }
    .pv-operacao { display: flex; flex-direction: column; gap: 0.4rem; min-width: 0; }
    .pv-header { display: flex; flex-direction: column; gap: 0.14rem; border-bottom: 1px solid rgba(148, 163, 184, 0.28); padding-bottom: 0.3rem; }
    .pv-pill { align-self: flex-start; font-size: 0.5rem; font-weight: 700; text-transform: uppercase; padding: 0.08rem 0.35rem; border-radius: 999px; background: rgba(59, 130, 246, 0.22); color: #93c5fd; }
    .preview-claro .pv-pill { background: rgba(37, 99, 235, 0.14); color: #1d4ed8; }
    .pv-titulo { font-size: 0.68rem; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pv-corpo { flex: 1; display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 0.4rem; min-height: 0; }
    .pv-camera { background: #090e1a; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.25); display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 0.35rem; position: relative; }
    .pv-oval { width: 38%; aspect-ratio: 3 / 4; border: 1.5px dashed rgba(147, 197, 253, 0.85); border-radius: 50%; margin: auto; }
    .pv-oval.auto { border-style: solid; border-color: #34d399; box-shadow: 0 0 8px rgba(16, 185, 129, 0.45); }
    .pv-camera-bar { width: 100%; text-align: center; font-size: 0.52rem; font-weight: 700; color: #f8fafc; background: rgba(30, 41, 59, 0.9); border-radius: 4px; padding: 0.18rem 0.25rem; }
    .pv-lateral { display: flex; flex-direction: column; gap: 0.32rem; }
    .pv-box { flex: 1; border-radius: 6px; padding: 0.32rem 0.4rem; background: rgba(15, 23, 42, 0.42); border: 1px solid rgba(148, 163, 184, 0.26); display: flex; flex-direction: column; justify-content: center; gap: 0.18rem; font-size: 0.52rem; font-weight: 600; }
    .preview-claro .pv-box { background: rgba(255, 255, 255, 0.78); border-color: rgba(15, 23, 42, 0.14); }
    .pv-box-sucesso { border-color: rgba(16, 185, 129, 0.45); color: #6ee7b7; }
    .preview-claro .pv-box-sucesso { color: #047857; }
    .pv-box-qr { flex-direction: row; align-items: center; gap: 0.35rem; }
    .pv-qr-quadrado { width: 18px; height: 18px; border-radius: 2px; background: #ffffff; border: 2px solid #0f172a; flex-shrink: 0; }
    .pv-input-fake { display: block; padding: 0.14rem 0.25rem; border-radius: 3px; background: rgba(148, 163, 184, 0.18); opacity: 0.75; font-size: 0.48rem; }
    .pv-lista { border-radius: 5px; padding: 0.26rem 0.4rem; background: rgba(15, 23, 42, 0.42); border: 1px solid rgba(148, 163, 184, 0.24); font-size: 0.52rem; font-weight: 600; }
    .preview-claro .pv-lista { background: rgba(255, 255, 255, 0.78); border-color: rgba(15, 23, 42, 0.14); }
    .pt-preview-rodape { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .pt-btn-abrir-totem { background: var(--cor-primaria); color: #ffffff; border: none; padding: 0.44rem 0.85rem; border-radius: var(--raio-sm); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .pt-btn-abrir-totem:hover:not(:disabled) { background: var(--cor-primaria-hover); }
    .pt-btn-abrir-totem:disabled { background: var(--cor-superficie-elevada); color: var(--cor-texto-suave); border: 1px solid var(--cor-borda); cursor: not-allowed; }
  `]
})
export class PersonalizarTotemComponent {
  readonly tituloEvento = input<string>('Evento');
  readonly apresentador = input<string | null>(null);
  readonly localEvento = input<string>('');
  readonly podeAbrirTotem = input<boolean>(false);
  readonly totalEventos = input<number>(1);
  readonly imagemUrl = input<string | null>(null);
  readonly infoImagem = input<string | null>(null);
  readonly modoAjusteImagem = input<'cover' | 'contain'>('cover');
  readonly corFundo = input<string>('#0f172a');
  readonly modoOperacao = input<'atendente' | 'autoatendimento'>('atendente');
  readonly somAtivo = input<boolean>(true);
  readonly cooldownSegundos = input<number>(4);
  readonly coresSugeridas = input<CorSugeridaTotem[]>([]);

  readonly selecionarImagem = output<Event>();
  readonly soltarImagem = output<File>();
  readonly carregarPreviewImagem = output<Event>();
  readonly removerImagem = output<void>();
  readonly alterarModoAjuste = output<'cover' | 'contain'>();
  readonly alterarCorInput = output<Event>();
  readonly alterarCor = output<string>();
  readonly alterarModoOperacao = output<'atendente' | 'autoatendimento'>();
  readonly alterarSom = output<boolean>();
  readonly alterarCooldown = output<number>();
  readonly aplicarApenasNesteEvento = output<void>();
  readonly aplicarATodosEventos = output<void>();
  readonly restaurarPadrao = output<void>();
  readonly abrirTotem = output<void>();

  readonly arrastandoImagem = signal(false);

  readonly ehFundoEscuro = computed(() => {
    const hex = this.corFundo().replace('#', '').trim();
    const exp = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    if (!/^[0-9a-fA-F]{6}$/.test(exp)) return true;
    const canal = (offset: number) => {
      const v = parseInt(exp.slice(offset, offset + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4) < 0.38;
  });

  aoArrastarSobre(event: DragEvent): void {
    event.preventDefault();
    this.arrastandoImagem.set(true);
  }

  aoSairArraste(event: DragEvent): void {
    event.preventDefault();
    this.arrastandoImagem.set(false);
  }

  aoSoltarArquivo(event: DragEvent): void {
    event.preventDefault();
    this.arrastandoImagem.set(false);
    const arquivo = event.dataTransfer?.files?.[0];
    if (arquivo) {
      this.soltarImagem.emit(arquivo);
    }
  }
}
