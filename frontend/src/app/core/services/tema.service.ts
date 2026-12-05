import { Injectable, computed, signal } from '@angular/core';

export type TemaInterface = 'claro' | 'escuro';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private static readonly CHAVE_STORAGE = 'olhar_presente_tema';

  readonly temaAtual = signal<TemaInterface>(this.carregarTemaInicial());
  readonly ehEscuro = computed(() => this.temaAtual() === 'escuro');

  constructor() {
    this.aplicarNoDocumento(this.temaAtual());
  }

  alternarTema(): void {
    this.definirTema(this.ehEscuro() ? 'claro' : 'escuro');
  }

  definirTema(tema: TemaInterface): void {
    this.temaAtual.set(tema);
    this.aplicarNoDocumento(tema);
    try {
      localStorage.setItem(TemaService.CHAVE_STORAGE, tema);
    } catch {
      // Ignora indisponibilidade de storage em modo privado restrito
    }
  }

  private carregarTemaInicial(): TemaInterface {
    try {
      const salvo = localStorage.getItem(TemaService.CHAVE_STORAGE);
      if (salvo === 'escuro' || salvo === 'claro') {
        return salvo;
      }
    } catch {
      // Ignora erro de leitura do storage
    }
    return 'claro';
  }

  private aplicarNoDocumento(tema: TemaInterface): void {
    if (typeof document === 'undefined') return;
    if (tema === 'escuro') {
      document.documentElement.setAttribute('data-tema', 'escuro');
    } else {
      document.documentElement.removeAttribute('data-tema');
    }
  }
}
