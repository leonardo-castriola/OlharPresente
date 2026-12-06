import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AutenticacaoComponent } from './autenticacao.component';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';

describe('AutenticacaoComponent', () => {
  let authServiceMock: {
    login: ReturnType<typeof vi.fn>;
    registrar: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authServiceMock = {
      login: vi.fn(),
      registrar: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [AutenticacaoComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }]
    }).compileComponents();
  });

  it('alterna abas Entrar/Criar Conta, alterna visibilidade de senha e limpa erros', () => {
    const fixture = TestBed.createComponent(AutenticacaoComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.modoRegistro()).toBe(false);
    expect(component.mostrarSenha()).toBe(false);

    component.alternarVisibilidadeSenha();
    expect(component.mostrarSenha()).toBe(true);

    component.mensagemErro.set('Erro anterior');
    component.alternarModo(true);
    expect(component.modoRegistro()).toBe(true);
    expect(component.mostrarSenha()).toBe(false);
    expect(component.mensagemErro()).toBeNull();
  });

  it('redireciona Administrador para /admin e Participante para /participante no login', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AutenticacaoComponent);
    const component = fixture.componentInstance;

    authServiceMock.login.mockReturnValueOnce(
      of({
        usuarioId: '1',
        nomeCompleto: 'Admin',
        email: 'admin@teste.com',
        perfil: EnumPerfilUsuario.Administrador,
        token: 't1'
      })
    );

    component.formLogin.setValue({ email: 'admin@teste.com', senha: 'Senha123!' });
    component.enviarLogin();
    expect(navSpy).toHaveBeenCalledWith(['/admin']);

    authServiceMock.login.mockReturnValueOnce(
      of({
        usuarioId: '2',
        nomeCompleto: 'Participante',
        email: 'part@teste.com',
        perfil: EnumPerfilUsuario.Participante,
        token: 't2'
      })
    );

    component.formLogin.setValue({ email: 'part@teste.com', senha: 'Senha123!' });
    component.enviarLogin();
    expect(navSpy).toHaveBeenCalledWith(['/participante']);
  });

  it('exibe erro quando login falha e envia cadastro válido redirecionando para /participante', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AutenticacaoComponent);
    const component = fixture.componentInstance;

    authServiceMock.login.mockReturnValueOnce(
      throwError(() => ({ error: { erro: 'E-mail ou senha inválidos.' } }))
    );

    component.formLogin.setValue({ email: 'erro@teste.com', senha: 'Senha123!' });
    component.enviarLogin();
    fixture.detectChanges();

    expect(component.mensagemErro()).toBe('E-mail ou senha inválidos.');
    expect(component.carregando()).toBe(false);

    authServiceMock.registrar.mockReturnValueOnce(
      of({
        usuarioId: '3',
        nomeCompleto: 'Novo Participante',
        email: 'novo@teste.com',
        perfil: EnumPerfilUsuario.Participante,
        token: 't3'
      })
    );

    component.alternarModo(true);
    component.formRegistro.setValue({
      nomeCompleto: 'Novo Participante',
      email: 'novo@teste.com',
      documento: '12345678900',
      senha: 'Senha123!'
    });
    component.enviarRegistro();

    expect(authServiceMock.registrar).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/participante']);
  });
});
