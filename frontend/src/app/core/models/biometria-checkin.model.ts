export interface CadastroBiometriaResponse {
  usuarioId: string;
  confiancaDeteccao: number;
  atualizadoEm: string;
  mensagem: string;
  versaoTermoConsentimento?: string;
  dataExpiracaoRetencao?: string;
}

export interface TermoConsentimentoBiometriaResponse {
  versaoTermo: string;
  finalidadeTratamento: string;
  diasRetencao: number;
  avisoDescarteImagem: string;
  avisoRevogacao: string;
}

export interface CheckInFallbackManualRequest {
  documentoParticipante: string;
}

export interface CheckInResponse {
  presencaConfirmada: boolean;
  jaEstavaRegistrado: boolean;
  usuarioId: string;
  nomeParticipante: string;
  dataHoraCheckIn: string;
  metodo: string;
  nivelConfianca: number | null;
  mensagem: string;
}

export interface NotificacaoCheckInDto {
  eventoAulaId: string;
  usuarioId: string;
  nomeParticipante: string;
  documento: string;
  dataHoraCheckIn: string;
  metodo: string;
  nivelConfianca: number | null;
}