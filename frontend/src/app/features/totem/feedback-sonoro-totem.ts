/**
 * Feedback sonoro leve via Web Audio API para o Totem de Autoatendimento.
 * Não depende de arquivos MP3 externos e ignora falhas caso o navegador bloqueie áudio.
 */
export class FeedbackSonoroTotem {
  private contexto: AudioContext | null = null;

  private obterContexto(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (typeof ctor !== 'function') return null;

    try {
      if (!this.contexto) {
        this.contexto = new ctor();
      }
      if (this.contexto.state === 'suspended') {
        void this.contexto.resume();
      }
      return this.contexto;
    } catch {
      return null;
    }
  }

  private tocarNota(
    ctx: AudioContext,
    frequenciaHz: number,
    inicioOffsetSeg: number,
    duracaoSeg: number,
    tipo: OscillatorType = 'sine',
    volume = 0.16
  ): void {
    const agora = ctx.currentTime + inicioOffsetSeg;
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(frequenciaHz, agora);

    ganho.gain.setValueAtTime(0.0001, agora);
    ganho.gain.exponentialRampToValueAtTime(volume, agora + 0.015);
    ganho.gain.exponentialRampToValueAtTime(0.0001, agora + duracaoSeg);

    osc.connect(ganho);
    ganho.connect(ctx.destination);

    osc.start(agora);
    osc.stop(agora + duracaoSeg + 0.02);
  }

  tocarSucesso(): void {
    const ctx = this.obterContexto();
    if (!ctx) return;
    this.tocarNota(ctx, 587.33, 0, 0.11, 'sine', 0.15); // D5
    this.tocarNota(ctx, 880.0, 0.1, 0.16, 'sine', 0.17); // A5
  }

  tocarAviso(): void {
    const ctx = this.obterContexto();
    if (!ctx) return;
    this.tocarNota(ctx, 523.25, 0, 0.09, 'triangle', 0.12); // C5
    this.tocarNota(ctx, 523.25, 0.12, 0.1, 'triangle', 0.12);
  }

  tocarErro(): void {
    const ctx = this.obterContexto();
    if (!ctx) return;
    this.tocarNota(ctx, 250, 0, 0.13, 'sine', 0.14);
    this.tocarNota(ctx, 195, 0.12, 0.16, 'sine', 0.14);
  }

  destruir(): void {
    if (this.contexto) {
      void this.contexto.close().catch(() => {});
      this.contexto = null;
    }
  }
}
