import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CadastroParticipanteComponent } from './cadastro-participante.component';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';

describe('CadastroParticipanteComponent', () => {
  let authServiceMock: { registrar: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = { registrar: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CadastroParticipanteComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }]
    }).compileComponents();
  });

  it('cadastra participante e redireciona para /participante', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CadastroParticipanteComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cadastro de Participante');

    authServiceMock.registrar.mockReturnValueOnce(
      of({
        usuarioId: 'u-1',
        nomeCompleto: 'Maria Oliveira',
        email: 'maria@teste.com',
        perfil: EnumPerfilUsuario.Participante,
        token: 'jwt-part'
      })
    );

    component.formCadastro.setValue({
      nomeCompleto: 'Maria Oliveira',
      email: 'maria@teste.com',
      documento: '12345678901',
      senha: 'Senha123!'
    });
    component.enviarCadastro();

    expect(authServiceMock.registrar).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/participante']);
  });

  it('exibe erro retornado pela API ao falhar cadastro de participante', () => {
    const fixture = TestBed.createComponent(CadastroParticipanteComponent);
    const component = fixture.componentInstance;

    authServiceMock.registrar.mockReturnValueOnce(
      throwError(() => ({ error: { erro: 'Já existe um usuário cadastrado com este e-mail.' } }))
    );

    component.formCadastro.setValue({
      nomeCompleto: 'Maria Oliveira',
      email: 'dup@teste.com',
      documento: '12345678901',
      senha: 'Senha123!'
    });
    component.enviarCadastro();
    fixture.detectChanges();

    expect(component.mensagemErro()).toContain('este e-mail');
    expect(component.carregando()).toBe(false);
  });
});
