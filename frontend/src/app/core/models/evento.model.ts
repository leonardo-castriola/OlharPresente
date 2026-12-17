export enum EnumStatusEvento {
  Agendado = 1,
  EmAndamento = 2,
  Encerrado = 3,
  Cancelado = 4
}

export interface CriarEventoAulaRequest {
  titulo: string;
  descricao: string;
  local: string;
  apresentador: string;
  dataHoraInicio: string;
  dataHoraFim: string;
  toleranciaMinutosAntes: number;
  toleranciaMinutosDepois: number;
  capacidadeMaxima: number;
}

export type AtualizarEventoAulaRequest = CriarEventoAulaRequest;

export interface AtualizarVisualTotemRequest {
  imagemBase64: string | null;
  ajusteImagem: 'cover' | 'contain';
  corFundo: string;
  modoOperacao: 'atendente' | 'autoatendimento';
  cooldownSegundos: number;
}

export interface EventoAulaResponse {
  id: string;
  titulo: string;
  descricao: string;
  local: string;
  apresentador: string;
  dataHoraInicio: string;
  dataHoraFim: string;
  capacidadeMaxima: number;
  totalInscritos: number;
  status: EnumStatusEvento;
  toleranciaMinutosAntes: number;
  toleranciaMinutosDepois: number;
  usuarioInscrito?: boolean;
  presencaRegistrada?: boolean;
  dataHoraLimiteReabertura?: string | null;
  totemImagemBase64?: string | null;
  totemAjusteImagem?: 'cover' | 'contain';
  totemCorFundo?: string;
  totemModoOperacao?: 'atendente' | 'autoatendimento';
  totemCooldownSegundos?: number;
}

export interface InscritoPresencaDto {
  inscricaoId: string;
  usuarioId: string;
  nomeCompleto: string;
  documento: string;
  presente: boolean;
  dataHoraCheckIn: string | null;
  metodoCheckIn: string | null;
  nivelConfianca: number | null;
}