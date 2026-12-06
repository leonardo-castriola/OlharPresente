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