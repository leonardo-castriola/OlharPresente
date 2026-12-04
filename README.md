# OlharPresente

Sistema de controle de presença em eventos e aulas por meio de **reconhecimento facial** (com suporte a **fallback manual** e conformidade com consentimento **LGPD**), estruturado em **.NET** seguindo princípios de **Domain-Driven Design (DDD)** e **Arquitetura em Camadas**.

---

## Visão Geral da Arquitetura

A solução (`OlharPresente.slnx`) está organizada para separar responsabilidades de domínio, aplicação, infraestrutura, exposição HTTP e testes, além de prever a integração futura com um serviço dedicado de visão computacional (`Vision-service`).

```text
OlharPresente/
├── OlharPresente.slnx
├── OlharPresente.Domain/            # Entidades, enums, interfaces, exceções e regras de negócio
│   ├── Entities/
│   │   ├── Usuario.cs
│   │   ├── BiometriaFacial.cs
│   │   ├── EventoAula.cs
│   │   ├── Inscricao.cs
│   │   └── RegistroPresenca.cs
│   ├── Enums/
│   │   ├── EnumPerfilUsuario.cs
│   │   ├── EnumStatusEvento.cs
│   │   ├── EnumStatusInscricao.cs
│   │   └── EnumMetodoCheckIn.cs
│   ├── Interfaces/
│   │   ├── IUsuarioRepositorio.cs
│   │   ├── IBiometriaFacialRepositorio.cs
│   │   ├── IEventoAulaRepositorio.cs
│   │   ├── IInscricaoRepositorio.cs
│   │   ├── IRegistroPresencaRepositorio.cs
│   │   └── IUnitOfWork.cs
│   └── Exceptions/
│       └── RegraNegocioException.cs
├── OlharPresente.Application/       # Casos de uso, DTOs e contratos de serviços externos
│   ├── DTOs/
│   │   ├── AutenticacaoDtos.cs
│   │   ├── BiometriaDtos.cs
│   │   ├── CheckInDtos.cs
│   │   └── EventoAulaDtos.cs
│   ├── Interfaces/
│   │   ├── INotificadorPresencaTempoReal.cs
│   │   ├── IServicoCriptografiaSenha.cs
│   │   ├── IServicoTokenJwt.cs
│   │   └── IServicoVisaoComputacional.cs
│   └── UseCases/
│       ├── Autenticacao/
│       │   ├── RegistrarUsuarioUseCase.cs
│       │   └── LoginUseCase.cs
│       ├── Biometria/
│       │   ├── CadastrarBiometriaUseCase.cs
│       │   └── RevogarBiometriaUseCase.cs
│       ├── CheckIn/
│       │   ├── RealizarCheckInFacialUseCase.cs
│       │   └── RealizarCheckInManualUseCase.cs
│       └── Eventos/
│           ├── CriarEventoAulaUseCase.cs
│           └── InscreverParticipanteUseCase.cs
├── OlharPresente.Infrastructure/    # Persistência (PostgreSQL/pgvector), segurança e HTTP
│   ├── ExternalServices/
│   │   ├── ClienteVisaoComputacionalHttp.cs
│   │   └── DependencyInjection.cs
│   ├── Persistence/
│   │   ├── Configurations/
│   │   │   ├── BiometriaFacialConfiguration.cs
│   │   │   ├── EventoAulaConfiguration.cs
│   │   │   ├── InscricaoConfiguration.cs
│   │   │   ├── RegistroPresencaConfiguration.cs
│   │   │   └── UsuarioConfiguration.cs
│   │   ├── Context/
│   │   │   └── OlharPresenteDbContext.cs
│   │   └── Repositories/
│   │       ├── BiometriaFacialRepositorio.cs
│   │       ├── EventoAulaRepositorio.cs
│   │       ├── InscricaoRepositorio.cs
│   │       ├── RegistroPresencaRepositorio.cs
│   │       └── UsuarioRepositorio.cs
│   └── Security/
│       ├── ServicoCriptografiaSenha.cs
│       └── ServicoTokenJwt.cs
├── OlharPresente.Api/               # API REST, SignalR, autenticação JWT e Swagger
│   ├── Controllers/
│   │   ├── AutenticacaoController.cs
│   │   ├── BiometriaController.cs
│   │   ├── CheckInController.cs
│   │   └── EventosController.cs
│   ├── Extensions/
│   │   └── ClaimsPrincipalExtensions.cs
│   ├── Hubs/
│   │   ├── PresencaHub.cs
│   │   └── NotificadorPresencaSignalR.cs
│   ├── Middlewares/
│   │   └── TratamentoExcecoesMiddleware.cs
│   ├── Program.cs
│   └── appsettings.json
└── OlharPresente.TestesUnitarios/   # Testes unitários (xUnit + Coverlet)
```

### Dependências entre Projetos

```mermaid
flowchart TD
    Api["OlharPresente.Api"] --> App["OlharPresente.Application"]
    Api --> Infra["OlharPresente.Infrastructure"]
    Infra --> App
    App --> Domain["OlharPresente.Domain"]
    Tests["OlharPresente.TestesUnitarios"] --> App
    Tests --> Domain
```

> Na solução `OlharPresente.slnx`, há também a pasta de solução `/Vision-service/`, reservada para o serviço de visão computacional responsável pela extração e comparação dos embeddings faciais de 512 dimensões.

---

## Modelo de Domínio

A camada `OlharPresente.Domain` concentra as invariantes e regras de negócio do sistema, protegidas pela exceção de domínio `RegraNegocioException`.

### Entidades e Regras de Negócio

| Entidade | Responsabilidade | Principais Invariantes / Regras |
| --- | --- | --- |
| **`Usuario`** | Representa administradores e participantes do sistema. | Exige nome completo, e-mail (normalizado em minúsculas) e documento/matrícula; nasce ativo e com data de criação em UTC; pode possuir uma `BiometriaFacial`. |
| **`BiometriaFacial`** | Armazena o embedding facial de um usuário para check-in biométrico. | Exige aceite explícito do termo de consentimento **LGPD** (`ConsentimentoLgpdAceito`) e vetor facial (`float[]`) com **exatamente 512 dimensões**, tanto no cadastro quanto em `AtualizarVetor`. |
| **`EventoAula`** | Representa uma aula ou evento com controle de capacidade e janela de check-in. | Exige título, término posterior ao início e capacidade máxima > 0; datas armazenadas em UTC; controla ciclo de vida (`IniciarEvento`, `EncerrarEvento`) e valida a janela de check-in (`ValidarJanelaCheckIn`) apenas quando o status é `EmAndamento`, respeitando `ToleranciaMinutosAntes` e `ToleranciaMinutosDepois`. |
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
| **`IUsuarioRepositorio`** | `ObterPorIdAsync`, `ObterPorEmailAsync`, `ObterPorDocumentoAsync`, `AdicionarAsync`. |
| **`IBiometriaFacialRepositorio`** | `ObterPorUsuarioIdAsync`, `BuscarMaisSimilarNoEventoAsync` (busca vetorial por similaridade com limiar mínimo), `AdicionarAsync`, `Remover`. |
| **`IEventoAulaRepositorio`** | `ObterPorIdAsync`, `ObterComInscricoesAsync`, `ListarAbertosAsync`, `AdicionarAsync`. |
| **`IInscricaoRepositorio`** | `ObterPorEventoEUsuarioAsync`, `ContarConfirmadasNoEventoAsync`, `ListarPorUsuarioAsync`, `AdicionarAsync`. |
| **`IRegistroPresencaRepositorio`** | `ObterPorInscricaoIdAsync`, `AdicionarAsync`. |
| **`IUnitOfWork`** | `SalvarAlteracoesAsync` para persistência coordenada das operações de domínio. |

---

## Camada de Aplicação

A camada `OlharPresente.Application` orquestra os fluxos do sistema por meio de **Use Cases**, **DTOs** (`record`) e **interfaces de serviços de aplicação**.

### Casos de Uso (`UseCases/`)

| Módulo | Caso de Uso | Descrição | Status |
| --- | --- | --- | --- |
| **Autenticação** | `RegistrarUsuarioUseCase` | Valida unicidade de e-mail e documento/matrícula, exige senha com no mínimo 6 caracteres, gera hash da senha, persiste o usuário e retorna token JWT. | Implementado |
| **Autenticação** | `LoginUseCase` | Valida credenciais (e-mail, senha via BCrypt e status ativo) e emite token JWT. | Implementado |
| **Biometria** | `CadastrarBiometriaUseCase` | Valida aceite LGPD, extrai o vetor facial via `IServicoVisaoComputacional` (descartando a imagem original) e cadastra ou atualiza o vetor do usuário. | Implementado |
| **Biometria** | `RevogarBiometriaUseCase` | Revoga e remove o vetor facial cadastrado do usuário (LGPD). | Implementado |
| **Check-in** | `RealizarCheckInFacialUseCase` | Valida janela de check-in, extrai o vetor da captura, busca correspondência vetorial (`pgvector`) entre inscritos com similaridade de cosseno mínima de `0.65` (modelo `buffalo_s`), garante idempotência sem duplicação, registra a presença e envia notificação em tempo real. | Implementado |
| **Check-in** | `RealizarCheckInManualUseCase` | Fallback manual por documento/matrícula com vínculo ao operador responsável, validação de janela/inscrição, idempotência e notificação em tempo real. | Implementado |
| **Eventos** | `CriarEventoAulaUseCase` | Cria e persiste um novo evento/aula associado ao organizador. | Implementado |
| **Eventos** | `InscreverParticipanteUseCase` | Inscreve um participante validando status do evento, duplicidade de inscrição confirmada e `CapacidadeMaxima`. | Implementado |

### Contratos de Serviços Externos (`Interfaces/`)

- **`IServicoVisaoComputacional`**: extração do vetor facial de 512 dimensões e confiança de detecção a partir do stream da imagem (`ResultadoExtracaoVetor`).
- **`INotificadorPresencaTempoReal`**: publicação em tempo real de novos check-ins (`NotificacaoCheckInDto`).
- **`IServicoCriptografiaSenha`**: geração e verificação de hash de senhas.
- **`IServicoTokenJwt`**: geração de token JWT para usuários autenticados.

---

## Camada de Infraestrutura

A camada `OlharPresente.Infrastructure` implementa persistência relacional e vetorial, segurança e comunicação resiliente com o serviço externo de visão computacional, expostos via `AdicionarInfraestrutura(IConfiguration)` em `DependencyInjection.cs`.

### Persistência (PostgreSQL + EF Core + pgvector)

- **`OlharPresenteDbContext`**: implementa `DbContext` e `IUnitOfWork`, habilita a extensão PostgreSQL `vector` (`HasPostgresExtension("vector")`) e registra as configurações Fluent API do assembly.
- **Mapeamentos (`Persistence/Configurations/`)**:
  - `biometrias_faciais`: coluna `vetor_facial` mapeada como `vector(512)` via `ValueConverter<float[], Vector>` com índice único em `usuario_id`.
  - `eventos_aulas`: índice composto em `(status, data_hora_inicio)`.
  - `inscricoes`: índice único em `(evento_aula_id, usuario_id)`.
  - `registros_presenca`: índice único em `inscricao_id` garantindo idempotência no nível do banco e `nivel_confianca` com precisão `(5, 4)`.
  - `UsuarioConfiguration`: estrutura criada (pendente de implementação do mapeamento snake_case da tabela `usuarios`).
- **Busca Vetorial (`BiometriaFacialRepositorio`)**: executa consulta SQL direta utilizando o operador de distância de cosseno `<=>` do `pgvector`, filtrando apenas participantes com inscrição confirmada no evento e usuários ativos, retornando a correspondência de maior similaridade acima do limiar mínimo.

### Segurança e Integração Externa

- **`ServicoCriptografiaSenha`**: hash e verificação de senhas com **BCrypt** (`BCrypt.Net-Next`).
- **`ServicoTokenJwt`**: geração de tokens JWT assinados com **HMAC-SHA256** (expiração de 8 horas e claims `sub`, `email`, `name` e `role`).
- **`ClienteVisaoComputacionalHttp`**: envia imagens em `multipart/form-data` (campo `imagem`) para `POST /api/v1/vetores/extrair` com `HttpClient` configurado com `AddStandardResilienceHandler()` e timeout de 15 segundos, tratando indisponibilidade/timeout com orientação para check-in manual.

### Configurações (`appsettings.json`)

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=olhar_presente_db;Username=olhar_admin;Password=olhar_senha_segura"
  },
  "Jwt": {
    "ChaveSecreta": "sua-chave-secreta-com-pelo-menos-32-caracteres",
    "Emissor": "OlharPresente.Api",
    "Audiencia": "OlharPresente.Web"
  },
  "ServicosExternos": {
    "VisionServiceUrl": "http://localhost:8000"
  }
}
```

---

## Camada de API e Tempo Real

A camada `OlharPresente.Api` expõe os endpoints REST, autenticação JWT Bearer, tratamento centralizado de exceções, Swagger UI e notificações em tempo real via SignalR.

### Endpoints REST

| Grupo | Método e Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| **Autenticação** | `POST /api/autenticacao/registrar` | Público | Cadastra novo usuário e retorna token JWT. |
| **Autenticação** | `POST /api/autenticacao/login` | Público | Autentica usuário existente e retorna token JWT. |
| **Biometria** | `POST /api/biometria` | Autenticado | Cadastra ou atualiza biometria facial (`multipart/form-data`: `consentimentoLgpdAceito` e `imagem`). |
| **Biometria** | `DELETE /api/biometria` | Autenticado | Revoga e remove a biometria facial do usuário autenticado (LGPD). |
| **Eventos** | `GET /api/eventos` | Autenticado | Lista eventos/aulas abertos (`Agendado` e `EmAndamento`). |
| **Eventos** | `POST /api/eventos` | `Administrador` | Cria um novo evento/aula. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/iniciar` | `Administrador` | Inicia o evento e libera a janela de check-in. |
| **Eventos** | `PATCH /api/eventos/{eventoId}/encerrar` | `Administrador` | Encerra o evento. |
| **Eventos** | `POST /api/eventos/{eventoId}/inscrever` | Autenticado | Inscreve o usuário autenticado no evento. |
| **Eventos** | `GET /api/eventos/{eventoId}/presencas` | `Administrador` | Consulta inscritos e status de presença do evento. |
| **Check-in** | `POST /api/eventos/{eventoId}/check-in/facial` | `Administrador` | Registra presença por reconhecimento facial (`multipart/form-data`: `imagem`). |
| **Check-in** | `POST /api/eventos/{eventoId}/check-in/manual` | `Administrador` | Registra presença por fallback manual via documento/matrícula. |

### SignalR, Segurança e Pipeline HTTP

- **Hub em Tempo Real (`/hubs/presenca`)**: restrito a `Administrador`, aceita token JWT via query string (`?access_token=...`), agrupa conexões por evento (`EntrarNoGrupoEvento` / `SairDoGrupoEvento` no grupo `evento-{eventoAulaId}`) e envia o evento `ReceberNovoCheckIn` via `NotificadorPresencaSignalR`.
- **Tratamento Global de Erros (`TratamentoExcecoesMiddleware`)**: traduz `RegraNegocioException` em HTTP `422 Unprocessable Entity` e erros inesperados em HTTP `500`, retornando JSON padronizado (`sucesso`, `erro`, `timestamp`).
- **CORS e Startup**: política `CorsAngular` liberada para `http://localhost:4200` com credenciais, Swagger UI com suporte a autenticação `Bearer` em desenvolvimento e aplicação automática de migrations (`db.Database.MigrateAsync()`) na inicialização.

---

## Tecnologias Utilizadas

- **.NET 11** (`net11.0`) / **C#** (com `Nullable` e `ImplicitUsings` habilitados)
- **ASP.NET Core Web API**, **SignalR**, **JwtBearer** (`11.0.0`), **Swashbuckle.AspNetCore** (`11.0.1`) e **Microsoft.AspNetCore.OpenApi** (`11.0.0`)
- **Entity Framework Core 11** + **Npgsql** (`11.0.0`) + **Pgvector.EntityFrameworkCore** (`0.3.0`) para PostgreSQL com busca vetorial
- **BCrypt.Net-Next** (`4.2.0`) e **System.IdentityModel.Tokens.Jwt** (`8.25.0`) para autenticação e segurança
- **Microsoft.Extensions.Http.Resilience** (`11.0.1`) para resiliência na comunicação HTTP com o serviço de visão computacional
- **xUnit** (`2.9.3`) e **Coverlet** (`6.0.4`) para testes unitários e cobertura

---

## Como Executar Localmente

### Pré-requisitos

- [.NET 11 SDK](https://dotnet.microsoft.com/) instalado
- Instância **PostgreSQL** com a extensão **`pgvector`** habilitada (para execução da API e migrations)

### Restaurar e compilar a solução

```bash
git clone https://github.com/leonardo-castriola/OlharPresente.git
cd OlharPresente
dotnet restore OlharPresente.slnx
dotnet build OlharPresente.slnx
```

### Executar a API

```bash
dotnet run --project OlharPresente.Api
```

Por padrão (`launchSettings.json`), a API sobe em:
- **HTTP**: `http://localhost:5295`
- **HTTPS**: `https://localhost:7265`

Em ambiente de desenvolvimento (`ASPNETCORE_ENVIRONMENT=Development`), a documentação interativa fica disponível no **Swagger UI** (`/swagger`).

### Executar os testes unitários

```bash
dotnet test OlharPresente.slnx
```

---

## Status do Projeto

- [x] Estrutura inicial da solução em camadas DDD (`Api`, `Application`, `Domain`, `Infrastructure`, `TestesUnitarios`)
- [x] Modelagem rica da camada de domínio (`Usuario`, `BiometriaFacial`, `EventoAula`, `Inscricao`, `RegistroPresenca`, enums e `RegraNegocioException`)
- [x] Definição dos contratos de repositório e `IUnitOfWork` em `OlharPresente.Domain/Interfaces`
- [x] DTOs, interfaces de serviço e todos os 8 casos de uso implementados na camada `Application`
- [x] Persistência (`EF Core` + `PostgreSQL/pgvector`), repositórios, segurança (`BCrypt`/`JWT`) e cliente HTTP resiliente na camada `Infrastructure` (resta concluir `UsuarioConfiguration` e gerar migrations)
- [x] Endpoints REST, SignalR (`/hubs/presenca`), middleware global de exceções, autenticação JWT e Swagger na camada `Api`
- [ ] Cobertura de testes unitários para regras de domínio e casos de uso
- [ ] Desenvolvimento e integração do `Vision-service` (`buffalo_s`) para extração de vetores faciais
