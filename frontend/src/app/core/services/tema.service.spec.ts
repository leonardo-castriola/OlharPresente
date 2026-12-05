import { TestBed } from '@angular/core/testing';
import { TemaService } from './tema.service';

describe('TemaService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-tema');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-tema');
  });

  it('deve iniciar no tema claro por padrão', () => {
    const service = TestBed.inject(TemaService);
    expect(service.temaAtual()).toBe('claro');
    expect(service.ehEscuro()).toBe(false);
    expect(document.documentElement.getAttribute('data-tema')).toBeNull();
  });

  it('deve alternar para modo escuro e persistir no localStorage', () => {
    const service = TestBed.inject(TemaService);
    service.alternarTema();

    expect(service.temaAtual()).toBe('escuro');
    expect(service.ehEscuro()).toBe(true);
    expect(localStorage.getItem('olhar_presente_tema')).toBe('escuro');
    expect(document.documentElement.getAttribute('data-tema')).toBe('escuro');

    service.alternarTema();
    expect(service.temaAtual()).toBe('claro');
    expect(localStorage.getItem('olhar_presente_tema')).toBe('claro');
    expect(document.documentElement.getAttribute('data-tema')).toBeNull();
  });

  it('deve restaurar preferência salva no localStorage ao iniciar', () => {
    localStorage.setItem('olhar_presente_tema', 'escuro');
    const service = TestBed.inject(TemaService);

    expect(service.temaAtual()).toBe('escuro');
    expect(document.documentElement.getAttribute('data-tema')).toBe('escuro');
  });
});
