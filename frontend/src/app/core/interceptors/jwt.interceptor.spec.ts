import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { jwtInterceptor } from './jwt.interceptor';
import { AuthService } from '../services/auth.service';

describe('jwtInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let obterTokenMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    obterTokenMock = vi.fn().mockReturnValue(null);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { obterToken: obterTokenMock } }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('anexa Authorization Bearer quando há token na sessão', () => {
    obterTokenMock.mockReturnValue('token-jwt-123');

    http.get('/api/eventos').subscribe();

    const req = httpMock.expectOne('/api/eventos');
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-jwt-123');
    req.flush([]);
  });

  it('não envia cabeçalho Authorization quando não há token', () => {
    obterTokenMock.mockReturnValue(null);

    http.get('/api/eventos').subscribe();

    const req = httpMock.expectOne('/api/eventos');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });
});
