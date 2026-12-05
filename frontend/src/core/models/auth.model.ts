export enum EnumPerfilUsuario {
  Administrador = 1,
  Participante = 2
}

export interface RegistrarUsuarioRequest {
  nomeCompleto: string;
  email: string;
  documento: string;
  senha: string;
  perfil: EnumPerfilUsuario;
}

export interface LoginRequest {
  email: string;
  senha: string;
}

export interface AuthResponse {
  usuarioId: string;
  nomeCompleto: string;
  email: string;
  perfil: EnumPerfilUsuario;
  token: string;
}