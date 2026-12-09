import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BotaoTemaComponent } from '../../shared/botao-tema.component';

@Component({
  selector: 'app-cadastro-administrador',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, BotaoTemaComponent],
  template: `
    <div class="auth-container">
      <div class="auth-topo-tema">
        <app-botao-tema />
      </div>
      <div class="auth-card">
        <header class="auth-header">
          <span class="auth-pill auth-pill-admin">Área Administrativa</span>
          <h1>Cadastro de Administrador</h1>
          <p>Crie uma conta administrativa para gerenciar eventos, portaria, Totem e relatórios em PDF</p>
        </header>

        @if (mensagemErro()) {
          <div class="alerta-erro" role="alert" aria-live="assertive">
            <svg class="banner-icone" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ mensagemErro() }}</span>
          </div>
        }

        <form [formGroup]="formCadastro" (ngSubmit)="enviarCadastro()" class="auth-formulario">
          <label>
            Nome Completo
            <input type="text" formControlName="nomeCompleto" autocomplete="name" placeholder="Ex: Leonardo Castriola" />
          </label>

          <label>
            E-mail Corporativo
            <input type="email" formControlName="email" autocomplete="email" placeholder="admin@instituicao.com" />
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
                autocomplete="new-password"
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

          <label>
            Código de Autorização Administrativo
            <div class="campo-senha">
              <input
                [type]="mostrarCodigo() ? 'text' : 'password'"
                formControlName="codigoAutorizacao"
                autocomplete="off"
                placeholder="Informe o código de autorização" />
              <button
                type="button"
                class="btn-toggle-senha"
                (click)="alternarVisibilidadeCodigo()"
                [attr.aria-label]="mostrarCodigo() ? 'Ocultar código' : 'Revelar código'"
                [attr.aria-pressed]="mostrarCodigo()"
                [title]="mostrarCodigo() ? 'Ocultar código' : 'Revelar código'">
                @if (mostrarCodigo()) {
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
            <span class="dica-campo">Fornecido pela equipe responsável pela plataforma.</span>
          </label>

          <button type="submit" class="btn-primario" [disabled]="carregando() || formCadastro.invalid">
            {{ carregando() ? 'Cadastrando...' : 'Criar Conta de Administrador' }}
          </button>
        </form>

        <footer class="auth-rodape">
          <span>Já possui uma conta? <a routerLink="/login">Voltar para o Login</a></span>
          <span>É participante? <a routerLink="/cadastro/participante">Ir para Cadastro de Participante</a></span>
        </footer>
      </div>
    </div>
  `
})
export class CadastroAdministradorComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly carregando = signal(false);
  readonly mensagemErro = signal<string | null>(null);
  readonly mostrarSenha = signal(false);
  readonly mostrarCodigo = signal(false);

  readonly formCadastro = this.fb.nonNullable.group({
    nomeCompleto: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    documento: ['', [Validators.required, Validators.minLength(5)]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    codigoAutorizacao: ['', [Validators.required, Validators.minLength(4)]]
  });

  alternarVisibilidadeSenha(): void {
    this.mostrarSenha.update((atual) => !atual);
  }

  alternarVisibilidadeCodigo(): void {
    this.mostrarCodigo.update((atual) => !atual);
  }

  enviarCadastro(): void {
    if (this.formCadastro.invalid) return;
    this.carregando.set(true);
    this.mensagemErro.set(null);

    this.authService.registrarAdministrador(this.formCadastro.getRawValue()).subscribe({
      next: () => {
        this.carregando.set(false);
        void this.router.navigate(['/admin']);
      },
      error: (err) => {
        this.mensagemErro.set(err.error?.erro ?? 'Erro ao cadastrar administrador.');
        this.carregando.set(false);
      }
    });
  }
}
