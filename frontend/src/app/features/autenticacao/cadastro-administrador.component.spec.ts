import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CadastroAdministradorComponent } from './cadastro-administrador.component';
import { AuthService } from '../../core/services/auth.service';
import { EnumPerfilUsuario } from '../../core/models/auth.model';

describe('CadastroAdministradorComponent', () => {
  let authServiceMock: { registrarAdministrador: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = { registrarAdministrador: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CadastroAdministradorComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }]
    }).compileComponents();
  });

  it('exige código de autorização, cadastra administrador e redireciona para /admin', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CadastroAdministradorComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cadastro de Administrador');
    expect(component.formCadastro.invalid).toBe(true);

    component.alternarVisibilidadeSenha();
    component.alternarVisibilidadeCodigo();
    expect(component.mostrarSenha()).toBe(true);
    expect(component.mostrarCodigo()).toBe(true);

    authServiceMock.registrarAdministrador.mockReturnValueOnce(
      of({
        usuarioId: 'adm-1',
        nomeCompleto: 'Admin Novo',
        email: 'admin.novo@teste.com',
        perfil: EnumPerfilUsuario.Administrador,
        token: 'jwt-adm'
      })
    );

    component.formCadastro.setValue({
      nomeCompleto: 'Admin Novo',
      email: 'admin.novo@teste.com',
      documento: '99988877766',
      senha: 'Senha123!',
      codigoAutorizacao: 'OLHAR-ADMIN-2026'
    });
    component.enviarCadastro();

    expect(authServiceMock.registrarAdministrador).toHaveBeenCalledWith(
      expect.objectContaining({ codigoAutorizacao: 'OLHAR-ADMIN-2026' })
    );
    expect(navSpy).toHaveBeenCalledWith(['/admin']);
  });

  it('exibe erro quando código de autorização administrativo é inválido', () => {
    const fixture = TestBed.createComponent(CadastroAdministradorComponent);
    const component = fixture.componentInstance;

    authServiceMock.registrarAdministrador.mockReturnValueOnce(
      throwError(() => ({ error: { erro: 'Código de autorização administrativo inválido.' } }))
    );

    component.formCadastro.setValue({
      nomeCompleto: 'Admin Novo',
      email: 'admin.novo@teste.com',
      documento: '99988877766',
      senha: 'Senha123!',
      codigoAutorizacao: 'ERRADO'
    });
    component.enviarCadastro();
    fixture.detectChanges();

    expect(component.mensagemErro()).toBe('Código de autorização administrativo inválido.');
    expect(component.carregando()).toBe(false);
  });
});
