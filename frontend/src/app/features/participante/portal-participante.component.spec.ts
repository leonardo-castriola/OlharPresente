import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PortalParticipanteComponent } from './portal-participante.component';
import { AuthService } from '../../core/services/auth.service';
import { BiometriaService } from '../../core/services/biometria.service';
import { EventosService } from '../../core/services/eventos.service';
import { EnumStatusEvento, EventoAulaResponse } from '../../core/models/evento.model';

describe('PortalParticipanteComponent', () => {
  const agora = Date.now();
  const eventoDisponivel: EventoAulaResponse = {
    id: 'evt-1',
    titulo: 'Workshop Angular',
    descricao: 'Conteúdo prático',
    local: 'Auditório 1',
    apresentador: 'Prof. Maria',
    dataHoraInicio: new Date(agora + 3600_000).toISOString(),
    dataHoraFim: new Date(agora + 7200_000).toISOString(),
    capacidadeMaxima: 10,
    totalInscritos: 3,
    status: EnumStatusEvento.Agendado,
    toleranciaMinutosAntes: 15,
    toleranciaMinutosDepois: 30,
    usuarioInscrito: false,
    presencaRegistrada: false,
    dataHoraLimiteReabertura: new Date(agora + 9000_000).toISOString()
  };

  const eventoLotado: EventoAulaResponse = {
    ...eventoDisponivel,
    id: 'evt-lotado',
    titulo: 'Evento Lotado',
    capacidadeMaxima: 2,
    totalInscritos: 2,
    dataHoraLimiteReabertura: null
  };

  const eventoInscrito: EventoAulaResponse = {
    ...eventoDisponivel,
    id: 'evt-inscrito',
    titulo: 'Evento Inscrito',
    usuarioInscrito: true,
    presencaRegistrada: false,
    dataHoraLimiteReabertura: null
  };

  let eventosServiceMock: {
    listarAbertos: ReturnType<typeof vi.fn>;
    inscrever: ReturnType<typeof vi.fn>;
    cancelarInscricao: ReturnType<typeof vi.fn>;
  };

  let biometriaServiceMock: {
    obterTermoAtual: ReturnType<typeof vi.fn>;
    cadastrarBiometria: ReturnType<typeof vi.fn>;
    revogarBiometria: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    eventosServiceMock = {
      listarAbertos: vi.fn().mockReturnValue(of([eventoDisponivel, eventoLotado, eventoInscrito])),
      inscrever: vi.fn().mockReturnValue(of({ inscricaoId: 'ins-1', mensagem: 'Inscrição confirmada com sucesso.' })),
      cancelarInscricao: vi.fn().mockReturnValue(of({ mensagem: 'Inscrição desfeita com sucesso.' }))
    };

    biometriaServiceMock = {
      obterTermoAtual: vi.fn().mockReturnValue(
        of({
          versaoTermo: '1.0',
          finalidadeTratamento: 'Controle de presença',
          diasRetencao: 365,
          avisoDescarteImagem: 'Descarte imediato',
          avisoRevogacao: 'Revogável a qualquer momento'
        })
      ),
      cadastrarBiometria: vi.fn(),
      revogarBiometria: vi.fn().mockReturnValue(of(void 0))
    };

    await TestBed.configureTestingModule({
      imports: [PortalParticipanteComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            usuarioAtual: signal({ nomeCompleto: 'Participante Teste', email: 'p@teste.com', perfil: 2 }),
            logout: vi.fn()
          }
        },
        { provide: EventosService, useValue: eventosServiceMock },
        { provide: BiometriaService, useValue: biometriaServiceMock }
      ]
    }).compileComponents();
  });

  it('renderiza termo LGPD, estado Lotado, selo Reaberto e botão Desfazer Inscrição', () => {
    const fixture = TestBed.createComponent(PortalParticipanteComponent);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Versão 1.0');
    expect(texto).toContain('Reaberto até');
    expect(texto).toContain('Lotado');
    expect(texto).toContain('Desfazer Inscrição');
  });

  it('inscreve no evento, recarrega listagem no erro de lotação, desfaz inscrição e revoga biometria', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(PortalParticipanteComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.inscreverNoEvento(eventoDisponivel.id);
    expect(eventosServiceMock.inscrever).toHaveBeenCalledWith(eventoDisponivel.id);
    expect(component.feedbackGlobal()?.tipo).toBe('sucesso');

    // Simula falha por lotação: deve exibir erro e recarregar eventos
    eventosServiceMock.inscrever.mockReturnValueOnce(
      throwError(() => ({ error: { erro: 'Capacidade máxima de vagas atingida.' } }))
    );
    const chamadasAntes = eventosServiceMock.listarAbertos.mock.calls.length;
    component.inscreverNoEvento(eventoDisponivel.id);
    expect(component.feedbackGlobal()?.tipo).toBe('erro');
    expect(component.feedbackGlobal()?.texto).toContain('Capacidade máxima');
    expect(eventosServiceMock.listarAbertos.mock.calls.length).toBeGreaterThan(chamadasAntes);

    // Desfazer inscrição
    component.desfazerInscricao(eventoInscrito);
    expect(confirmSpy).toHaveBeenCalled();
    expect(eventosServiceMock.cancelarInscricao).toHaveBeenCalledWith(eventoInscrito.id);
    expect(component.feedbackGlobal()?.texto).toContain('desfeita');

    // Revogar biometria
    component.consentimentoLgpd = true;
    component.revogarBiometria();
    expect(biometriaServiceMock.revogarBiometria).toHaveBeenCalled();
    expect(component.consentimentoLgpd).toBe(false);
    expect(component.feedbackGlobal()?.tipo).toBe('sucesso');
  });
});
