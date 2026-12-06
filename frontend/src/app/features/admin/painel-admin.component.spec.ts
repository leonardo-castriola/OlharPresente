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

describe('PainelAdminComponent — Gestão de Eventos, Janela e Personalização', () => {
  const agora = Date.now();
  const eventoFuturo: EventoAulaResponse = {
    id: 'evt-futuro',
    titulo: 'Workshop Futuro',
    descricao: 'Descrição',
    local: 'Auditório 1',
    apresentador: 'Prof. Silva',
    dataHoraInicio: new Date(agora + 60 * 60_000).toISOString(),
    dataHoraFim: new Date(agora + 120 * 60_000).toISOString(),
    capacidadeMaxima: 10,
    totalInscritos: 4,
    status: EnumStatusEvento.EmAndamento,
    toleranciaMinutosAntes: 15,
    toleranciaMinutosDepois: 30,
    dataHoraLimiteReabertura: null
  };

  let eventosServiceMock: Record<string, ReturnType<typeof vi.fn>>;
  let checkInServiceMock: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.clear();
    eventosServiceMock = {
      listarTodosAdmin: vi.fn().mockReturnValue(of([eventoFuturo])),
      obterDetalhesPresenca: vi.fn().mockReturnValue(of([])),
      criar: vi.fn().mockReturnValue(of(eventoFuturo)),
      atualizar: vi.fn().mockReturnValue(of(eventoFuturo)),
      excluir: vi.fn().mockReturnValue(of(void 0)),
      iniciar: vi.fn().mockReturnValue(of(void 0)),
      encerrar: vi.fn().mockReturnValue(of(void 0)),
      reabrir: vi.fn().mockReturnValue(of(void 0)),
      reabrirTemporariamente: vi.fn().mockReturnValue(of(eventoFuturo)),
      baixarRelatorioPdf: vi.fn().mockReturnValue(of(new Blob(['%PDF-1.4'])))
    };

    checkInServiceMock = {
      checkInFacial: vi.fn(),
      checkInManual: vi.fn().mockReturnValue(
        of({
          presencaConfirmada: true,
          jaEstavaRegistrado: false,
          usuarioId: 'u1',
          nomeCompleto: 'Maria',
          dataHoraCheckIn: new Date().toISOString(),
          metodo: 'ManualFallback',
          nivelConfianca: null,
          mensagem: 'Check-in manual confirmado para Maria.'
        })
      )
    };

    await TestBed.configureTestingModule({
      imports: [PainelAdminComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            usuarioAtual: signal({ nomeCompleto: 'Admin', email: 'a@t.com', perfil: 1 }),
            logout: vi.fn()
          }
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
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('valida término anterior ao início, redução de vagas abaixo dos inscritos e prévia da janela', () => {
    const fixture = TestBed.createComponent(PainelAdminComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.formEvento.patchValue({
      titulo: 'Evento Teste',
      local: 'Sala 1',
      dataHoraInicio: '2026-12-20T14:00',
      dataHoraFim: '2026-12-20T13:00',
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 30,
      capacidadeMaxima: 20
    });
    expect(component.terminoAntesDoInicio()).toBe(true);
    expect(component.resumoJanelaFormulario()).toBeNull();

    component.formEvento.patchValue({ dataHoraFim: '2026-12-20T16:00' });
    expect(component.terminoAntesDoInicio()).toBe(false);
    expect(component.resumoJanelaFormulario()).toContain('20 vaga(s)');

    // Ao editar evento com 4 inscritos, reduzir vagas para 3 deve ser sinalizado como inválido
    component.iniciarEdicaoEvento(eventoFuturo);
    component.formEvento.patchValue({ capacidadeMaxima: 3 });
    expect(component.vagasAbaixoDosInscritos()).toBe(true);

    component.formEvento.patchValue({ capacidadeMaxima: 10 });
    expect(component.vagasAbaixoDosInscritos()).toBe(false);
  });

  it('persiste personalização do Totem, detecta janela ainda não aberta e bloqueia exclusão antes de encerrar', async () => {
    const fixture = TestBed.createComponent(PainelAdminComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    await component.selecionarEvento(eventoFuturo);
    fixture.detectChanges();

    // Começa em 60 min com Tol. Antes = 15 min -> ainda não abriu
    expect(component.janelaAindaNaoAbriu(eventoFuturo)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Check-in ainda não liberado');

    // Personalização do Totem salva no localStorage
    component.definirModoOperacaoTotem(eventoFuturo.id, 'autoatendimento');
    component.definirCorFundoTotem(eventoFuturo.id, '#1e3a8a');
    component.definirModoAjusteImagem(eventoFuturo.id, 'contain');
    expect(localStorage.getItem(`olhar_presente_totem_modo_${eventoFuturo.id}`)).toBe('autoatendimento');
    expect(localStorage.getItem(`olhar_presente_totem_cor_${eventoFuturo.id}`)).toBe('#1e3a8a');
    expect(localStorage.getItem(`olhar_presente_totem_ajuste_${eventoFuturo.id}`)).toBe('contain');

    // Exclusão bloqueada enquanto EmAndamento
    await component.excluirEvento(eventoFuturo);
    expect(eventosServiceMock['excluir']).not.toHaveBeenCalled();
    expect(component.mensagemErro()).toContain('encerramento');

    // Check-in manual embutido
    component.documentoFallback = '12345678900';
    component.executarFallbackManual();
    expect(checkInServiceMock['checkInManual']).toHaveBeenCalledWith(eventoFuturo.id, {
      documentoParticipante: '12345678900'
    });
    expect(component.ultimoResultadoCheckIn()?.presencaConfirmada).toBe(true);
  });
});
