import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';

@Component({
  selector: 'app-autenticacao',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="auth-container">
      <div class="auth-card">
        <header class="auth-header">
          <h1>OlharPresente</h1>
          <p>Controle de presença inteligente para eventos e aulas</p>
        </header>

        <div class="tabs">
          <button
            type="button"
            [class.ativa]="modoRegistro() === false"
            (click)="alternarModo(false)">
            Entrar
          </button>
          <button
            type="button"
            [class.ativa]="modoRegistro() === true"
            (click)="alternarModo(true)">
            Criar Conta
          </button>
        </div>

        @if (mensagemErro()) {
          <div class="alerta-erro">{{ mensagemErro() }}</div>
        }

        @if (!modoRegistro()) {
          <form [formGroup]="formLogin" (ngSubmit)="enviarLogin()" class="formulario">
            <label>
              E-mail
              <input type="email" formControlName="email" placeholder="seu@email.com" />
            </label>

            <label>
              Senha
              <input type="password" formControlName="senha" placeholder="••••••" />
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
              Perfil de Acesso
              <select formControlName="perfil">
                <option [ngValue]="EnumPerfilUsuario.Participante">Participante / Aluno</option>
                <option [ngValue]="EnumPerfilUsuario.Administrador">Administrador / Organizador</option>
              </select>
            </label>

            <label>
              Senha (mínimo 6 caracteres)
              <input type="password" formControlName="senha" placeholder="••••••" />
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
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f172a;
      padding: 1.5rem;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .auth-card {
      background: #ffffff;
      width: 100%;
      max-width: 420px;
      border-radius: 12px;
      padding: 2rem;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3);
    }
    .auth-header { text-align: center; margin-bottom: 1.5rem; }
    .auth-header h1 { margin: 0; color: #0f172a; font-size: 1.75rem; }
    .auth-header p { margin: 0.25rem 0 0; color: #64748b; font-size: 0.9rem; }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
      background: #f1f5f9;
      padding: 0.25rem;
      border-radius: 8px;
      margin-bottom: 1.25rem;
    }
    .tabs button {
      border: none;
      background: transparent;
      padding: 0.6rem;
      border-radius: 6px;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
    }
    .tabs button.ativa {
      background: #ffffff;
      color: #2563eb;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .formulario { display: flex; flex-direction: column; gap: 1rem; }
    label { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.875rem; font-weight: 600; color: #334155; }
    input, select {
      padding: 0.65rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.95rem;
    }
    .btn-primario {
      margin-top: 0.5rem;
      padding: 0.75rem;
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primario:disabled { background: #94a3b8; cursor: not-allowed; }
    .alerta-erro {
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      padding: 0.75rem;
      border-radius: 6px;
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

  readonly formLogin = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]]
  });

  readonly formRegistro = this.fb.nonNullable.group({
    nomeCompleto: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    documento: ['', [Validators.required, Validators.minLength(5)]],
    perfil: [EnumPerfilUsuario.Participante, [Validators.required]],
    senha: ['', [Validators.required, Validators.minLength(6)]]
  });

  alternarModo(registro: boolean): void {
    this.modoRegistro.set(registro);
    this.mensagemErro.set(null);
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