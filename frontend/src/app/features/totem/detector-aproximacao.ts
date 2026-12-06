export type EstadoDeteccaoAproximacao = 'vazio' | 'aproximando' | 'capturar';

/**
 * Detector leve client-side de aproximação e estabilidade na região central da câmera.
 * Evita enviar requisições em loop quando o totem de autoatendimento está vazio.
 */
export class DetectorAproximacaoRosto {
  private referenciaFundo: Float32Array | null = null;
  private frameAnterior: Uint8Array | null = null;
  private ciclosEstaveisComPresenca = 0;
  private aguardandoSaida = false;

  constructor(
    private readonly limiarPresenca = 18,
    private readonly limiarEstavel = 10,
    private readonly limiarNovaEntrada = 16,
    private readonly ciclosNecessarios = 2
  ) {}

  resetar(): void {
    this.referenciaFundo = null;
    this.frameAnterior = null;
    this.ciclosEstaveisComPresenca = 0;
    this.aguardandoSaida = false;
  }

  marcarCapturaRealizada(): void {
    this.ciclosEstaveisComPresenca = 0;
    this.aguardandoSaida = true;
  }

  avaliarAmostra(luminancias: Uint8Array): EstadoDeteccaoAproximacao {
    if (luminancias.length === 0) return 'vazio';

    if (!this.referenciaFundo || this.referenciaFundo.length !== luminancias.length) {
      this.referenciaFundo = new Float32Array(luminancias.length);
      for (let i = 0; i < luminancias.length; i++) {
        this.referenciaFundo[i] = luminancias[i];
      }
      this.frameAnterior = new Uint8Array(luminancias);
      this.ciclosEstaveisComPresenca = 0;
      this.aguardandoSaida = false;
      return 'vazio';
    }

    const anterior = this.frameAnterior!;
    let somaDiffFundo = 0;
    let somaDiffMovimento = 0;

    for (let i = 0; i < luminancias.length; i++) {
      const atual = luminancias[i];
      somaDiffFundo += Math.abs(atual - this.referenciaFundo[i]);
      somaDiffMovimento += Math.abs(atual - anterior[i]);
      anterior[i] = atual;
    }

    const diffFundo = somaDiffFundo / luminancias.length;
    const diffMovimento = somaDiffMovimento / luminancias.length;

    if (this.aguardandoSaida) {
      // Pessoa saiu da frente da câmera -> libera imediatamente para o próximo participante
      if (diffFundo < this.limiarPresenca * 0.65) {
        this.aguardandoSaida = false;
        this.ciclosEstaveisComPresenca = 0;
        return 'vazio';
      }

      // Novo movimento relevante na moldura (troca de participante na fila)
      if (diffMovimento >= this.limiarNovaEntrada) {
        this.aguardandoSaida = false;
        this.ciclosEstaveisComPresenca = 0;
        return 'aproximando';
      }

      return 'vazio';
    }

    if (diffFundo < this.limiarPresenca) {
      // Cena vazia: adapta gradualmente a iluminação ambiente sem disparar captura
      for (let i = 0; i < luminancias.length; i++) {
        this.referenciaFundo[i] = this.referenciaFundo[i] * 0.95 + luminancias[i] * 0.05;
      }
      this.ciclosEstaveisComPresenca = 0;
      return 'vazio';
    }

    // Presença detectada na moldura oval
    if (diffMovimento <= this.limiarEstavel) {
      this.ciclosEstaveisComPresenca++;
      if (this.ciclosEstaveisComPresenca >= this.ciclosNecessarios) {
        this.ciclosEstaveisComPresenca = 0;
        this.aguardandoSaida = true;
        return 'capturar';
      }
    } else {
      this.ciclosEstaveisComPresenca = 0;
    }

    return 'aproximando';
  }
}

/**
 * Extrai luminância apenas da região central (moldura oval do rosto) a partir de um ImageData reduzido.
 */
export function extrairLuminanciasRoiCentral(imageData: ImageData): Uint8Array {
  const { width, height, data } = imageData;
  const xInicio = Math.floor(width * 0.25);
  const xFim = Math.ceil(width * 0.75);
  const yInicio = Math.floor(height * 0.15);
  const yFim = Math.ceil(height * 0.85);

  const larguraRoi = Math.max(0, xFim - xInicio);
  const alturaRoi = Math.max(0, yFim - yInicio);
  const resultado = new Uint8Array(larguraRoi * alturaRoi);

  let idx = 0;
  for (let y = yInicio; y < yFim; y++) {
    for (let x = xInicio; x < xFim; x++) {
      const offset = (y * width + x) * 4;
      const lum = Math.round(data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114);
      resultado[idx++] = lum;
    }
  }

  return resultado;
}
