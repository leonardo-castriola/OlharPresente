import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard, adminGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('Guards de Rota (authGuard e adminGuard)', () => {
  const estaAutenticado = signal(false);
  const ehAdministrador = signal(false);

  beforeEach(() => {
    estaAutenticado.set(false);
    ehAdministrador.set(false);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            estaAutenticado,
            ehAdministrador
          }
        }
      ]
    });
  });

  it('authGuard bloqueia visitante anônimo redirecionando para /login e libera usuário autenticado', () => {
    const router = TestBed.inject(Router);

    const resultadoBloqueado = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(resultadoBloqueado instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(resultadoBloqueado as UrlTree)).toBe('/login');

    estaAutenticado.set(true);
    const resultadoLiberado = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(resultadoLiberado).toBe(true);
  });

  it('adminGuard redireciona participante para /participante e libera administrador autenticado', () => {
    const router = TestBed.inject(Router);

    estaAutenticado.set(true);
    ehAdministrador.set(false);
    const resultadoParticipante = TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    expect(resultadoParticipante instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(resultadoParticipante as UrlTree)).toBe('/participante');

    ehAdministrador.set(true);
    const resultadoAdmin = TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    expect(resultadoAdmin).toBe(true);
  });
});
