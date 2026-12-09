import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';
import { BotaoTemaComponent } from '../../shared/botao-tema.component';

@Component({
  selector: 'app-autenticacao',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, BotaoTemaComponent],
  template: `
    <div class="auth-container">
      <div class="auth-topo-tema">
        <app-botao-tema />
      </div>
      <div class="auth-card">
        <header class="auth-header">
          <span class="auth-pill">Reconhecimento Facial & LGPD</span>
          <h1>OlharPresente</h1>
          <p>Entre com sua conta de Participante ou Administrador</p>
        </header>

        @if (mensagemErro()) {
          <div class="alerta-erro" role="alert" aria-live="assertive">
            <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ mensagemErro() }}</span>
          </div>
        }

        <form [formGroup]="formLogin" (ngSubmit)="enviarLogin()" class="auth-formulario">
          <label>
            E-mail
            <input type="email" formControlName="email" autocomplete="email" placeholder="seu@email.com" />
          </label>

          <label>
            Senha
            <div class="campo-senha">
              <input
                [type]="mostrarSenha() ? 'text' : 'password'"
                formControlName="senha"
                autocomplete="current-password"
                placeholder="••••••" />
              <button
                type="button"
                class="btn-toggle-senha"
                (click)="alternarVisibilidadeSenha()"
                [attr.aria-label]="mostrarSenha() ? 'Ocultar senha' : 'Revelar senha'"
                [attr.aria-pressed]="mostrarSenha()"
                [title]="mostrarSenha() ? 'Ocultar senha' : 'Revelar senha'">
                @if (mostrarSenha()) {
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                } @else {
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                }
              </button>
            </div>
          </label>

          <button type="submit" class="btn-primario" [disabled]="carregando() || formLogin.invalid">
            {{ carregando() ? 'Autenticando...' : 'Acessar Plataforma' }}
          </button>
        </form>

        <div class="auth-divisor">
          Ainda não possui conta? Selecione sua área de cadastro:
        </div>

        <nav class="auth-links-cadastro" aria-label="Áreas independentes de cadastro">
          <a routerLink="/cadastro/participante" class="auth-link-card">
            <strong>Sou Participante</strong>
            <span>Inscrever-se em eventos e cadastrar biometria</span>
          </a>
          <a routerLink="/cadastro/administrador" class="auth-link-card">
            <strong>Sou Administrador</strong>
            <span>Criar eventos, operar portaria e gerar PDFs</span>
          </a>
        </nav>
      </div>
    </div>
  `
})
export class AutenticacaoComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly EnumPerfilUsuario = EnumPerfilUsuario;
  readonly carregando = signal(false);
  readonly mensagemErro = signal<string | null>(null);
  readonly mostrarSenha = signal(false);

  readonly formLogin = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]]
  });

  alternarVisibilidadeSenha(): void {
    this.mostrarSenha.update((atual) => !atual);
  }

  enviarLogin(): void {
    if (this.formLogin.invalid) return;
    this.carregando.set(true);
    this.mensagemErro.set(null);

    this.authService.login(this.formLogin.getRawValue()).subscribe({
      next: (res) => this.redirecionarPorPerfil(res.perfil),
      error: (err) => {
        this.mensagemErro.set(err.error?.erro ?? 'Falha ao realizar login.');
        this.carregando.set(false);
      }
    });
  }

  private redirecionarPorPerfil(perfil: EnumPerfilUsuario): void {
    this.carregando.set(false);
    if (perfil === EnumPerfilUsuario.Administrador) {
      this.router.navigate(['/admin']);
    } else {
      this.router.navigate(['/participante']);
    }
  }
}
