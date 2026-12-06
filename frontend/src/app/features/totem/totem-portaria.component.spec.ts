import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TotemPortariaComponent } from './totem-portaria.component';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import { EnumStatusEvento, EventoAulaResponse } from '../../core/models/evento.model';

describe('TotemPortariaComponent', () => {
  const criarTestBed = async (evento: EventoAulaResponse) => {
    const eventosServiceMock = {
      listarTodosAdmin: vi.fn().mockReturnValue(of([evento])),
      obterDetalhesPresenca: vi.fn().mockReturnValue(of([])),
      encerrar: vi.fn().mockReturnValue(of(void 0))
    };

    const checkInServiceMock = {
      checkInFacial: vi.fn(),
      checkInManual: vi.fn().mockReturnValue(
        of({
          presencaConfirmada: true,
          jaEstavaRegistrado: false,
          usuarioId: 'u1',
          nomeCompleto: 'João',
          dataHoraCheckIn: new Date().toISOString(),
          metodo: 'ManualFallback',
          nivelConfianca: null,
          mensagem: 'Check-in manual confirmado para João.'
        })
      )
    };

    await TestBed.configureTestingModule({
      imports: [TotemPortariaComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => evento.id } } }
        },
        { provide: EventosService, useValue: eventosServiceMock },
        { provide: CheckInService, useValue: checkInServiceMock },
        {
          provide: PresencaSignalRService,
          useValue: {
            conectado: signal(true),
            ultimoCheckInRecebido: signal(null),
            conectarEEntrarNoEvento: vi.fn().mockResolvedValue(undefined),
            sairEDesconectar: vi.fn().mockResolvedValue(undefined)
          }
        }
      ]
    }).compileComponents();

    return { eventosServiceMock, checkInServiceMock };
  };

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('aguarda abertura antes de Tol. Antes exibindo contagem Abre em HH:mm:ss', async () => {
    const agora = Date.now();
    const eventoAntesJanela: EventoAulaResponse = {
      id: 'totem-cedo',
      titulo: 'Aula Futura',
      descricao: 'Desc',
      local: 'Sala 10',
      apresentador: 'Prof.',
      dataHoraInicio: new Date(agora + 60 * 60_000).toISOString(),
      dataHoraFim: new Date(agora + 120 * 60_000).toISOString(),
      capacidadeMaxima: 30,
      totalInscritos: 2,
      status: EnumStatusEvento.EmAndamento,
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 10
    };

    await criarTestBed(eventoAntesJanela);
    const fixture = TestBed.createComponent(TotemPortariaComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.aguardandoAbertura()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Check-in ainda não liberado');
    expect(fixture.nativeElement.textContent).toContain('Abre em');
    fixture.destroy();
  });

  it('encerra automaticamente no backend quando o prazo Tol. Depois já expirou', async () => {
    vi.spyOn(window, 'close').mockImplementation(() => {});
    const agora = Date.now();
    const eventoExpirado: EventoAulaResponse = {
      id: 'totem-expirado',
      titulo: 'Aula Expirada',
      descricao: 'Desc',
      local: 'Sala 10',
      apresentador: 'Prof.',
      dataHoraInicio: new Date(agora - 120 * 60_000).toISOString(),
      dataHoraFim: new Date(agora - 30 * 60_000).toISOString(),
      capacidadeMaxima: 30,
      totalInscritos: 2,
      status: EnumStatusEvento.EmAndamento,
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 5
    };

    const { eventosServiceMock } = await criarTestBed(eventoExpirado);
    const fixture = TestBed.createComponent(TotemPortariaComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.prazoExpirado()).toBe(true);
    expect(eventosServiceMock.encerrar).toHaveBeenCalledWith('totem-expirado');
    expect(fixture.nativeElement.textContent).toContain('Tempo Limite de Validação Encerrado');
    expect(fixture.nativeElement.textContent).toContain('Voltar ao Painel Admin');
    fixture.destroy();
  });

  it('respeita prazo estendido de reabertura, oculta lista no modo Autoatendimento e executa fallback manual', async () => {
    const agora = Date.now();
    localStorage.setItem('olhar_presente_totem_modo_totem-reaberto', 'autoatendimento');
    const eventoReaberto: EventoAulaResponse = {
      id: 'totem-reaberto',
      titulo: 'Aula Reaberta',
      descricao: 'Desc',
      local: 'Auditório',
      apresentador: 'Prof.',
      dataHoraInicio: new Date(agora - 120 * 60_000).toISOString(),
      dataHoraFim: new Date(agora - 30 * 60_000).toISOString(),
      capacidadeMaxima: 30,
      totalInscritos: 2,
      status: EnumStatusEvento.EmAndamento,
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 5,
      dataHoraLimiteReabertura: new Date(agora + 25 * 60_000).toISOString()
    };

    const { checkInServiceMock } = await criarTestBed(eventoReaberto);
    const fixture = TestBed.createComponent(TotemPortariaComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.prazoExpirado()).toBe(false);
    expect(component.ehAutoatendimento()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Autoatendimento');
    expect(fixture.nativeElement.textContent).not.toContain('Lista de Presença');

    component.documentoFallback = '12345678900';
    component.executarFallbackManual();
    expect(checkInServiceMock.checkInManual).toHaveBeenCalled();
    expect(component.ultimoResultadoCheckIn()?.presencaConfirmada).toBe(true);
    expect(component.emCooldown()).toBe(true);

    // Tradução de erro sem rede
    checkInServiceMock.checkInManual.mockReturnValueOnce(throwError(() => ({ status: 0 })));
    component.documentoFallback = '99999999900';
    component.executarFallbackManual();
    expect(component.mensagemErro()).toContain('Sem conexão com o servidor');

    fixture.destroy();
  });
});
