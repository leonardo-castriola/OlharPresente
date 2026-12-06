import {
  DetectorAproximacaoRosto,
  extrairLuminanciasRoiCentral
} from './detector-aproximacao';

describe('DetectorAproximacaoRosto', () => {
  const criarAmostra = (valor: number, tamanho = 100): Uint8Array =>
    new Uint8Array(tamanho).fill(valor);

  it('mantém estado vazio sem disparar captura quando a câmera está vazia ou com ruído leve', () => {
    const detector = new DetectorAproximacaoRosto();

    expect(detector.avaliarAmostra(criarAmostra(100))).toBe('vazio');
    expect(detector.avaliarAmostra(criarAmostra(102))).toBe('vazio');
    expect(detector.avaliarAmostra(criarAmostra(99))).toBe('vazio');
    expect(detector.avaliarAmostra(criarAmostra(101))).toBe('vazio');
  });

  it('dispara captura uma única vez ao estabilizar aproximação e só volta a capturar após saída ou nova pessoa', () => {
    const detector = new DetectorAproximacaoRosto();

    // Calibração de fundo (100)
    expect(detector.avaliarAmostra(criarAmostra(100))).toBe('vazio');

    // Participante 1 se aproxima (movimento ainda variando)
    expect(detector.avaliarAmostra(criarAmostra(145))).toBe('aproximando');

    // Participante 1 estabiliza na moldura (2 ciclos estáveis -> dispara 1x)
    expect(detector.avaliarAmostra(criarAmostra(148))).toBe('aproximando');
    expect(detector.avaliarAmostra(criarAmostra(147))).toBe('capturar');

    // Continua parado na frente da câmera -> NÃO dispara em loop
    expect(detector.avaliarAmostra(criarAmostra(147))).toBe('vazio');
    expect(detector.avaliarAmostra(criarAmostra(148))).toBe('vazio');

    // Participante 1 sai da câmera (volta ao fundo ~100)
    expect(detector.avaliarAmostra(criarAmostra(101))).toBe('vazio');

    // Participante 2 chega e estabiliza -> dispara nova captura
    expect(detector.avaliarAmostra(criarAmostra(160))).toBe('aproximando');
    expect(detector.avaliarAmostra(criarAmostra(162))).toBe('aproximando');
    expect(detector.avaliarAmostra(criarAmostra(161))).toBe('capturar');
  });

  it('extrai apenas os pixels da região central (moldura oval)', () => {
    const width = 20;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4).fill(200);
    const roi = extrairLuminanciasRoiCentral({ width, height, data } as ImageData);

    // 50% largura (10) x 70% altura (14) = 140 pixels
    expect(roi.length).toBe(140);
    expect(roi[0]).toBe(200);
  });
});
