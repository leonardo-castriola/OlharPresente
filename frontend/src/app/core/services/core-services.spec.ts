import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { EventosService } from './eventos.service';
import { BiometriaService } from './biometria.service';
import { CheckInService } from './checkin.service';
import { AuthResponse, EnumPerfilUsuario } from '../models/auth.model';

describe('Serviços Core (Auth, Eventos, Biometria e CheckIn)', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('AuthService realiza login, persiste sessão em localStorage e faz logout redirecionando para /login', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const authService = TestBed.inject(AuthService);

    expect(authService.estaAutenticado()).toBe(false);

    const resposta: AuthResponse = {
      usuarioId: 'u-1',
      nomeCompleto: 'Admin Teste',
      email: 'admin@teste.com',
      perfil: EnumPerfilUsuario.Administrador,
      token: 'jwt-abc'
    };

    authService.login({ email: 'admin@teste.com', senha: 'Senha123!' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/autenticacao/login`);
    expect(req.request.method).toBe('POST');
    req.flush(resposta);

    expect(authService.estaAutenticado()).toBe(true);
    expect(authService.ehAdministrador()).toBe(true);
    expect(authService.obterToken()).toBe('jwt-abc');
    expect(localStorage.getItem('olhar_presente_sessao')).toContain('jwt-abc');

    authService.logout();
    expect(authService.estaAutenticado()).toBe(false);
    expect(localStorage.getItem('olhar_presente_sessao')).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('AuthService registra participante e administrador nos endpoints independentes', () => {
    const authService = TestBed.inject(AuthService);

    authService
      .registrar({
        nomeCompleto: 'Participante Novo',
        email: 'p@teste.com',
        documento: '12345678900',
        senha: 'Senha123!'
      })
      .subscribe();
    const reqPart = httpMock.expectOne(`${environment.apiUrl}/autenticacao/registrar`);
    expect(reqPart.request.method).toBe('POST');
    reqPart.flush({
      usuarioId: 'u-p',
      nomeCompleto: 'Participante Novo',
      email: 'p@teste.com',
      perfil: EnumPerfilUsuario.Participante,
      token: 'jwt-part'
    });
    expect(authService.ehAdministrador()).toBe(false);

    authService
      .registrarAdministrador({
        nomeCompleto: 'Admin Novo',
        email: 'adm@teste.com',
        documento: '99988877766',
        senha: 'Senha123!',
        codigoAutorizacao: 'OLHAR-ADMIN-2026'
      })
      .subscribe();
    const reqAdm = httpMock.expectOne(`${environment.apiUrl}/autenticacao/registrar-administrador`);
    expect(reqAdm.request.method).toBe('POST');
    expect(reqAdm.request.body.codigoAutorizacao).toBe('OLHAR-ADMIN-2026');
    reqAdm.flush({
      usuarioId: 'u-a',
      nomeCompleto: 'Admin Novo',
      email: 'adm@teste.com',
      perfil: EnumPerfilUsuario.Administrador,
      token: 'jwt-adm'
    });
    expect(authService.ehAdministrador()).toBe(true);
  });

  it('AuthService limpa localStorage corrompido ao inicializar', () => {
    localStorage.setItem('olhar_presente_sessao', '{json-quebrado');
    const authService = TestBed.inject(AuthService);

    expect(authService.estaAutenticado()).toBe(false);
    expect(localStorage.getItem('olhar_presente_sessao')).toBeNull();
  });

  it('EventosService dispara todas as rotas REST com verbos e payloads esperados', () => {
    const service = TestBed.inject(EventosService);
    const eventoId = 'evt-99';

    service.listarAbertos().subscribe();
    httpMock.expectOne({ method: 'GET', url: `${environment.apiUrl}/eventos` }).flush([]);

    service.listarTodosAdmin().subscribe();
    httpMock.expectOne({ method: 'GET', url: `${environment.apiUrl}/eventos/gerenciar` }).flush([]);

    const payloadEvento = {
      titulo: 'Aula',
      descricao: 'Desc',
      local: 'Sala 1',
      apresentador: 'Prof',
      dataHoraInicio: new Date().toISOString(),
      dataHoraFim: new Date(Date.now() + 3600_000).toISOString(),
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 30,
      capacidadeMaxima: 40
    };
    service.criar(payloadEvento).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${environment.apiUrl}/eventos` }).flush({});

    service.atualizar(eventoId, payloadEvento).subscribe();
    httpMock.expectOne({ method: 'PUT', url: `${environment.apiUrl}/eventos/${eventoId}` }).flush({});

    service.excluir(eventoId).subscribe();
    httpMock.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/eventos/${eventoId}` }).flush(null);

    service.iniciar(eventoId).subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${environment.apiUrl}/eventos/${eventoId}/iniciar` }).flush(null);

    service.encerrar(eventoId).subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${environment.apiUrl}/eventos/${eventoId}/encerrar` }).flush(null);

    service.reabrir(eventoId).subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${environment.apiUrl}/eventos/${eventoId}/reabrir` }).flush(null);

    service.reabrirTemporariamente(eventoId, 45).subscribe();
    const reqReabrirTemp = httpMock.expectOne({
      method: 'PATCH',
      url: `${environment.apiUrl}/eventos/${eventoId}/reabrir-temporariamente`
    });
    expect(reqReabrirTemp.request.body).toEqual({ minutosAdicionais: 45 });
    reqReabrirTemp.flush({});

    service.inscrever(eventoId).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${environment.apiUrl}/eventos/${eventoId}/inscrever` }).flush({});

    service.cancelarInscricao(eventoId).subscribe();
    httpMock.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/eventos/${eventoId}/inscrever` }).flush({});

    service.obterDetalhesPresenca(eventoId).subscribe();
    httpMock.expectOne({ method: 'GET', url: `${environment.apiUrl}/eventos/${eventoId}/presencas` }).flush([]);

    service.baixarRelatorioPdf(eventoId).subscribe();
    const reqPdf = httpMock.expectOne({ method: 'GET', url: `${environment.apiUrl}/eventos/${eventoId}/relatorio-pdf` });
    expect(reqPdf.request.responseType).toBe('blob');
    reqPdf.flush(new Blob(['%PDF-1.4']));
  });

  it('BiometriaService envia FormData LGPD, consulta termo e revoga biometria', () => {
    const service = TestBed.inject(BiometriaService);

    service.obterTermoAtual().subscribe();
    httpMock.expectOne({ method: 'GET', url: `${environment.apiUrl}/biometria/termo-atual` }).flush({});

    const blob = new Blob(['img'], { type: 'image/jpeg' });
    service.cadastrarBiometria(true, blob).subscribe();
    const reqCad = httpMock.expectOne({ method: 'POST', url: `${environment.apiUrl}/biometria` });
    expect(reqCad.request.body instanceof FormData).toBe(true);
    expect((reqCad.request.body as FormData).get('consentimentoLgpdAceito')).toBe('true');
    reqCad.flush({});

    service.revogarBiometria().subscribe();
    httpMock.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/biometria` }).flush(null);
  });

  it('CheckInService envia frame facial por FormData e documento por JSON no fallback manual', () => {
    const service = TestBed.inject(CheckInService);
    const eventoId = 'evt-checkin';

    service.checkInFacial(eventoId, new Blob(['jpg'], { type: 'image/jpeg' })).subscribe();
    const reqFacial = httpMock.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/eventos/${eventoId}/check-in/facial`
    });
    expect(reqFacial.request.body instanceof FormData).toBe(true);
    reqFacial.flush({});

    service.checkInManual(eventoId, { documentoParticipante: '12345678900' }).subscribe();
    const reqManual = httpMock.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/eventos/${eventoId}/check-in/manual`
    });
    expect(reqManual.request.body).toEqual({ documentoParticipante: '12345678900' });
    reqManual.flush({});
  });
});
