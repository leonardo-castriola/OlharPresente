import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  EnumPerfilUsuario,
  LoginRequest,
  RegistrarAdministradorRequest,
  RegistrarUsuarioRequest
} from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly storageKey = 'olhar_presente_sessao';

  private readonly sessaoSignal = signal<AuthResponse | null>(this.carregarSessaoStorage());

  readonly usuarioAtual = this.sessaoSignal.asReadonly();
  readonly estaAutenticado = computed(() => this.sessaoSignal() !== null);
  readonly ehAdministrador = computed(
    () => this.sessaoSignal()?.perfil === EnumPerfilUsuario.Administrador
  );

  registrar(dados: RegistrarUsuarioRequest) {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/autenticacao/registrar`, dados)
      .pipe(tap((resposta) => this.salvarSessao(resposta)));
  }

  registrarAdministrador(dados: RegistrarAdministradorRequest) {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/autenticacao/registrar-administrador`, dados)
      .pipe(tap((resposta) => this.salvarSessao(resposta)));
  }

  login(dados: LoginRequest) {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/autenticacao/login`, dados)
      .pipe(tap((resposta) => this.salvarSessao(resposta)));
  }

  logout(): void {
    localStorage.removeItem(this.storageKey);
    this.sessaoSignal.set(null);
    this.router.navigate(['/login']);
  }

  obterToken(): string | null {
    return this.sessaoSignal()?.token ?? null;
  }

  private salvarSessao(sessao: AuthResponse): void {
    localStorage.setItem(this.storageKey, JSON.stringify(sessao));
    this.sessaoSignal.set(sessao);
  }

  private carregarSessaoStorage(): AuthResponse | null {
    const bruto = localStorage.getItem(this.storageKey);
    if (!bruto) return null;

    try {
      return JSON.parse(bruto) as AuthResponse;
    } catch {
      localStorage.removeItem(this.storageKey);
      return null;
    }
  }
}