# OlharPresente

![.NET 11](https://img.shields.io/badge/.NET-11.0-512BD4?logo=dotnet&logoColor=white)
![Language C#](https://img.shields.io/badge/Language-C%23-239120)
![Frontend Angular 22](https://img.shields.io/badge/Frontend-Angular%2022-DD0031?logo=angular&logoColor=white)
![Vision FastAPI](https://img.shields.io/badge/Vision-Python%20%2F%20FastAPI-009688?logo=fastapi&logoColor=white)
![Database PostgreSQL + pgvector](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20pgvector-4169E1?logo=postgresql&logoColor=white)
![Realtime SignalR](https://img.shields.io/badge/Realtime-SignalR-512BD4)
![Containers Docker Compose](https://img.shields.io/badge/Containers-Docker%20Compose-2496ED?logo=docker&logoColor=white)
![Tests xUnit + Vitest + pytest](https://img.shields.io/badge/Tests-xUnit%20%2B%20Vitest%20%2B%20pytest-512BD4)
[![License Proprietary (Portfolio)](https://img.shields.io/badge/License-Proprietary%20(Portfolio)-007EC6)](LICENSE)

Sistema de controle de presença em eventos e aulas por meio de **reconhecimento facial** (com suporte a **fallback manual** e conformidade com consentimento **LGPD**), estruturado com backend em **.NET 11** (**DDD** + **Arquitetura em Camadas**), microserviço de visão computacional em **Python / FastAPI / ONNX Runtime (`buffalo_s`)**, persistência vetorial em **PostgreSQL + `pgvector`** e frontend web em **Angular 22**.

---

## Visão Geral da Arquitetura

A solução (`OlharPresente.slnx`) combina um backend em camadas DDD, um microserviço dedicado de visão computacional (`vision-service`), uma aplicação frontend web em **Angular 22** (`frontend/`) e orquestração completa da stack via **Docker Compose**.

```text
OlharPresente/
├── OlharPresente.slnx
├── docker-compose.yml               # Base comum da stack (segura por padrão, sem segredos nem portas internas)
├── docker-compose.override.yml      # Override de desenvolvimento local (Swagger, portas locais e pgAdmin)
├── docker-compose.prod.yml          # Override de produção (fail-fast de segredos, sem pgAdmin/portas internas)
├── .env.example                     # Modelo de variáveis de ambiente com placeholders seguros
├── .dockerignore
├── docs/
│   ├── DEPLOY_GRATUITO_PORTFOLIO.md # Guia passo a passo gratuito (Vercel + MonsterASP.NET + Neon + Render)
│   ├── GOVERNANCA_BIOMETRIA_LGPD.md # Documentação operacional de ciclo de vida, retenção e auditoria LGPD
│   └── IMPLANTACAO_PRODUCAO.md      # Runbook de produção (TLS, migrations, limites, bootstrap e backups)
├── OlharPresente.Domain/            # Entidades, enums, interfaces, exceções e regras de negócio
│   ├── Entities/
│   │   ├── AuditoriaAlteracaoPerfil.cs
│   │   ├── AuditoriaConsentimentoBiometrico.cs
│   │   ├── BiometriaFacial.cs
│   │   ├── EventoAula.cs
│   │   ├── Inscricao.cs
│   │   ├── RegistroPresenca.cs
│   │   └── Usuario.cs
│   ├── Enums/
│   │   ├── EnumAcaoConsentimento.cs
│   │   ├── EnumMetodoCheckIn.cs
│   │   ├── EnumPerfilUsuario.cs
│   │   ├── EnumStatusEvento.cs
│   │   └── EnumStatusInscricao.cs
│   ├── Interfaces/
│   │   ├── IAuditoriaAlteracaoPerfilRepositorio.cs
│   │   ├── IAuditoriaConsentimentoRepositorio.cs
│   │   ├── IBiometriaFacialRepositorio.cs
│   │   ├── IEventoAulaRepositorio.cs
│   │   ├── IInscricaoRepositorio.cs
│   │   ├── IRegistroPresencaRepositorio.cs
│   │   ├── IUnitOfWork.cs
│   │   └── IUsuarioRepositorio.cs
│   └── Exceptions/
│       ├── ConflitoUnicidadeException.cs
│       ├── PayloadMuitoGrandeException.cs
│       └── RegraNegocioException.cs
├── OlharPresente.Application/       # Casos de uso, DTOs e contratos de serviços externos
│   ├── DTOs/
│   │   ├── AutenticacaoDtos.cs
│   │   ├── BiometriaDtos.cs
│   │   ├── CheckInDtos.cs
│   │   └── EventoAulaDtos.cs
│   ├── Interfaces/
│   │   ├── IGeradorRelatorioEventoPdf.cs
│   │   ├── INotificadorPresencaTempoReal.cs
│   │   ├── IServicoCriptografiaSenha.cs
│   │   ├── IServicoTokenJwt.cs
│   │   └── IServicoVisaoComputacional.cs
│   ├── Security/
│   │   ├── CadastroAdministradorOptions.cs
│   │   ├── ConfiguracaoProxyReverso.cs
│   │   ├── LimitesUploadImagemOptions.cs
│   │   ├── PoliticaRetencaoBiometriaOptions.cs
│   │   ├── ValidadorConfiguracaoSeguranca.cs
│   │   └── ValidadorImagemUpload.cs
│   └── UseCases/
│       ├── Autenticacao/
│       │   ├── AlterarPerfilUsuarioUseCase.cs
│       │   ├── LoginUseCase.cs
│       │   ├── RegistrarAdministradorUseCase.cs
│       │   └── RegistrarUsuarioUseCase.cs
│       ├── Biometria/
│       │   ├── CadastrarBiometriaUseCase.cs
│       │   ├── DescartarBiometriasExpiradasUseCase.cs
│       │   └── RevogarBiometriaUseCase.cs
│       ├── CheckIn/
│       │   ├── RealizarCheckInFacialUseCase.cs
│       │   └── RealizarCheckInManualUseCase.cs
│       └── Eventos/
│           ├── CancelarInscricaoUseCase.cs
│           ├── CriarEventoAulaUseCase.cs
│           └── InscreverParticipanteUseCase.cs
├── OlharPresente.Infrastructure/    # Persistência (PostgreSQL/pgvector), segurança e HTTP
│   ├── ExternalServices/
│   │   ├── ClienteVisaoComputacionalHttp.cs
│   │   └── DependencyInjection.cs
│   ├── Persistence/
│   │   ├── Configurations/
│   │   │   ├── AuditoriaAlteracaoPerfilConfiguration.cs
│   │   │   ├── AuditoriaConsentimentoBiometricoConfiguration.cs
│   │   │   ├── BiometriaFacialConfiguration.cs
│   │   │   ├── EventoAulaConfiguration.cs
│   │   │   ├── InscricaoConfiguration.cs
│   │   │   ├── RegistroPresencaConfiguration.cs
│   │   │   └── UsuarioConfiguration.cs
│   │   ├── Context/
│   │   │   ├── OlharPresenteDbContext.cs
│   │   │   └── OlharPresenteDbContextFactory.cs
│   │   ├── Migrations/
│   │   │   ├── 20261204170339_InitialCreate.cs
│   │   │   ├── 20261205103106_AdicionarApresentadorEvento.cs
│   │   │   ├── 20261205222918_AdicionarGovernancaBiometriaLgpd.cs
│   │   │   ├── 20261205231448_AdicionarAuditoriaAlteracaoPerfil.cs
│   │   │   └── 20261206125602_AdicionarReaberturaTemporariaEvento.cs
│   │   ├── Repositories/
│   │   │   ├── AuditoriaAlteracaoPerfilRepositorio.cs
│   │   │   ├── AuditoriaConsentimentoRepositorio.cs
│   │   │   ├── BiometriaFacialRepositorio.cs
│   │   │   ├── EventoAulaRepositorio.cs
│   │   │   ├── InscricaoRepositorio.cs
│   │   │   ├── RegistroPresencaRepositorio.cs
│   │   │   └── UsuarioRepositorio.cs
│   │   └── Seed/
│   │       └── InicializadorDadosDemo.cs
│   ├── Reports/
│   │   └── GeradorRelatorioEventoPdf.cs
│   └── Security/
│       ├── ServicoCriptografiaSenha.cs
│       └── ServicoTokenJwt.cs
├── OlharPresente.Api/               # API REST, SignalR, autenticação JWT e Swagger
│   ├── BackgroundServices/
│   │   ├── EncerramentoEventosExpiradosWorker.cs
│   │   └── LimpezaBiometriaExpiradaWorker.cs
│   ├── Controllers/
│   │   ├── AutenticacaoController.cs
│   │   ├── BiometriaController.cs
│   │   ├── CheckInController.cs
│   │   ├── EventosController.cs
│   │   ├── SaudeController.cs
│   │   └── UsuariosController.cs
│   ├── Extensions/
│   │   ├── AdminBootstrapExtensions.cs
│   │   ├── ClaimsPrincipalExtensions.cs
│   │   ├── DemoSeedExtensions.cs
│   │   └── ProxyReversoExtensions.cs
│   ├── Hubs/
│   │   ├── PresencaHub.cs
│   │   └── NotificadorPresencaSignalR.cs
│   ├── Middlewares/
│   │   └── TratamentoExcecoesMiddleware.cs
│   ├── Dockerfile
│   ├── Program.cs
│   ├── appsettings.json
│   └── appsettings.Development.json
├── OlharPresente.TestesIntegracao/  # Testes E2E HTTP contra PostgreSQL/pgvector (concorrência + segurança)
│   ├── Infraestrutura/
│   │   └── OlharPresenteWebAppFactory.cs
│   └── FluxosSegurancaEConcorrenciaTests.cs
├── OlharPresente.TestesUnitarios/   # Testes unitários (xUnit + NSubstitute + Coverlet)
│   ├── Domain/
│   │   ├── EntidadesDominioTests.cs
│   │   └── EventoAulaTests.cs
│   ├── Security/
│   │   ├── ConfiguracaoProxyReversoTests.cs
│   │   ├── ValidadorConfiguracaoSegurancaTests.cs
│   │   └── ValidadorImagemUploadTests.cs
│   └── UseCases/
│       ├── CadastrarBiometriaUseCaseTests.cs
│       ├── CriarEventoAulaUseCaseTests.cs
│       ├── DescartarBiometriasExpiradasUseCaseTests.cs
│       ├── InscricaoUseCasesTests.cs
│       ├── LoginUseCaseTests.cs
│       ├── RealizarCheckInFacialUseCaseTests.cs
│       ├── RealizarCheckInManualUseCaseTests.cs
│       ├── RegistrarAdministradorUseCaseTests.cs
│       ├── RegistrarUsuarioUseCaseTests.cs
│       └── RevogarBiometriaUseCaseTests.cs
├── vision-service/                  # Microserviço Python de visão computacional (FastAPI + ONNX Runtime)
│   ├── Dockerfile
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── motor_facial.py
│   │   ├── schemas.py
│   │   └── validacao_imagem.py
│   └── tests/
│       └── test_validacao_e_limites.py
└── frontend/                        # Aplicação Web em Angular 22 + SignalR + Nginx
    ├── Dockerfile
    ├── nginx.conf
    ├── .dockerignore
    ├── angular.json
    ├── package.json
    ├── README.md
    └── src/
        ├── environments/
        │   ├── environment.ts
        │   └── environment.prod.ts
        └── app/
            ├── app.config.ts
            ├── app.routes.ts
            ├── app.ts
            ├── core/
            │   ├── guards/
            │   │   └── auth.guard.ts
            │   ├── interceptors/
            │   │   └── jwt.interceptor.ts
            │   ├── models/
            │   │   ├── auth.model.ts
            │   │   ├── biometria-checkin.model.ts
            │   │   └── evento.model.ts
            │   └── services/
            │       ├── auth.service.ts
            │       ├── biometria.service.ts
            │       ├── checkin.service.ts
            │       ├── eventos.service.ts
            │       ├── presenca-signalr.service.ts
            │       └── tema.service.ts
            ├── shared/
            │   └── botao-tema.component.ts
            └── features/
                ├── admin/
                │   ├── lista-presenca.component.ts
                │   ├── modal-qr-evento.component.ts
                │   ├── painel-admin.component.ts
                │   ├── personalizar-totem.component.ts
                │   └── qr-svg-generator.ts
                ├── autenticacao/
                │   ├── autenticacao.component.ts
                │   ├── cadastro-administrador.component.ts
                │   └── cadastro-participante.component.ts
                ├── participante/
                │   └── portal-participante.component.ts
                └── totem/
                    ├── detector-aproximacao.ts
                    ├── feedback-sonoro-totem.ts
                    ├── totem-lista-atendente.component.ts
                    └── totem-portaria.component.ts
```

### Dependências entre Projetos e Serviços

```mermaid
flowchart TD
    Web["frontend (Angular 22)"] -. "REST + JWT / SignalR" .-> Api["OlharPresente.Api (.NET 11)"]
    Api --> App["OlharPresente.Application"]
    Api --> Infra["OlharPresente.Infrastructure"]
    Infra --> App
    Infra --> PG[("PostgreSQL 17 + pgvector")]
    Infra -. "HTTP /api/v1/vetores/extrair" .-> Vision["vision-service (FastAPI + buffalo_s)"]
    App --> Domain["OlharPresente.Domain"]
    Tests["OlharPresente.TestesUnitarios"] --> App
    Tests --> Domain
```

### Arquitetura em Nuvem (Deploy Gratuito — FinOps & System Design)

Para publicação de portfólio com **custo zero**, a arquitetura desacopla cada camada no provedor gratuito mais adequado ao seu perfil de carga:

```mermaid
flowchart LR
    User["Navegador / Tablet (Webcam + Pré-checagem Client-Side)"] -->|"HTTPS (SPA)"| Vercel["Vercel (Free)\nAngular 22 + vercel.json"]
    Vercel -->|"REST + JWT / SignalR (WSS)"| Monster["MonsterASP.NET (Free)\nOlharPresente.Api (.NET 11)"]
    Monster -->|"Npgsql SSL + HNSW"| Neon["Neon.tech (Free)\nPostgreSQL + pgvector"]
    Monster -->|"HTTP /api/v1/vetores/extrair"| Render["Render.com (Free)\nDocker 512 MB RAM • ONNX buffalo_s"]
    GHA["GitHub Actions (Cron 14m)"] -. "GET /health (Keep-Alive)" .-> Render
    GHA -. "GET /health/live" .-> Monster
```

**Decisões arquiteturais (FinOps & Resiliência):**
- **Vercel (Frontend Angular 22)**: entrega HTTPS obrigatório para `getUserMedia` (webcam), CDN global e fallback SPA em [`frontend/vercel.json`](frontend/vercel.json).
- **MonsterASP.NET (Backend .NET 11 + SignalR)**: hospeda a API REST e WebSockets do SignalR gratuitamente; como o plano free oferece apenas SQL Server, o banco vetorial foi desacoplado.
- **Neon.tech (`PostgreSQL + pgvector`)**: escolhido pelo suporte nativo à extensão `pgvector` (índice HNSW de 512 dimensões) e cold-start rápido (~1s), sem pausa de 7 dias.
- **Render.com (Docker Free — 512 MB RAM)**: o microserviço Python foi otimizado para rodar os 2 modelos ONNX do `buffalo_s` (`det_500m.onnx` + `w600k_mbf.onnx`, ~16 MB) diretamente via **ONNX Runtime + OpenCV Headless** (sem a biblioteca `insightface`, com `VISION_DET_SIZE=320`, `enable_cpu_mem_arena=False` e `MALLOC_ARENA_MAX=2`), cabendo com folga nos 512 MiB gratuitos e lendo a porta dinâmica `${PORT:-8000}`.
- **Keep-Alive + Experiência de Warm-up**: o workflow [`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml) executa `GET /health` a cada 14 minutos para evitar hibernação do Render Free (15 min) e o componente `StatusMotorIaComponent` consulta `GET /api/saude/ia` exibindo em tempo real `Acordando motor de IA...` → `Sistema Pronto`.
- **Pré-processamento no cliente**: o Totem filtra aproximação, estabilidade, iluminação e nitidez no navegador (`detector-aproximacao.ts` + `FaceDetector` nativo) antes de enviar frames à API, reduzindo consumo de CPU no free tier.

> Consulte o passo a passo completo em [`docs/DEPLOY_GRATUITO_PORTFOLIO.md`](docs/DEPLOY_GRATUITO_PORTFOLIO.md).

---

## Modelo de Domínio

A camada `OlharPresente.Domain` concentra as invariantes e regras de negócio do sistema, protegidas pela exceção de domínio `RegraNegocioException`.

### Entidades e Regras de Negócio

| Entidade | Responsabilidade | Principais Invariantes / Regras |
| --- | --- | --- |
| **`Usuario`** | Representa administradores e participantes do sistema. | Exige nome completo, e-mail (normalizado em minúsculas) e documento/matrícula; nasce ativo e com data de criação em UTC; pode possuir uma `BiometriaFacial`. |
| **`BiometriaFacial`** | Armazena o embedding facial de um usuário para check-in biométrico. | Exige aceite explícito do termo de consentimento **LGPD** (`ConsentimentoLgpdAceito`), vetor facial (`float[]`) com **exatamente 512 dimensões**, `VersaoTermoConsentimento`, `FinalidadeTratamento` e `DataExpiracaoRetencao` futura (padrão 365 dias), tanto no cadastro quanto em `AtualizarVetor`. |
| **`AuditoriaConsentimentoBiometrico`** | Trilha imutável do ciclo de vida do consentimento biométrico (LGPD). | Registra `Concedido`, `Atualizado`, `Revogado` e `DescartadoPorRetencao` sem armazenar fotos ou vetores faciais, permanecendo íntegra mesmo após a exclusão física da biometria. |
| **`EventoAula`** | Representa uma aula ou evento com controle de capacidade, apresentador e janela de check-in. | Exige título (máx. 150), valida limites de local (150), apresentador (150) e descrição (1000), término posterior ao início e capacidade máxima > 0; controla ciclo de vida (`IniciarEvento`, `EncerrarEvento`, `ReabrirEvento` permitido enquanto estiver dentro de `DataHoraFim + ToleranciaMinutosDepois`), impede redução de vagas abaixo dos inscritos em `AtualizarDados`, bloqueia exclusão antes do encerramento (`ValidarExclusao`) e valida a janela de check-in (`ValidarJanelaCheckIn`) apenas quando `EmAndamento`. |
| **`Inscricao`** | Vincula um `Usuario` a um `EventoAula`. | Criada com status `Confirmada`; `Cancelar()` bloqueia o cancelamento se já houver um `RegistroPresenca` associado. |
| **`RegistroPresenca`** | Registra a presença efetiva vinculada a uma `Inscricao`. | Criado exclusivamente via *factory methods*: `CriarPorReconhecimentoFacial` (exige `NivelConfianca` entre `0` e `1`) ou `CriarPorFallbackManual` (exige `OperadorFallbackId` válido). |

### Enums

- **`EnumPerfilUsuario`**: `Administrador` (1), `Participante` (2)
- **`EnumStatusEvento`**: `Agendado` (1), `EmAndamento` (2), `Encerrado` (3), `Cancelado` (4)
- **`EnumStatusInscricao`**: `Confirmada` (1), `Cancelada` (2)
- **`EnumMetodoCheckIn`**: `ReconhecimentoFacial` (1), `ManualFallback` (2)

### Interfaces de Repositório e Unidade de Trabalho

| Contrato | Operações Definidas |
| --- | --- |
| **`IUsuarioRepositorio`** | `ObterPorIdAsync`, `ObterPorEmailAsync`, `ObterPorDocumentoAsync`, `ExisteAdministradorAsync`, `AdicionarAsync`. |
| **`IBiometriaFacialRepositorio`** | `ObterPorUsuarioIdAsync`, `BuscarMaisSimilarNoEventoAsync` (busca vetorial por similaridade com limiar mínimo), `AdicionarAsync`, `Remover`. |
| **`IEventoAulaRepositorio`** | `ObterPorIdAsync`, `ObterComInscricoesAsync`, `ListarAbertosAsync`, `ListarTodosAsync`, `AdicionarAsync`, `Remover`. |
| **`IInscricaoRepositorio`** | `ObterPorEventoEUsuarioAsync`, `ContarConfirmadasNoEventoAsync`, `ListarPorUsuarioAsync`, `AdicionarAsync`. |
| **`IRegistroPresencaRepositorio`** | `ObterPorInscricaoIdAsync`, `AdicionarAsync`. |
| **`IUnitOfWork`** | `SalvarAlteracoesAsync` para persistência coordenada das operações de domínio. |

---

## Camada de Aplicação

A camada `OlharPresente.Application` orquestra os fluxos do sistema por meio de **Use Cases**, **DTOs** (`record`) e **interfaces de serviços de aplicação**.

### Casos de Uso (`UseCases/`)

| Módulo | Caso de Uso | Descrição | Status |
| --- | --- | --- | --- |
| **Autenticação** | `RegistrarUsuarioUseCase` | Valida unicidade de e-mail e documento/matrícula, exige senha com no mínimo 6 caracteres, gera hash da senha, **fixa o perfil inicial sempre como `Participante`** no servidor (impedindo elevação de privilégio) e retorna token JWT. | Implementado |
| **Autenticação** | `AlterarPerfilUsuarioUseCase` | Permite que um `Administrador` autenticado promova ou altere o perfil de outro usuário de forma auditável, impedindo autorremoção do próprio perfil administrativo. | Implementado |
| **Autenticação** | `LoginUseCase` | Valida credenciais (e-mail, senha via BCrypt e status ativo) e emite token JWT. | Implementado |
| **Biometria** | `CadastrarBiometriaUseCase` | Valida aceite LGPD, extrai o vetor facial via `IServicoVisaoComputacional` (descartando a imagem original), persiste versão/finalidade/expiração do termo e grava trilha de auditoria (`Concedido`/`Atualizado`) na mesma transação. | Implementado |
| **Biometria** | `RevogarBiometriaUseCase` | Exclui fisicamente o vetor facial do usuário e preserva o evento `Revogado` na trilha de auditoria LGPD na mesma transação. | Implementado |
| **Biometria** | `DescartarBiometriasExpiradasUseCase` | Executado periodicamente por `LimpezaBiometriaExpiradaWorker`, remove vetores vencidos (`DataExpiracaoRetencao <= UtcNow`) e registra `DescartadoPorRetencao` na auditoria. | Implementado |
| **Check-in** | `RealizarCheckInFacialUseCase` | Valida janela de check-in, extrai o vetor da captura, busca correspondência vetorial (`pgvector`) entre inscritos com similaridade de cosseno mínima de `0.65` (modelo `buffalo_s`), trata corridas concorrentes (`ConflitoUnicidadeException` / PostgreSQL `23505`) de forma idempotente sem duplicar registro ou notificação, registra a presença e envia notificação em tempo real. | Implementado |
| **Check-in** | `RealizarCheckInManualUseCase` | Fallback manual por documento/matrícula com vínculo ao operador responsável, validação de janela/inscrição, idempotência sob concorrência (`ConflitoUnicidadeException`) sem renotificação e notificação em tempo real. | Implementado |
| **Eventos** | `CriarEventoAulaUseCase` | Cria e persiste um novo evento/aula associado ao organizador. | Implementado |
| **Eventos** | `InscreverParticipanteUseCase` | Inscreve um participante validando status do evento, duplicidade de inscrição confirmada e `CapacidadeMaxima` (reativando inscrição previamente cancelada sem duplicar registro). | Implementado |
| **Eventos** | `CancelarInscricaoUseCase` | Desfaz a inscrição ativa do participante autenticado, bloqueando cancelamento em eventos encerrados/cancelados ou quando já houver presença registrada. | Implementado |

### Contratos de Serviços Externos (`Interfaces/`)

- **`IServicoVisaoComputacional`**: extração do vetor facial de 512 dimensões e confiança de detecção a partir do stream da imagem (`ResultadoExtracaoVetor`).
- **`INotificadorPresencaTempoReal`**: publicação em tempo real de novos check-ins (`NotificacaoCheckInDto`).
- **`IServicoCriptografiaSenha`**: geração e verificação de hash de senhas.
- **`IServicoTokenJwt`**: geração de token JWT para usuários autenticados.
- **`IGeradorRelatorioEventoPdf`**: geração de relatório oficial em PDF (A4) com dados do evento, métricas e lista de presenças.

---

## Camada de Infraestrutura

A camada `OlharPresente.Infrastructure` implementa persistência relacional e vetorial, segurança e comunicação resiliente com o serviço externo de visão computacional, expostos via `AdicionarInfraestrutura(IConfiguration)` em `DependencyInjection.cs`.

### Persistência (PostgreSQL + EF Core + pgvector)

- **`OlharPresenteDbContext` e `OlharPresenteDbContextFactory`**: implementam `DbContext`, `IUnitOfWork` e `IDesignTimeDbContextFactory`, habilitam a extensão PostgreSQL `vector` (`HasPostgresExtension("vector")` + `UseVector()`), aplicam as configurações Fluent API do assembly e traduzem violações únicas do PostgreSQL (`SqlState 23505`) em `ConflitoUnicidadeException` destacando as entradas em conflito do `ChangeTracker`.
- **Mapeamentos (`Persistence/Configurations/`) — padronizados em `snake_case`**:
  - `usuarios`: índices únicos em `email` e `documento`.
  - `biometrias_faciais`: coluna `vetor_facial` mapeada como `vector(512)` via `ValueConverter<float[], Vector>`, índice único em `usuario_id` e índice vetorial **HNSW** (`vector_cosine_ops`) em `vetor_facial`.
  - `eventos_aulas`: índice composto em `(status, data_hora_inicio)`.
  - `inscricoes`: índice único em `(evento_aula_id, usuario_id)`.
  - `registros_presenca`: índice único em `inscricao_id` garantindo idempotência no nível do banco e `nivel_confianca` com precisão `(5, 4)`.
- **Migrations (`Persistence/Migrations/`)**: `20261204170339_InitialCreate`, `20261205103106_AdicionarApresentadorEvento` e `20261205222918_AdicionarGovernancaBiometriaLgpd` (versionamento de termo, finalidade, prazo de retenção e tabela `auditoria_consentimento_biometrico`). Consulte [`docs/GOVERNANCA_BIOMETRIA_LGPD.md`](docs/GOVERNANCA_BIOMETRIA_LGPD.md) para os detalhes operacionais de retenção, descarte e auditoria.
- **Busca Vetorial (`BiometriaFacialRepositorio`)**: executa consulta SQL direta utilizando o operador de distância de cosseno `<=>` do `pgvector`, filtrando apenas participantes com inscrição confirmada no evento e usuários ativos, retornando a correspondência de maior similaridade acima do limiar mínimo.

### Segurança e Integração Externa

- **`ServicoCriptografiaSenha`**: hash e verificação de senhas com **BCrypt** (`BCrypt.Net-Next`).
- **`ServicoTokenJwt`**: geração de tokens JWT assinados com **HMAC-SHA256** (expiração de 8 horas e claims `sub`, `email`, `name` e `role`).
- **`ClienteVisaoComputacionalHttp`**: envia imagens em `multipart/form-data` (campo `imagem`) para `POST /api/v1/vetores/extrair` com `HttpClient` configurado com `AddStandardResilienceHandler()` e timeout de 15 segundos, tratando indisponibilidade/timeout com orientação para check-in manual.
- **`GeradorRelatorioEventoPdf`**: utiliza **QuestPDF** (licença Community) para compor relatórios A4 com cabeçalho institucional, dados completos do evento, cards de KPIs de presença (inscritos, presentes, ausentes, taxa de presença, facial vs. manual) e tabela paginada de participantes no fuso de Brasília.

### Configurações por Ambiente (`appsettings.json` e `appsettings.Development.json`)

- **`appsettings.json`** (base limpa, sem segredos): define apenas estrutura vazia para `ConnectionStrings:DefaultConnection`, `Jwt:ChaveSecreta`, `Cors:OrigensPermitidas` e `Database:AplicarMigrationsNoStartup: false`.
- **`appsettings.Development.json`** (desenvolvimento local): fornece valores descartáveis para rodar localmente (`http://localhost:4200` no CORS e migrations automáticas no startup).
- **Validação *fail-fast* (`ValidadorConfiguracaoSeguranca`)**: na inicialização da API (`Program.cs`), exige `Jwt:ChaveSecreta` com mínimo de 32 bytes e, fora de `Development`, bloqueia o startup caso haja segredos/senhas padrão, ausência de `Cors:OrigensPermitidas` ou curinga `*`. Em produção também habilita `UseForwardedHeaders`, `UseHsts` e redirecionamento HTTPS configurável.

---

## Camada de API e Tempo Real

A camada `OlharPresente.Api` expõe os endpoints REST, autenticação JWT Bearer, tratamento centralizado de exceções, Swagger UI e notificações em tempo real via SignalR.

### Endpoints REST

| Grupo | Método e Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| **Autenticação** | `POST /api/autenticacao/registrar` | Público | Cadastra novo usuário sempre com perfil `Participante` e retorna token JWT. |
| **Autenticação** | `POST /api/autenticacao/registrar-administrador` | Público (código) | Cadastra novo `Administrador` mediante `CodigoAutorizacao` validado em tempo constante (`CADASTRO_ADMIN_CODIGO`; desabilitado em produção quando vazio). |
| **Autenticação** | `POST /api/autenticacao/login` | Público | Autentica usuário existente (Participante ou Administrador) e retorna token JWT. |
| **Usuários** | `PATCH /api/usuarios/{usuarioId}/perfil` | `Administrador` | Altera/promove o perfil de um usuário com registro de auditoria persistente (`auditoria_alteracao_perfil`) e log estruturado. |
| **Biometria** | `GET /api/biometria/termo-atual` | Autenticado | Retorna versão do termo LGPD vigente, finalidade detalhada, prazo de retenção e avisos de descarte/revogação. |
| **Biometria** | `GET /api/biometria/minha-auditoria` | Autenticado | Retorna a trilha de auditoria LGPD (`Concedido`, `Atualizado`, `Revogado`, `DescartadoPorRetencao`) do próprio titular autenticado, sem vetores ou fotos. |
| **Biometria** | `POST /api/biometria` | Autenticado | Cadastra ou atualiza biometria facial (`multipart/form-data`: `consentimentoLgpdAceito` e `imagem`). |
| **Biometria** | `DELETE /api/biometria` | Autenticado | Revoga e remove fisicamente a biometria facial do usuário autenticado, preservando a auditoria LGPD. |
| **Eventos** | `GET /api/eventos` | Autenticado | Lista eventos/aulas abertos (`Agendado` e `EmAndamento`) para o Portal do Participante. |
| **Eventos** | `GET /api/eventos/gerenciar` | `Administrador` | Lista todos os eventos/aulas (incluindo encerrados) para gestão administrativa. |
| **Eventos** | `POST /api/eventos` | `Administrador` | Cria um novo evento/aula (inclui `apresentador`, limites de caracteres validados no domínio). |
| **Eventos** | `PUT /api/eventos/{eventoId}` | `Administrador` | Atualiza os dados de um evento/aula aberto (título, apresentador, local, descrição, datas, tolerâncias e vagas). |
| **Eventos** | `DELETE /api/eventos/{eventoId}` | `Administrador` | Exclui um evento/aula (permitido somente após `Encerrado`) e suas inscrições/presenças em cascata. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/iniciar` | `Administrador` | Inicia o evento e libera a janela de check-in. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/encerrar` | `Administrador` | Encerra o evento. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/reabrir` | `Administrador` | Reabre um evento encerrado de volta para `EmAndamento` se ainda estiver dentro de `DataHoraFim + ToleranciaMinutosDepois`. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/reabrir-temporariamente` | `Administrador` | Reabre manualmente um evento encerrado por tempo determinado (`1` a `1440` min) após o término do prazo original, gravando `DataHoraLimiteReabertura` sem alterar `DataHoraFim`, liberando inscrições e check-in até o novo limite. |
| **Eventos** | `POST /api/eventos/{eventoId}/inscrever` | Autenticado | Inscreve o usuário autenticado no evento (ou reativa inscrição cancelada). |
| **Eventos** | `DELETE /api/eventos/{eventoId}/inscrever` | Autenticado | Desfaz a inscrição ativa do usuário autenticado (bloqueado se já houver presença registrada ou se o evento estiver encerrado). |
| **Eventos** | `GET /api/eventos/{eventoId}/presencas` | `Administrador` | Consulta inscritos e status de presença do evento. |
| **Eventos** | `GET /api/eventos/{eventoId}/relatorio-pdf` | `Administrador` | Gera e baixa o relatório oficial em PDF (QuestPDF) com dados do evento e lista de presenças. |
| **Check-in** | `POST /api/eventos/{eventoId}/check-in/facial` | `Administrador` | Registra presença por reconhecimento facial (`multipart/form-data`: `imagem`). |
| **Check-in** | `POST /api/eventos/{eventoId}/check-in/manual` | `Administrador` | Registra presença por fallback manual via documento/matrícula. |

### SignalR, Segurança e Pipeline HTTP

- **Hub em Tempo Real (`/hubs/presenca`)**: restrito a `Administrador`, aceita token JWT via query string (`?access_token=...`), agrupa conexões por evento (`EntrarNoGrupoEvento` / `SairDoGrupoEvento` no grupo `evento-{eventoAulaId}`) e envia o evento `ReceberNovoCheckIn` via `NotificadorPresencaSignalR`.
- **Tratamento Global de Erros (`TratamentoExcecoesMiddleware`)**: traduz `PayloadMuitoGrandeException` / HTTP `413` em `413 Payload Too Large`, `ConflitoUnicidadeException` em `409 Conflict`, `RegraNegocioException` em `422 Unprocessable Entity` e erros inesperados em `500`, retornando JSON padronizado (`sucesso`, `erro`, `timestamp`).
- **Proteção de Uploads e Rate Limiting**: `POST /api/biometria` e `POST /api/eventos/{eventoId}/check-in/facial` aplicam `[RequestSizeLimit]` / `MultipartBodyLengthLimit` de **5 MB**, validação por `ValidadorImagemUpload` (allowlist `image/jpeg`, `image/png`, `image/webp` + assinatura binária *magic bytes*) e políticas de rate limiting por usuário/IP (`BiometriaUpload` e `CheckInFacial`, retornando HTTP `429`).
- **CORS, Proxy Reverso TLS, Healthcheck e Startup**: origens CORS parametrizadas por ambiente (`Cors:OrigensPermitidas` / `CORS_ORIGENS_PERMITIDAS`) com credenciais, Swagger UI habilitado apenas em `Development` (redirecionando `/` → `/swagger`), `ForwardedHeaders` configurável com `KnownProxies` / `KnownIPNetworks` (`ProxyReversoExtensions` via `PROXY_REDES_CONFIAVEIS` e `PROXY_PROXIES_CONFIAVEIS`), `UseHsts` fora de `Development`, endpoints de saúde (`GET /health` com verificação de PostgreSQL + `GET /health/live`), `MigrateAsync()` controlado por `Database:AplicarMigrationsNoStartup` e bootstrap idempotente do 1º administrador via `AdminInicial:*`.
- **Limites de Container em Produção (`docker-compose.prod.yml`)**: define `mem_limit` e `cpus` configuráveis por ambiente para `postgres`, `vision-service` (padrão `2g` / `2.0` CPUs), `api` e `frontend-angular`, além de `healthcheck` na API antes da subida do frontend.

---

## Microserviço de Visão Computacional (`vision-service`)

Serviço stateless em **Python 3.11 + FastAPI** responsável por detectar rostos e extrair embeddings faciais normalizados (L2) de **512 dimensões**, descartando a imagem original em memória.

- **Motor Facial (`app/motor_facial.py`)**: executa diretamente os modelos ONNX do pacote `buffalo_s` (`det_500m.onnx` para detecção SCRFD + `w600k_mbf.onnx` para reconhecimento ArcFace MobileFaceNet) via **ONNX Runtime** (`CPUExecutionProvider`, `enable_cpu_mem_arena=False`, `VISION_DET_SIZE=320` padrão), carregados uma única vez no `lifespan` do FastAPI e pré-baixados durante o `docker build`. Redimensiona imagens maiores que `1280 px` antes da inferência para estabilizar latência e manter o uso de RAM abaixo de 512 MiB.
- **Proteção contra abuso de recursos (`app/validacao_imagem.py` e `app/main.py`)**:
  - Leitura incremental em chunks de 64 KB com corte imediato (`HTTP 413`) acima de `MAX_IMAGE_BYTES` (padrão `5 MB`).
  - Validação de MIME (`image/jpeg`, `image/png`, `image/webp`), assinatura binária (*magic bytes*) e leitura prévia das dimensões no cabeçalho (`160×160` até `4096×4096` / `16 MP`) **antes** do `cv2.imdecode`, bloqueando *decompression bombs*.
  - Execução isolada em thread worker (`asyncio.to_thread`), controle de concorrência com `asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)` (`HTTP 503` sob saturação) e timeout configurável via `INFERENCE_TIMEOUT_SECONDS` (`HTTP 504`).
- **Regras de captura**: recusa imagens corrompidas, sem rosto ou com mais de um rosto detectado e retorna `vetor` (512 floats) e `confianca_deteccao`.
- **Endpoints**:
  - `GET /` — redireciona automaticamente para `/docs` (somente quando `APP_ENV != production`; em produção `/docs`, `/redoc` e `/openapi.json` ficam desabilitados).
  - `GET /health` — verificação de saúde do serviço.
  - `POST /api/v1/vetores/extrair` — recebe `imagem` (`multipart/form-data`) e retorna `ExtracaoVetorResponse`.

---

## Frontend Web (`frontend`)

Aplicação SPA em **Angular 22** (`olhar-presente-web`) estruturada com componentes *standalone*, **Signals**, **RxJS** e **`@microsoft/signalr`** para consumo da API REST e atualização de check-ins em tempo real (veja também [`frontend/README.md`](frontend/README.md)).

### Camada Core (`frontend/src/app/core/`)

- **Modelos (`models/`)**: contratos tipados alinhados aos DTOs da API (`auth.model.ts`, `evento.model.ts` e `biometria-checkin.model.ts`).
- **Serviços (`services/`)**:
  - **`AuthService`**: login, registro, logout, persistência de sessão em `localStorage` e estado reativo via Signals (`usuarioAtual`, `estaAutenticado`, `ehAdministrador`).
  - **`BiometriaService`**: envio de foto com aceite LGPD (`POST /api/biometria` via `FormData`) e revogação (`DELETE /api/biometria`).
  - **`EventosService`**: listagem de eventos abertos, criação, início, encerramento, inscrição e listagem de presenças.
  - **`CheckInService`**: envio de frame facial (`POST /api/eventos/{eventoId}/check-in/facial`) e fallback manual por documento (`POST /api/eventos/{eventoId}/check-in/manual`).
  - **`PresencaSignalRService`**: conexão ao hub `/hubs/presenca` com `accessTokenFactory`, reconexão automática, entrada/saída de grupo (`EntrarNoGrupoEvento` / `SairDoGrupoEvento`) e Signals `ultimoCheckInRecebido` e `conectado`.
- **Segurança (`interceptors/` e `guards/`)**:
  - **`jwtInterceptor`**: anexa automaticamente o header `Authorization: Bearer <token>` nas requisições HTTP (registrado em `app.config.ts`).
  - **`authGuard` e `adminGuard`**: protegem rotas autenticadas e rotas restritas ao perfil `Administrador`.

### Funcionalidades (`frontend/src/app/features/`) e Rotas (`app.routes.ts`)

- **`/login` — `AutenticacaoComponent`**: tela de **login unificado** para Participantes e Administradores com redirecionamento automático por perfil e atalhos para as duas áreas independentes de cadastro.
- **`/cadastro/participante` — `CadastroParticipanteComponent`**: área independente de cadastro para **Participantes** (criação de conta `Participante` e redirecionamento para `/participante`).
- **`/cadastro/administrador` — `CadastroAdministradorComponent`**: área independente de cadastro para **Administradores** protegida por **Código de Autorização Administrativo** (`OLHAR-ADMIN-2026` em desenvolvimento; configurável via `CADASTRO_ADMIN_CODIGO`).
- **`/participante` — `PortalParticipanteComponent`** (`authGuard`): portal do participante com captura facial via webcam (`getUserMedia` + `<canvas>`), guia visual leve em 3 passos, termo **LGPD** versionado com retenção, feedbacks acessíveis com ícone + `aria-live`, cadastro/revogação biométrica e inscrição em eventos abertos.
- **`/admin` — `PainelAdminComponent`** (`adminGuard`): painel administrativo em **layout empilhado de largura total** com **menu horizontal superior** (`Eventos & Portaria`, `+ Novo Evento` em formulário dedicado de 2 colunas equilibradas com marcação de campos obrigatórios/opcionais, atalhos rápidos de início e duração, sugestões `<datalist>` de locais/palestrantes, card visual de prévia da janela de check-in e rodapé com indicador de pendências, além de `Atualizar Lista`); no topo exibe a faixa retrátil **Eventos Cadastrados** em grade horizontal de até 4 cards por linha com busca, filtros rápidos por status (**Todos**, **Abertos**, **Agendados**, **Encerrados**), botão **Recolher/Expandir** e barra de ocupação de vagas; abaixo exibe o evento selecionado com **3 sub-abas independentes** (**Portaria & Check-in**, **Lista de Presença** e **Personalizar Totem** com barra resumo recolhida e `PersonalizarTotemComponent` oferecendo prévia ao vivo 16:9, cards visuais de modo, upload por drag & drop, paleta ampliada com selo WCAG, controle de som, intervalo de cooldown `3s/4s/6s` sincronizado em tempo real e ações **Aplicar este visual apenas para este evento**, **Aplicar a todos os eventos** e **Restaurar padrão**), abertura/encerramento inline da portaria, **Relatório PDF**, **Alterar Dados**, **Duplicar**, **QR Code** offline em SVG com impressão de cartaz (`ModalQrEventoComponent` + `qr-svg-generator.ts`), exclusão protegida (**Excluir Evento**), **Reabrir Portaria** / **Reabrir +Tempo**, **Abrir Totem**, **fallback manual** (`Enter` para confirmar) e **Lista de Presença** em tempo real via **SignalR** (`ListaPresencaComponent` com KPIs, barra de progresso, busca, filtros, ordenação, mascaramento LGPD de CPF, exportação CSV com UTF-8 BOM, destaque `NOVO`, validação manual em 1 clique e paginação).
- **`/totem/:eventoId` — `TotemPortariaComponent`** (`adminGuard`): janela independente do **Modo Totem / Tablet** com **tema escuro suave padrão** (`#0f172a`) e contraste automático WCAG em toda a tela, alvos de toque `>= 56 px`, layout adaptado a retrato/paisagem, **Screen Wake Lock API** (mantém a tela acesa), seletor de câmera (`enumerateDevices`), **feedback sonoro via Web Audio API** (`feedback-sonoro-totem.ts`), reconexão automática de rede/webcam e alternância configurável entre **Modo Atendente** (captura manual ou híbrida via toggle `Auto-captura`, atalhos de teclado `Espaço`/`F2`/`Esc`, botão `Ocultar Banner`, modal `QR Inscrição`, fallback manual com autocomplete por nome/CPF e `TotemListaAtendenteComponent` com KPIs, barra de progresso, busca, filtros, destaque `NOVO` e validação em 1 clique) e **Modo Autoatendimento** (captura automática por aproximação/estabilidade com pré-checagem client-side de iluminação, nitidez, distância e múltiplos rostos, moldura oval dinâmica por estado, overlay de boas-vindas com barra de cooldown de 4s, **Modo Quiosque Protegido** com controles do operador via toque longo de 2,5s no selo ou `Ctrl+Shift+K`, **QR Code offline** no card *"Sem biometria cadastrada?"* e lista das **10 últimas presenças** em ordem decrescente sem expor documentos/ausentes) e **fechamento automático** no prazo limite.
- **Base Visual, Light/Dark Mode e Acessibilidade (`frontend/src/styles.scss`, `TemaService` e `BotaoTemaComponent`)**: tokens CSS globais (paleta clara suave e tema escuro suave opcional `:root[data-tema='escuro']` com alternância persistida em `localStorage` nas rotas `/login`, `/participante` e `/admin`, mantendo `/totem/:eventoId` independente), estilos compartilhados de botões, cartões, tabelas e feedbacks, `:focus-visible` de alto contraste para navegação por teclado e suporte a `prefers-reduced-motion`.
- **PWA / Quiosque para Tablets (`frontend/public/manifest.webmanifest` e `sw.js`)**: manifesto instalável (`display: standalone`), ícones `192×192` / `512×512`, botão **Tela Cheia** na barra do Totem e Service Worker estrito (registrado apenas em produção) que **nunca** faz cache de `/api/`, `/hubs/`, sessão ou dados biométricos (o reconhecimento permanece online e não substitui modo quiosque/MDM do sistema operacional).
- **Containerização**: `frontend/Dockerfile` multi-stage (`node:22-alpine` → `nginx:alpine`) com `environment.prod.ts` (`fileReplacements` em `angular.json` usando rotas relativas `/api` e `/hubs/presenca`) e `frontend/nginx.conf` (fallback SPA `try_files`, headers de segurança HTTP e proxy reverso interno `/api/` e `/hubs/` com suporte a WebSockets/SignalR para `http://api:8080`, preservando `X-Forwarded-Proto`), integrado ao `docker-compose.yml` no serviço `frontend-angular` (`http://localhost:4200`).

---

## Testes Unitários (`OlharPresente.TestesUnitarios`)

Os testes utilizam **xUnit**, **NSubstitute** e **Coverlet**, validando os principais fluxos críticos da camada de aplicação de forma isolada:

- **`CadastrarBiometriaUseCaseTests`** (4 cenários): obrigatoriedade do consentimento LGPD (sem acionar o serviço de visão), rejeição de imagens com múltiplos rostos, primeiro cadastro com versão/finalidade/retenção + auditoria `Concedido` e atualização do vetor com auditoria `Atualizado`.
- **`RevogarBiometriaUseCaseTests`** (2 cenários): exclusão física do vetor facial preservando trilha de auditoria `Revogado` na mesma transação e erro quando não há biometria cadastrada.
- **`DescartarBiometriasExpiradasUseCaseTests`** (2 cenários): descarte automático de vetores vencidos com registro de auditoria `DescartadoPorRetencao` e comportamento no-op quando não há registros expirados.
- **`RealizarCheckInFacialUseCaseTests`** (6 cenários): bloqueio quando o evento não está `EmAndamento`, rosto não reconhecido/não inscrito, registro de presença com notificação em tempo real, idempotência prévia, bloqueio para inscrição cancelada e tratamento idempotente de corrida concorrente (`ConflitoUnicidadeException`) sem renotificação.
- **`RealizarCheckInManualUseCaseTests`** (3 cenários): registro manual com operador e notificação em tempo real, idempotência quando já há presença e tratamento idempotente de corrida concorrente (`ConflitoUnicidadeException`) sem duplicar notificação.
- **`EventoAulaTests`** e **`EntidadesDominioTests`**: tolerâncias `Tol. Antes` / `Tol. Depois`, normalização UTC, bloqueio de início após expiração, reabertura no prazo e reabertura manual por tempo determinado (`1..1440` min), exclusão protegida e invariantes de `Usuario`, `BiometriaFacial`, `Inscricao` e `RegistroPresenca`.
- **`RegistrarUsuarioUseCaseTests`**, **`RegistrarAdministradorUseCaseTests`** e **`LoginUseCaseTests`**: garantia de que o cadastro público sempre cria `Participante`, validação em tempo constante do código administrativo (`CADASTRO_ADMIN_CODIGO`), login válido/inválido/inativo, promoção auditável por administrador e bloqueio de autodegradação administrativa.
- **`CriarEventoAulaUseCaseTests`** e **`InscricaoUseCasesTests`**: criação de eventos, controle de `CapacidadeMaxima`, bloqueio de inscrição/cancelamento após expiração e reativação de inscrição previamente cancelada sem duplicidade.
- **`ValidadorConfiguracaoSegurancaTests`** (6 cenários): fail-fast em produção contra chave JWT padrão, senha padrão do banco, CORS vazio ou curinga `*`, chave JWT curta (< 32 bytes) e combinação/normalização de origens CORS.
- **`ConfiguracaoProxyReversoTests`** (4 cenários): parsing e fail-fast para IPs (`ProxiesConfiaveisCsv`) e redes CIDR (`RedesConfiaveisCsv`) usadas em `ForwardedHeaders`.
- **`ValidadorImagemUploadTests`** (12 cenários): imagem vazia, payload acima de 5 MB (`PayloadMuitoGrandeException`), MIME não permitido, texto disfarçado de JPEG, divergência entre *magic bytes* e `Content-Type`, além da aceitação e rebobinamento do stream para JPEG, PNG e WebP válidos.
- **`vision-service/tests/test_validacao_e_limites.py`** (9 cenários em `pytest`): bloqueio pré-decodificação de *decompression bomb* e imagem abaixo do mínimo, redimensionamento acima de `1280 px`, HTTP `413` por tamanho, HTTP `400` por *magic bytes*/MIME/vazio, HTTP `504` por timeout de inferência, HTTP `503` por saturação de concorrência e sucesso `200` com PNG válido.
- **`OlharPresente.TestesIntegracao` (`FluxosSegurancaEConcorrenciaTests`)** (11 cenários E2E contra PostgreSQL + `pgvector`):
  - Cadastro público tentando `"perfil": 1` cria `Participante` e recebe `403 Forbidden` em rotas administrativas; cadastro administrativo com código inválido falha (`422`) e com código válido libera acesso admin (`201` + `200` em `/api/eventos/gerenciar`).
  - Promoção por `Administrador` atualiza o perfil e persiste registro em `auditoria_alteracao_perfil`.
  - Ciclo biométrico completo (`GET /termo-atual`, rejeição de JPEG falso com `422`, cadastro, revogação física e verificação de `GET /minha-auditoria` com `Concedido` + `Revogado`).
  - **8 requisições simultâneas** de check-in manual e **6 requisições simultâneas** de check-in facial contra a constraint única no PostgreSQL (`1` nova + idempotentes, `1` linha e `1` notificação SignalR).
  - Tolerâncias `Tol. Antes`/`Tol. Depois` no check-in, encerramento automático, reabertura manual temporária (`PATCH /reabrir-temporariamente`), **6 inscrições simultâneas competindo por 2 vagas** (`SELECT ... FOR UPDATE`), login/health/presenças/PDF real (`%PDF-`)/exclusão protegida e idempotência do `DemoSeed`.
- **Frontend Angular (`Vitest` — `36` testes em `13` arquivos)**: guards (`authGuard`/`adminGuard`), `jwtInterceptor`, serviços core (`Auth`, `Eventos`, `Biometria`, `CheckIn`, `Tema`), login unificado, cadastros independentes de Participante e Administrador, Portal do Participante (incluindo os 3 passos biométricos), Painel Admin (gestão, janela, reabertura temporária) e Totem (captura automática por aproximação, `10` últimas presenças em ordem decrescente e orientação ao atendente).

---

## Tecnologias Utilizadas

- **Backend**: **.NET 11** (`net11.0`) / **C#**, **ASP.NET Core Web API**, **SignalR**, **JwtBearer** (`11.0.0`), **Swashbuckle.AspNetCore** (`11.0.1`), **Microsoft.Extensions.Http.Resilience** (`11.0.1`) e **QuestPDF** (`2026.9.2`)
- **Frontend**: **Angular 22** (`22.1.x`), **TypeScript** (`~6.0.2`), **RxJS** (`~7.8.0`), **`@microsoft/signalr`** (`11.0.0`), **SCSS** e **Vitest** (`4.0.8`)
- **Persistência**: **PostgreSQL 17 + `pgvector`** (`pgvector/pgvector:pg17`), **Entity Framework Core 11**, **Npgsql** (`11.0.0`) e **Pgvector.EntityFrameworkCore** (`0.3.0`)
- **Segurança**: **BCrypt.Net-Next** (`4.2.0`) e **System.IdentityModel.Tokens.Jwt** (`8.25.0`)
- **Visão Computacional**: **Python 3.11**, **FastAPI**, **Uvicorn**, **ONNX Runtime** (`1.20.1` com modelos `buffalo_s`: `det_500m.onnx` + `w600k_mbf.onnx`), **NumPy** e **OpenCV Headless**
- **Infraestrutura e Testes**: **Docker / Docker Compose**, **pgAdmin 4**, **xUnit** (`2.9.3`), **NSubstitute** (`6.2.0`) e **Coverlet** (`6.0.4`)

---

## Como Executar Localmente

### Opção 1: Docker Compose — Desenvolvimento Local (Recomendado)

Pré-requisito: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine + Compose).

```bash
git clone https://github.com/leonardo-castriola/OlharPresente.git
cd OlharPresente

# Sobe toda a stack local (carrega automaticamente docker-compose.yml + docker-compose.override.yml)
docker compose up --build
```

### Produção com Docker Compose

Em produção, ignore o `docker-compose.override.yml` e forneça os segredos obrigatórios via `.env` (a partir do `.env.example`, substituindo todos os placeholders):

```bash
cp .env.example .env
# Edite o .env com senhas fortes, JWT aleatório (ex: openssl rand -base64 48) e CORS_ORIGENS_PERMITIDAS

docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

> Em produção, `ASPNETCORE_ENVIRONMENT=Production` e `APP_ENV=production` desabilitam Swagger (`/swagger` e `/docs`), não expõem PostgreSQL, `vision-service` nem `pgAdmin` ao host, aplicam limites de memória/CPU nos containers e executam fail-fast caso falte algum segredo obrigatório. Consulte o runbook completo em [`docs/IMPLANTACAO_PRODUCAO.md`](docs/IMPLANTACAO_PRODUCAO.md) (exemplos de Caddy/Nginx TLS, migrations idempotentes, bootstrap de admin e backups criptografados).

Serviços expostos por padrão:

| Serviço | URL / Porta | Observação |
| --- | --- | --- |
| **Frontend Web (Angular + Nginx)** | `http://localhost:4200` | SPA completa (`/login`, `/participante`, `/admin`, `/totem/:eventoId`) com fallback SPA no Nginx |
| **API + Swagger UI** | `http://localhost:5295` | Redireciona `/` → `/swagger`; migrations aplicadas automaticamente no startup |
| **Vision Service** | `http://localhost:8000` | Redireciona `/` → `/docs` (FastAPI + ONNX Runtime `buffalo_s`; healthcheck em `/health`) |
| **pgAdmin 4** | `http://localhost:5050` | Login padrão: `admin@olharpresente.com` / `admin` (host interno: `postgres`) |
| **PostgreSQL + pgvector** | `localhost:5432` | Banco `olhar_presente_db` (protocolo PostgreSQL, sem interface HTTP) |

### Opção 2: Execução local com .NET SDK

Pré-requisitos: [.NET 11 SDK](https://dotnet.microsoft.com/) e PostgreSQL com extensão `pgvector` em execução.

```bash
dotnet restore OlharPresente.slnx
dotnet build OlharPresente.slnx
dotnet run --project OlharPresente.Api
```

Por padrão (`launchSettings.json`), a API sobe em `http://localhost:5295` e `https://localhost:7265` (Swagger em `/swagger`).

### Executar o Frontend (Angular)

Pré-requisitos: **Node.js** e **npm**.

```bash
cd frontend
npm install
npm start
```

A aplicação sobe em `http://localhost:4200` (origem já liberada na política `CorsAngular` da API). Configure `apiUrl` e `hubUrl` em `frontend/src/environments/environment.ts` conforme a porta da API em execução.

### Executar os testes unitários

```bash
# Backend (.NET)
dotnet test OlharPresente.slnx

# Microserviço de Visão Computacional (pytest)
cd vision-service && pip install -r requirements-dev.txt && pytest -v

# Frontend (Vitest)
cd frontend && npm test
```

---

## Modo Apresentação Demo (Seed Automático em Desenvolvimento)

Em ambiente `Development` (`appsettings.Development.json` e `docker-compose.override.yml`), o seed idempotente `DemoSeed` (`OlharPresente.Infrastructure/Persistence/Seed/InicializadorDadosDemo.cs`) popula automaticamente o banco na inicialização da API — permanecendo **desabilitado por padrão em Produção** (`DemoSeed:Habilitado = false`):

- **1 Administrador**: `admin@olharpresente.demo` / `Demo@1234` (documento `00000000001`)
- **120 Participantes**: `participante001@olharpresente.demo` a `participante120@olharpresente.demo` / `Demo@1234` (documentos `10000000001` a `10000000120`; 85 já com biometria LGPD sintética e 35 livres para demonstrar o cadastro biométrico ao vivo)
- **3 Eventos pré-configurados** (com horários renovados automaticamente no boot para estarem sempre prontos no dia da demo):
  1. **`Summit OlharPresente: Arquitetura .NET 11 & IA Facial`** (`Portaria Aberta` — `95 / 120` inscritos, `62` presentes e `33` aguardando check-in, ex.: documento `10000000063`).
  2. **`Workshop Prático: Angular 22, Signals e Biometria LGPD`** (`Agendado` — `58 / 60` inscritos, ideal para demonstrar `Tol. Antes`, `Vagas`, `Lotado` e **Desfazer Inscrição**).
  3. **`Seminário de Visão Computacional com InsightFace e pgvector`** (`Encerrado` — `74 / 80` inscritos, `66` presentes, pronto para **Relatório PDF** completo e **Reabrir +Tempo**).

---

## Status do Projeto

- [x] Estrutura inicial da solução em camadas DDD (`Api`, `Application`, `Domain`, `Infrastructure`, `TestesUnitarios`)
- [x] Modelagem rica da camada de domínio (`Usuario`, `BiometriaFacial`, `EventoAula`, `Inscricao`, `RegistroPresenca`, enums e `RegraNegocioException`)
- [x] Definição dos contratos de repositório e `IUnitOfWork` em `OlharPresente.Domain/Interfaces`
- [x] DTOs, interfaces de serviço e todos os 8 casos de uso implementados na camada `Application`
- [x] Persistência (`EF Core` + `PostgreSQL/pgvector` + índice HNSW), repositórios, `UsuarioConfiguration`, migration inicial (`InitialCreate`), segurança (`BCrypt`/`JWT`) e cliente HTTP resiliente na camada `Infrastructure`
- [x] Endpoints REST, SignalR (`/hubs/presenca`), middleware global de exceções, autenticação JWT e Swagger na camada `Api`
- [x] Microserviço `vision-service` (Python + FastAPI + ONNX Runtime `buffalo_s`) e orquestração completa via `docker-compose.yml`
- [x] Testes unitários dos casos de uso críticos e regras de domínio (`CadastrarBiometriaUseCase`, `RealizarCheckInFacialUseCase` e `EventoAula` com xUnit + NSubstitute)
- [x] Geração de relatórios oficiais em PDF por evento (`QuestPDF`), reabertura dentro da janela de validação e exclusão protegida após encerramento
- [x] Estrutura inicial do frontend Angular 22 e camada `app/core/` (models, services REST, SignalR, `jwtInterceptor` e guards de rota)
- [x] Telas e rotas do frontend web: autenticação (`/login`), portal do participante com webcam LGPD (`/participante`), painel administrativo (`/admin`) e janela independente do Totem com banner, cor de fundo com contraste automático WCAG e fechamento automático no prazo (`/totem/:eventoId`)
- [x] Dockerização completa do frontend (`frontend/Dockerfile`, `nginx.conf` e serviço `frontend-angular` no `docker-compose.yml`)
- [x] Endurecimento de segurança e prontidão para produção: bloqueio de elevação de privilégio no cadastro público, bootstrap/promoção com auditoria persistente (`auditoria_alteracao_perfil`), validação *fail-fast* de segredos, separação `dev`/`prod` no Docker Compose (limites de container, `ForwardedHeaders` parametrizável, `/health`, Swagger/OpenAPI desabilitados e portas internas fechadas em produção), frontend com `environment.prod.ts` e proxy `/api` + `/hubs` no Nginx com headers HTTP de segurança, limites de upload/dimensões/*magic bytes*/rate limiting/concorrência/timeout, idempotência sob concorrência no check-in (`23505`), governança biométrica LGPD com `GET /api/biometria/minha-auditoria` ([`docs/GOVERNANCA_BIOMETRIA_LGPD.md`](docs/GOVERNANCA_BIOMETRIA_LGPD.md)) e runbook operacional ([`docs/IMPLANTACAO_PRODUCAO.md`](docs/IMPLANTACAO_PRODUCAO.md))
- [x] Cobertura de testes automatizados validada em todas as camadas: backend `.NET` (`76` testes unitários xUnit + `11` testes E2E de integração contra PostgreSQL/pgvector), `vision-service` (`9` testes `pytest`) e frontend Angular (`36` testes Vitest em `13` arquivos + build de produção sem warnings nem referências a `localhost`)
- [x] Modernização visual, áreas independentes de cadastro (`/cadastro/participante` e `/cadastro/administrador`) com login unificado (`/login`), Light/Dark Mode, **Desfazer Inscrição**, **Reabrir +Tempo**, **Seed Demo** (`1` admin, `120` participantes, `3` eventos) e **Totem de Autoatendimento** com captura automática por aproximação, nome em destaque e `10` últimas presenças em ordem decrescente
- [x] Reorganização UX do Painel do Administrador (`/admin`): menu horizontal superior, layout empilhado de largura total com faixa retrátil de **Eventos Cadastrados** (grade horizontal, filtros por status e barra de ocupação), sub-abas independentes (**Portaria & Check-in**, **Lista de Presença** e **Personalizar Totem** recolhida), abertura/encerramento inline da portaria, ações **Duplicar** e **QR Code** offline (SVG + impressão de cartaz) e nova **Lista de Presença** (`ListaPresencaComponent`) com KPIs, busca, filtros, ordenação, mascaramento LGPD de CPF, exportação CSV, validação manual em 1 clique e paginação
- [x] Aprimoramento do **Totem Automático (Autoatendimento)** e do **Modo Atendente**: feedback sonoro (Web Audio API), moldura oval dinâmica e overlay de boas-vindas com barra de cooldown, **Screen Wake Lock**, **Modo Quiosque Protegido** (`Ctrl+Shift+K` ou toque longo de 2,5s), seletor de câmera, pré-checagem client-side de iluminação/nitidez/múltiplos rostos, reconexão automática de rede/webcam, **QR Code offline** para cadastro rápido, atalhos de teclado (`Espaço`/`F2`/`Esc`), modo híbrido (`Auto-captura`), ocultar banner, autocomplete por nome/CPF no fallback e `TotemListaAtendenteComponent` com KPIs, busca, filtros e validação em 1 clique
- [ ] Validação institucional (DPO/Jurídico), testes em campo com tablets/iluminação reais e execução do checklist de implantação no servidor de produção final

---

## Licença

Copyright (c) 2026 Leonardo Castriola. Todos os direitos reservados.

Este é um projeto proprietário disponibilizado publicamente para fins de portfólio e avaliação técnica. A visualização do código e a execução local para avaliação são permitidas, mas a comercialização, modificação e redistribuição por terceiros não são autorizadas.

As bibliotecas e pacotes de terceiros utilizados pela solução permanecem regidos por suas respectivas licenças originais. Consulte o arquivo [LICENSE](LICENSE) para os termos completos.
