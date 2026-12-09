/**
 * Gerador offline de QR Code (ISO/IEC 18004, modo Byte, correção de erro nível M, versões 1–9).
 * Sem dependências externas; retorna o caminho SVG pronto para renderização vetorial nítida.
 */

export interface QrSvgData {
  /** Quantidade de módulos por lado (incluindo zona silenciosa). */
  viewBoxSize: number;
  /** Caminho SVG (<path d="...">) contendo todos os módulos escuros. */
  pathData: string;
}

interface VersaoSpec {
  versao: number;
  tamanho: number;
  capacidadeDados: number;
  blocos: Array<{ quantidade: number; dadosPorBloco: number; ecPorBloco: number }>;
  alinhamento: number[];
}

const ESPECIFICACOES_M: VersaoSpec[] = [
  { versao: 1, tamanho: 21, capacidadeDados: 16, blocos: [{ quantidade: 1, dadosPorBloco: 16, ecPorBloco: 10 }], alinhamento: [] },
  { versao: 2, tamanho: 25, capacidadeDados: 28, blocos: [{ quantidade: 1, dadosPorBloco: 28, ecPorBloco: 16 }], alinhamento: [6, 18] },
  { versao: 3, tamanho: 29, capacidadeDados: 44, blocos: [{ quantidade: 1, dadosPorBloco: 44, ecPorBloco: 26 }], alinhamento: [6, 22] },
  { versao: 4, tamanho: 33, capacidadeDados: 64, blocos: [{ quantidade: 2, dadosPorBloco: 32, ecPorBloco: 18 }], alinhamento: [6, 26] },
  { versao: 5, tamanho: 37, capacidadeDados: 86, blocos: [{ quantidade: 2, dadosPorBloco: 43, ecPorBloco: 24 }], alinhamento: [6, 30] },
  { versao: 6, tamanho: 41, capacidadeDados: 108, blocos: [{ quantidade: 4, dadosPorBloco: 27, ecPorBloco: 16 }], alinhamento: [6, 34] },
  { versao: 7, tamanho: 45, capacidadeDados: 124, blocos: [{ quantidade: 4, dadosPorBloco: 31, ecPorBloco: 18 }], alinhamento: [6, 22, 38] },
  {
    versao: 8,
    tamanho: 49,
    capacidadeDados: 154,
    blocos: [
      { quantidade: 2, dadosPorBloco: 38, ecPorBloco: 22 },
      { quantidade: 2, dadosPorBloco: 39, ecPorBloco: 22 }
    ],
    alinhamento: [6, 24, 42]
  },
  {
    versao: 9,
    tamanho: 53,
    capacidadeDados: 182,
    blocos: [
      { quantidade: 3, dadosPorBloco: 36, ecPorBloco: 22 },
      { quantidade: 2, dadosPorBloco: 37, ecPorBloco: 22 }
    ],
    alinhamento: [6, 26, 46]
  }
];

// Tabelas de GF(256) com polinômio primitivo 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGerador(grau: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < grau; i++) {
    const proximo = new Uint8Array(poly.length + 1);
    const raiz = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      proximo[j] ^= poly[j];
      proximo[j + 1] ^= gfMul(poly[j], raiz);
    }
    poly = proximo;
  }
  return poly;
}

function rsCalcularEc(dados: Uint8Array, numEc: number): Uint8Array {
  const gen = rsGerador(numEc);
  const res = new Uint8Array(numEc);
  for (let i = 0; i < dados.length; i++) {
    const fator = dados[i] ^ res[0];
    res.copyWithin(0, 1);
    res[numEc - 1] = 0;
    if (fator !== 0) {
      for (let j = 0; j < numEc; j++) {
        res[j] ^= gfMul(gen[j + 1], fator);
      }
    }
  }
  return res;
}

function codificarBytesUtf8(texto: string): Uint8Array {
  return new TextEncoder().encode(texto);
}

function montarCodewords(bytes: Uint8Array, spec: VersaoSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (valor: number, comprimento: number) => {
    for (let i = comprimento - 1; i >= 0; i--) {
      bits.push((valor >>> i) & 1);
    }
  };

  // Modo Byte (0100) + tamanho em 8 bits (válido para versões 1–9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const capacidadeBits = spec.capacidadeDados * 8;
  // Terminador (até 4 zeros)
  const terminador = Math.min(4, capacidadeBits - bits.length);
  for (let i = 0; i < terminador; i++) bits.push(0);

  // Alinhamento a múltiplo de 8 bits
  while (bits.length % 8 !== 0) bits.push(0);

  const dados = new Uint8Array(spec.capacidadeDados);
  const preenchidos = bits.length / 8;
  for (let i = 0; i < preenchidos; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    dados[i] = byte;
  }

  // Bytes de preenchimento alternados (0xEC, 0x11)
  let padToggle = true;
  for (let i = preenchidos; i < spec.capacidadeDados; i++) {
    dados[i] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }

  // Divide em blocos RS e intercala dados + EC
  const blocosDados: Uint8Array[] = [];
  const blocosEc: Uint8Array[] = [];
  let offset = 0;
  let maxDadosBloco = 0;
  let maxEcBloco = 0;

  for (const grupo of spec.blocos) {
    for (let k = 0; k < grupo.quantidade; k++) {
      const fatia = dados.slice(offset, offset + grupo.dadosPorBloco);
      offset += grupo.dadosPorBloco;
      blocosDados.push(fatia);
      blocosEc.push(rsCalcularEc(fatia, grupo.ecPorBloco));
      if (grupo.dadosPorBloco > maxDadosBloco) maxDadosBloco = grupo.dadosPorBloco;
      if (grupo.ecPorBloco > maxEcBloco) maxEcBloco = grupo.ecPorBloco;
    }
  }

  const resultado: number[] = [];
  for (let i = 0; i < maxDadosBloco; i++) {
    for (const bloco of blocosDados) {
      if (i < bloco.length) resultado.push(bloco[i]);
    }
  }
  for (let i = 0; i < maxEcBloco; i++) {
    for (const ec of blocosEc) {
      if (i < ec.length) resultado.push(ec[i]);
    }
  }

  return new Uint8Array(resultado);
}

function aplicarMascara(mascara: number, r: number, c: number): boolean {
  switch (mascara) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function calcularBitsFormatoM(mascara: number): number {
  // Nível M = 00
  const dados = mascara & 0x7;
  let rem = dados << 10;
  for (let i = 4; i >= 0; i--) {
    if (rem & (1 << (i + 10))) {
      rem ^= 0x537 << i;
    }
  }
  return ((dados << 10) | rem) ^ 0x5412;
}

function calcularBitsVersao(versao: number): number {
  let rem = versao << 12;
  for (let i = 5; i >= 0; i--) {
    if (rem & (1 << (i + 12))) {
      rem ^= 0x1f25 << i;
    }
  }
  return (versao << 12) | rem;
}

function criarMatrizBase(spec: VersaoSpec): { modulos: boolean[][]; reservado: boolean[][] } {
  const n = spec.tamanho;
  const modulos = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const reservado = Array.from({ length: n }, () => Array<boolean>(n).fill(false));

  const marcar = (r: number, c: number, escuro: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modulos[r][c] = escuro;
      reservado[r][c] = true;
    }
  };

  // 3 padrões localizadores (finders) + separadores
  const desenharFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const escuro = dist !== 2 && dist !== 4;
        marcar(r, c, escuro);
      }
    }
  };

  desenharFinder(0, 0);
  desenharFinder(0, n - 7);
  desenharFinder(n - 7, 0);

  // Padrões de sincronismo (timing)
  for (let i = 8; i < n - 8; i++) {
    marcar(6, i, i % 2 === 0);
    marcar(i, 6, i % 2 === 0);
  }

  // Padrões de alinhamento
  const coords = spec.alinhamento;
  for (const rCentro of coords) {
    for (const cCentro of coords) {
      const sobrepoeFinder =
        (rCentro <= 8 && cCentro <= 8) ||
        (rCentro <= 8 && cCentro >= n - 9) ||
        (rCentro >= n - 9 && cCentro <= 8);
      if (sobrepoeFinder) continue;

      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          marcar(rCentro + dr, cCentro + dc, dist !== 1);
        }
      }
    }
  }

  // Reserva áreas de informação de formato + módulo escuro fixo
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reservado[8][i] = true;
      reservado[i][8] = true;
    }
  }
  for (let i = n - 8; i < n; i++) {
    reservado[8][i] = true;
    reservado[i][8] = true;
  }
  marcar(n - 8, 8, true);

  // Informação de versão (V7+)
  if (spec.versao >= 7) {
    const bitsVersao = calcularBitsVersao(spec.versao);
    for (let i = 0; i < 18; i++) {
      const escuro = ((bitsVersao >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      marcar(a, b, escuro);
      marcar(b, a, escuro);
    }
  }

  return { modulos, reservado };
}

function gravarFormato(modulos: boolean[][], mascara: number): void {
  const n = modulos.length;
  const bits = calcularBitsFormatoM(mascara);
  const bit = (idx: number) => ((bits >>> idx) & 1) === 1;

  // Cópia 1 (ao redor do localizador superior esquerdo)
  for (let i = 0; i <= 5; i++) modulos[8][i] = bit(14 - i);
  modulos[8][7] = bit(8);
  modulos[8][8] = bit(7);
  modulos[7][8] = bit(6);
  for (let i = 0; i <= 5; i++) modulos[5 - i][8] = bit(5 - i);

  // Cópia 2 (inferior esquerdo e superior direito)
  for (let i = 0; i < 7; i++) modulos[n - 1 - i][8] = bit(14 - i);
  for (let i = 0; i < 8; i++) modulos[8][n - 8 + i] = bit(7 - i);
}

function calcularPenalidade(modulos: boolean[][]): number {
  const n = modulos.length;
  let score = 0;

  // Regra 1: sequências >= 5 iguais em linhas e colunas
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (modulos[r][c] === modulos[r][c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (modulos[r][c] === modulos[r - 1][c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }

  // Regra 2: blocos 2x2 da mesma cor
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = modulos[r][c];
      if (v === modulos[r][c + 1] && v === modulos[r + 1][c] && v === modulos[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Regra 4: equilíbrio entre módulos escuros e claros
  let escuros = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modulos[r][c]) escuros++;
    }
  }
  const proporcao = Math.abs((escuros * 100) / (n * n) - 50);
  score += Math.floor(proporcao / 5) * 10;

  return score;
}

export function gerarQrCodeSvg(texto: string, zonaSilenciosa = 4): QrSvgData {
  const bytes = codificarBytesUtf8(texto);
  const spec = ESPECIFICACOES_M.find((s) => bytes.length <= s.capacidadeDados - 2);
  if (!spec) {
    throw new Error('Conteúdo excede a capacidade máxima do gerador de QR Code offline (180 bytes).');
  }

  const codewords = montarCodewords(bytes, spec);
  const { modulos: base, reservado } = criarMatrizBase(spec);
  const n = spec.tamanho;

  // Escreve bits de dados em zigue-zague (direita -> esquerda)
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let subindo = true;

  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < n; step++) {
      const row = subindo ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reservado[row][c]) continue;
        let bit = false;
        if (bitIndex < totalBits) {
          bit = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
        base[row][c] = bit;
      }
    }
    subindo = !subindo;
  }

  // Avalia as 8 máscaras oficiais e escolhe a de menor penalidade
  let melhorMascara = 0;
  let menorPenalidade = Number.POSITIVE_INFINITY;
  let melhorMatriz: boolean[][] = base;

  for (let m = 0; m < 8; m++) {
    const candidata = base.map((linha, r) =>
      linha.map((valor, c) => (reservado[r][c] ? valor : valor !== aplicarMascara(m, r, c)))
    );
    gravarFormato(candidata, m);
    const p = calcularPenalidade(candidata);
    if (p < menorPenalidade) {
      menorPenalidade = p;
      melhorMascara = m;
      melhorMatriz = candidata;
    }
  }

  gravarFormato(melhorMatriz, melhorMascara);

  const partes: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (melhorMatriz[r][c]) {
        partes.push(`M${c + zonaSilenciosa},${r + zonaSilenciosa}h1v1h-1z`);
      }
    }
  }

  return {
    viewBoxSize: n + zonaSilenciosa * 2,
    pathData: partes.join('')
  };
}
