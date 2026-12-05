import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';
import { BotaoTemaComponent } from '../../shared/botao-tema.component';

@Component({
  selector: 'app-autenticacao',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotaoTemaComponent],
  template: `
    <div class="auth-container">
      <div class="auth-topo-tema">
        <app-botao-tema />
      </div>
      <div class="auth-card">
        <header class="auth-header">
          <span class="auth-pill">Reconhecimento Facial & LGPD</span>
          <h1>OlharPresente</h1>
          <p>Controle de presença inteligente para eventos e aulas</p>
        </header>

        <div class="tabs" role="tablist" aria-label="Modo de acesso">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="!modoRegistro()"
            [class.ativa]="modoRegistro() === false"
            (click)="alternarModo(false)">
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="modoRegistro()"
            [class.ativa]="modoRegistro() === true"
            (click)="alternarModo(true)">
            Criar Conta
          </button>
        </div>

        @if (mensagemErro()) {
          <div class="alerta-erro" role="alert" aria-live="assertive">
            <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ mensagemErro() }}</span>
          </div>
        }

        @if (!modoRegistro()) {
          <form [formGroup]="formLogin" (ngSubmit)="enviarLogin()" class="formulario">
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
        } @else {
          <form [formGroup]="formRegistro" (ngSubmit)="enviarRegistro()" class="formulario">
            <label>
              Nome Completo
              <input type="text" formControlName="nomeCompleto" placeholder="Ex: Leo Castriola" />
            </label>

            <label>
              E-mail
              <input type="email" formControlName="email" placeholder="seu@email.com" />
            </label>

            <label>
              CPF ou Matrícula
              <input type="text" formControlName="documento" placeholder="Somente números" />
            </label>

            <label>
              Senha (mínimo 6 caracteres)
              <div class="campo-senha">
                <input
                  [type]="mostrarSenha() ? 'text' : 'password'"
                  formControlName="senha"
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

            <button type="submit" class="btn-primario" [disabled]="carregando() || formRegistro.invalid">
              {{ carregando() ? 'Cadastrando...' : 'Finalizar Cadastro' }}
            </button>
          </form>
        }
      </div>
    </div>
  `,
  styles: [`
    .auth-container {
      position: relative;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--cor-fundo-auth);
      padding: 1.5rem;
    }
    .auth-topo-tema {
      position: absolute;
      top: 1.25rem;
      right: 1.25rem;
    }
    .auth-card {
      background: var(--cor-superficie);
      width: 100%;
      max-width: 440px;
      border-radius: var(--raio-lg);
      padding: 2.15rem;
      border: 1px solid var(--cor-borda);
      box-shadow: var(--sombra-elevada);
    }
    .auth-header { text-align: center; margin-bottom: 1.5rem; }
    .auth-pill {
      display: inline-block;
      background: var(--cor-primaria-suave);
      color: var(--cor-primaria-hover);
      border: 1px solid var(--cor-primaria-borda);
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding: 0.2rem 0.65rem;
      border-radius: var(--raio-pill);
      margin-bottom: 0.65rem;
    }
    .auth-header h1 { margin: 0; color: var(--cor-texto-principal); font-size: 1.75rem; }
    .auth-header p { margin: 0.3rem 0 0; color: var(--cor-texto-secundario); font-size: 0.92rem; }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.45rem;
      background: var(--cor-superficie-elevada);
      padding: 0.25rem;
      border-radius: var(--raio-md);
      margin-bottom: 1.25rem;
    }
    .tabs button {
      border: none;
      background: transparent;
      min-height: 40px;
      padding: 0.6rem;
      border-radius: var(--raio-sm);
      font-weight: 600;
      color: var(--cor-texto-secundario);
      cursor: pointer;
    }
    .tabs button.ativa {
      background: var(--cor-superficie);
      color: var(--cor-primaria);
      box-shadow: var(--sombra-card);
    }
    .formulario { display: flex; flex-direction: column; gap: 1rem; }
    label { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.875rem; font-weight: 600; color: var(--cor-texto-corpo); }
    input, select {
      min-height: 44px;
      padding: 0.68rem 0.8rem;
      border: 1px solid var(--cor-borda-forte);
      border-radius: var(--raio-sm);
      font-size: 0.95rem;
      color: var(--cor-texto-principal);
      background: var(--cor-superficie);
    }
    .campo-senha { position: relative; display: flex; align-items: center; }
    .campo-senha input { width: 100%; padding-right: 2.85rem; }
    .btn-toggle-senha {
      position: absolute;
      right: 0.45rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.15rem;
      height: 2.15rem;
      border: none;
      border-radius: 5px;
      background: transparent;
      color: var(--cor-texto-suave);
      cursor: pointer;
    }
    .btn-toggle-senha:hover { color: var(--cor-texto-principal); background: var(--cor-superficie-elevada); }
    .btn-primario { margin-top: 0.5rem; min-height: 46px; font-size: 0.96rem; }
    .alerta-erro {
      display: flex;
      align-items: flex-start;
      gap: 0.6rem;
      background: var(--cor-erro-fundo);
      color: var(--cor-erro-texto);
      border: 1px solid var(--cor-erro-borda);
      padding: 0.8rem 0.9rem;
      border-radius: var(--raio-sm);
      font-size: 0.875rem;
      margin-bottom: 1rem;
    }
  `]
})
export class AutenticacaoComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly EnumPerfilUsuario = EnumPerfilUsuario;
  readonly modoRegistro = signal(false);
  readonly carregando = signal(false);
  readonly mensagemErro = signal<string | null>(null);
  readonly mostrarSenha = signal(false);

  readonly formLogin = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]]
  });

  readonly formRegistro = this.fb.nonNullable.group({
    nomeCompleto: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    documento: ['', [Validators.required, Validators.minLength(5)]],
    senha: ['', [Validators.required, Validators.minLength(6)]]
  });

  alternarModo(registro: boolean): void {
    this.modoRegistro.set(registro);
    this.mensagemErro.set(null);
    this.mostrarSenha.set(false);
  }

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

  enviarRegistro(): void {
    if (this.formRegistro.invalid) return;
    this.carregando.set(true);
    this.mensagemErro.set(null);

    this.authService.registrar(this.formRegistro.getRawValue()).subscribe({
      next: (res) => this.redirecionarPorPerfil(res.perfil),
      error: (err) => {
        this.mensagemErro.set(err.error?.erro ?? 'Erro ao cadastrar usuário.');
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