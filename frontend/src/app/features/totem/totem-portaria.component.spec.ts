import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TotemPortariaComponent } from './totem-portaria.component';
import { EventosService } from '../../core/services/eventos.service';
import { CheckInService } from '../../core/services/checkin.service';
import { PresencaSignalRService } from '../../core/services/presenca-signalr.service';
import { EnumStatusEvento, EventoAulaResponse, InscritoPresencaDto } from '../../core/models/evento.model';
import { NotificacaoCheckInDto } from '../../core/models/biometria-checkin.model';

describe('TotemPortariaComponent', () => {
  const criarTestBed = async (
    evento: EventoAulaResponse,
    inscritosIniciais: InscritoPresencaDto[] = []
  ) => {
    const ultimoCheckInRecebido = signal<NotificacaoCheckInDto | null>(null);

    const eventosServiceMock = {
      listarTodosAdmin: vi.fn().mockReturnValue(of([evento])),
      obterDetalhesPresenca: vi.fn().mockReturnValue(of(inscritosIniciais)),
      encerrar: vi.fn().mockReturnValue(of(void 0))
    };

    const checkInServiceMock = {
      checkInFacial: vi.fn().mockReturnValue(
        of({
          presencaConfirmada: true,
          jaEstavaRegistrado: false,
          usuarioId: 'u-facial',
          nomeParticipante: 'Carla Mendes',
          dataHoraCheckIn: new Date().toISOString(),
          metodo: 'ReconhecimentoFacial',
          nivelConfianca: 0.91,
          mensagem: 'Bem-vindo(a), Carla Mendes! Presença confirmada.'
        })
      ),
      checkInManual: vi.fn().mockReturnValue(
        of({
          presencaConfirmada: true,
          jaEstavaRegistrado: false,
          usuarioId: 'u1',
          nomeParticipante: 'João',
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
            ultimoCheckInRecebido,
            conectarEEntrarNoEvento: vi.fn().mockResolvedValue(undefined),
            sairEDesconectar: vi.fn().mockResolvedValue(undefined)
          }
        }
      ]
    }).compileComponents();

    return { eventosServiceMock, checkInServiceMock, ultimoCheckInRecebido };
  };

  afterEach(() => {
    localStorage.clear();
    delete (window as unknown as { FaceDetector?: unknown }).FaceDetector;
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

  it('no Modo Atendente mantém fallback manual, lista completa e tradução de erro sem rede', async () => {
    const agora = Date.now();
    const eventoAtendente: EventoAulaResponse = {
      id: 'totem-atendente',
      titulo: 'Aula Atendente',
      descricao: 'Desc',
      local: 'Auditório',
      apresentador: 'Prof.',
      dataHoraInicio: new Date(agora - 30 * 60_000).toISOString(),
      dataHoraFim: new Date(agora + 60 * 60_000).toISOString(),
      capacidadeMaxima: 30,
      totalInscritos: 2,
      status: EnumStatusEvento.EmAndamento,
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 10
    };

    const { checkInServiceMock } = await criarTestBed(eventoAtendente);
    const fixture = TestBed.createComponent(TotemPortariaComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.ehAutoatendimento()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Check-in Manual (Fallback)');
    expect(fixture.nativeElement.textContent).toContain('Lista de Presença');

    component.documentoFallback = '12345678900';
    component.executarFallbackManual();
    expect(checkInServiceMock.checkInManual).toHaveBeenCalled();
    expect(component.ultimoResultadoCheckIn()?.presencaConfirmada).toBe(true);
    expect(component.emCooldown()).toBe(true);

    checkInServiceMock.checkInManual.mockReturnValueOnce(throwError(() => ({ status: 0 })));
    component.documentoFallback = '99999999900';
    component.executarFallbackManual();
    expect(component.mensagemErro()).toContain('Sem conexão com o servidor');

    fixture.destroy();
  });

  it('no Modo Autoatendimento captura automaticamente ao se aproximar, destaca o nome, lista as 10 últimas presenças em ordem decrescente e orienta sem biometria ao atendente', async () => {
    const agora = Date.now();
    const eventoId = 'totem-auto-10';
    localStorage.setItem(`olhar_presente_totem_modo_${eventoId}`, 'autoatendimento');

    // 12 presentes + 2 ausentes para validar ordenação decrescente e corte nas 10 últimas
    const inscritos: InscritoPresencaDto[] = [
      ...Array.from({ length: 12 }, (_, idx) => ({
        inscricaoId: `ins-${idx + 1}`,
        usuarioId: `u-${idx + 1}`,
        nomeCompleto: `Participante ${String(idx + 1).padStart(2, '0')}`,
        documento: `DOC${idx + 1}`,
        presente: true,
        dataHoraCheckIn: new Date(agora - (12 - idx) * 60_000).toISOString(),
        metodoCheckIn: 'ReconhecimentoFacial',
        nivelConfianca: 0.9
      })),
      {
        inscricaoId: 'ins-ausente',
        usuarioId: 'u-ausente',
        nomeCompleto: 'Pessoa Ausente',
        documento: 'DOCAUSENTE',
        presente: false,
        dataHoraCheckIn: null,
        metodoCheckIn: null,
        nivelConfianca: null
      }
    ];

    const eventoAuto: EventoAulaResponse = {
      id: eventoId,
      titulo: 'Workshop Autoatendimento',
      descricao: 'Desc',
      local: 'Auditório',
      apresentador: 'Prof.',
      dataHoraInicio: new Date(agora - 120 * 60_000).toISOString(),
      dataHoraFim: new Date(agora - 30 * 60_000).toISOString(),
      capacidadeMaxima: 30,
      totalInscritos: 13,
      status: EnumStatusEvento.EmAndamento,
      toleranciaMinutosAntes: 15,
      toleranciaMinutosDepois: 5,
      dataHoraLimiteReabertura: new Date(agora + 25 * 60_000).toISOString()
    };

    const fakeStream = { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) }
    });

    // Mock do FaceDetector nativo retornando 1 rosto próximo à câmera
    const detectMock = vi.fn().mockResolvedValue([{ boundingBox: { width: 180 } }]);
    (window as unknown as { FaceDetector?: unknown }).FaceDetector = class {
      detect = detectMock;
    };

    const { eventosServiceMock, checkInServiceMock, ultimoCheckInRecebido } = await criarTestBed(
      eventoAuto,
      inscritos
    );
    const fixture = TestBed.createComponent(TotemPortariaComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Não exibe fallback manual nem botão manual de captura no autoatendimento
    const html = fixture.nativeElement.textContent as string;
    expect(component.ehAutoatendimento()).toBe(true);
    expect(html).not.toContain('Check-in Manual (Fallback)');
    expect(html).not.toContain('Validar Presença Agora');
    expect(html).toContain('Procure o atendente na recepção');
    expect(html).toContain('Últimas Presenças Confirmadas (10)');

    // Valida exatamente 10 itens em ordem decrescente (Participante 12 no topo até Participante 03) sem ausentes nem CPF
    const itensRenderizados = Array.from(
      fixture.nativeElement.querySelectorAll('.item-ultima-presenca .ultima-nome')
    ).map((el) => (el as HTMLElement).textContent?.trim());

    expect(itensRenderizados).toHaveLength(10);
    expect(itensRenderizados[0]).toBe('Participante 12');
    expect(itensRenderizados[9]).toBe('Participante 03');
    expect(itensRenderizados).not.toContain('Participante 02');
    expect(itensRenderizados).not.toContain('Pessoa Ausente');
    expect(html).not.toContain('DOC12');

    // Liga câmera e prepara vídeo + canvas para disparo automático sem clicar em botão
    await component.ligarCameraTotem();
    fixture.detectChanges();

    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(video, 'readyState', { configurable: true, value: 4 });
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 640 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 480 });

    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    vi.spyOn(canvas, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(canvas, 'toBlob').mockImplementation((cb) => cb(new Blob(['jpg'], { type: 'image/jpeg' })));

    // 1º ciclo detecta aproximação (ainda não dispara); 2º ciclo confirma estabilidade e dispara automaticamente
    await component.executarCicloDeteccaoAutomatica();
    expect(component.aproximacaoDetectada()).toBe(true);
    expect(checkInServiceMock.checkInFacial).not.toHaveBeenCalled();

    await component.executarCicloDeteccaoAutomatica();
    fixture.detectChanges();

    expect(checkInServiceMock.checkInFacial).toHaveBeenCalledTimes(1);
    expect(component.ultimoResultadoCheckIn()?.nomeParticipante).toBe('Carla Mendes');
    expect(fixture.nativeElement.querySelector('.nome-confirmado')?.textContent?.trim()).toBe('Carla Mendes');

    // Atualização em tempo real via SignalR também recarrega as 10 últimas no autoatendimento
    const chamadasPresencaAntes = eventosServiceMock.obterDetalhesPresenca.mock.calls.length;
    ultimoCheckInRecebido.set({
      eventoAulaId: eventoId,
      usuarioId: 'u-novo',
      nomeParticipante: 'Novo Participante',
      documento: '123',
      dataHoraCheckIn: new Date().toISOString(),
      metodo: 'ReconhecimentoFacial',
      nivelConfianca: 0.92
    });
    fixture.detectChanges();
    expect(eventosServiceMock.obterDetalhesPresenca.mock.calls.length).toBeGreaterThan(chamadasPresencaAntes);

    // Simula participante sem biometria cadastrada -> deve orientar a procurar o atendente
    component.limparFeedback();
    detectMock.mockResolvedValueOnce([]); // pessoa anterior saiu
    await component.executarCicloDeteccaoAutomatica();

    checkInServiceMock.checkInFacial.mockReturnValueOnce(
      throwError(() => ({ status: 422, error: { erro: 'Rosto não reconhecido ou participante não inscrito neste evento.' } }))
    );
    detectMock.mockResolvedValue([{ boundingBox: { width: 180 } }]);
    await component.executarCicloDeteccaoAutomatica();
    await component.executarCicloDeteccaoAutomatica();
    fixture.detectChanges();

    expect(component.mensagemErro()).toContain('procure o atendente na recepção');
    expect(fixture.nativeElement.textContent).toContain('Procure o atendente na recepção');

    fixture.destroy();
  });
});
