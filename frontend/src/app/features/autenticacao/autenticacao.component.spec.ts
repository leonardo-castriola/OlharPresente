import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AutenticacaoComponent } from './autenticacao.component';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';

describe('AutenticacaoComponent (Login Unificado)', () => {
  let authServiceMock: {
    login: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authServiceMock = {
      login: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [AutenticacaoComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }]
    }).compileComponents();
  });

  it('exibe links independentes para cadastro de Participante e de Administrador e alterna visibilidade de senha', () => {
    const fixture = TestBed.createComponent(AutenticacaoComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const links = Array.from(fixture.nativeElement.querySelectorAll('a')).map((a) =>
      (a as HTMLAnchorElement).getAttribute('href')
    );
    expect(links).toContain('/cadastro/participante');
    expect(links).toContain('/cadastro/administrador');

    expect(component.mostrarSenha()).toBe(false);
    component.alternarVisibilidadeSenha();
    expect(component.mostrarSenha()).toBe(true);
  });

  it('redireciona Administrador para /admin e Participante para /participante no login unificado', () => {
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

  it('exibe mensagem de erro quando credenciais são inválidas', () => {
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
  });
});
