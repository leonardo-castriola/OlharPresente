import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PainelAdminComponent } from './painel-admin.component';
import { AuthService } from '../../core/services/auth.service';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import { EnumStatusEvento, EventoAulaResponse } from '../../core/models/evento.model';

describe('PainelAdminComponent — Reabertura Manual por Tempo Determinado', () => {
  const eventoExpirado: EventoAulaResponse = {
    id: 'evt-expirado-1',
    titulo: 'Workshop Encerrado',
    descricao: 'Evento já encerrado após o prazo',
    local: 'Auditório 20',
    apresentador: 'Prof. Teste',
    dataHoraInicio: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
    dataHoraFim: new Date(Date.now() - 60 * 60_000).toISOString(),
    capacidadeMaxima: 40,
    totalInscritos: 5,
    status: EnumStatusEvento.Encerrado,
    toleranciaMinutosAntes: 15,
    toleranciaMinutosDepois: 10,
    dataHoraLimiteReabertura: null
  };

  let eventosServiceMock: {
    listarTodosAdmin: ReturnType<typeof vi.fn>;
    obterDetalhesPresenca: ReturnType<typeof vi.fn>;
    reabrirTemporariamente: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const limiteFuturo = new Date(Date.now() + 45 * 60_000).toISOString();
    let eventoAtual: EventoAulaResponse = { ...eventoExpirado };

    eventosServiceMock = {
      listarTodosAdmin: vi.fn(() => of([eventoAtual])),
      obterDetalhesPresenca: vi.fn(() => of([])),
      reabrirTemporariamente: vi.fn(() => {
        eventoAtual = {
          ...eventoAtual,
          status: EnumStatusEvento.EmAndamento,
          dataHoraLimiteReabertura: limiteFuturo
        };
        return of(eventoAtual);
      })
    };

    await TestBed.configureTestingModule({
      imports: [PainelAdminComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            usuarioAtual: signal({ nomeCompleto: 'Admin Teste', email: 'admin@teste.com', perfil: 1 }),
            logout: vi.fn()
          }
        },
        { provide: EventosService, useValue: eventosServiceMock },
        { provide: CheckInService, useValue: { checkInFacial: vi.fn(), checkInManual: vi.fn() } },
        {
          provide: PresencaSignalRService,
          useValue: {
            conectado: signal(false),
            ultimoCheckInRecebido: signal(null),
            conectarEEntrarNoEvento: vi.fn().mockResolvedValue(undefined),
            sairEDesconectar: vi.fn().mockResolvedValue(undefined)
          }
        }
      ]
    }).compileComponents();
  });

  it('exibe o botão Reabrir +Tempo para evento encerrado fora do prazo e envia reabertura temporária com o tempo escolhido', async () => {
    const fixture = TestBed.createComponent(PainelAdminComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const htmlInicial = fixture.nativeElement.textContent as string;
    expect(htmlInicial).toContain('Reabrir +Tempo');

    await component.selecionarEvento(eventoExpirado);
    fixture.detectChanges();

    const htmlSelecionado = fixture.nativeElement.textContent as string;
    expect(htmlSelecionado).toContain('reabrir manualmente por tempo determinado');
    expect(htmlSelecionado).toContain('Reabrir por 30 min');

    component.definirMinutosReabertura(45);
    expect(component.minutosReaberturaValido()).toBe(true);
    fixture.detectChanges();

    component.reabrirEventoTemporariamente(eventoExpirado);
    fixture.detectChanges();

    expect(eventosServiceMock.reabrirTemporariamente).toHaveBeenCalledWith(eventoExpirado.id, 45);
    expect(component.eventoSelecionado()?.status).toBe(EnumStatusEvento.EmAndamento);
    expect(component.eventoSelecionado()?.dataHoraLimiteReabertura).toBeTruthy();
    expect(component.mensagemSucesso()).toContain('reaberto manualmente por 45 min');
  });

  it('bloqueia valores inválidos de minutos para reabertura temporária', () => {
    const fixture = TestBed.createComponent(PainelAdminComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.definirMinutosReabertura(0);
    expect(component.minutosReaberturaValido()).toBe(false);

    component.definirMinutosReabertura(1441);
    expect(component.minutosReaberturaValido()).toBe(false);

    component.reabrirEventoTemporariamente(eventoExpirado);
    expect(eventosServiceMock.reabrirTemporariamente).not.toHaveBeenCalled();
  });
});
