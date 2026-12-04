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
├── OlharPresente.Infrastructure/    # Persistência de dados e integrações externas
├── OlharPresente.Api/               # API REST (ASP.NET Core + OpenAPI)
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
| **Autenticação** | `LoginUseCase` | Autenticação de usuário com emissão de token JWT. | Em implementação (estrutura criada) |
| **Biometria** | `CadastrarBiometriaUseCase` | Valida aceite LGPD, extrai o vetor facial via `IServicoVisaoComputacional` (descartando a imagem original) e cadastra ou atualiza o vetor do usuário. | Implementado |
| **Biometria** | `RevogarBiometriaUseCase` | Revogação e remoção dos dados biométricos do usuário (LGPD). | Em implementação (estrutura criada) |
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

## Tecnologias Utilizadas

- **.NET 11** (`net11.0`) / **C#** (com `Nullable` e `ImplicitUsings` habilitados)
- **ASP.NET Core Web API** com `Microsoft.AspNetCore.OpenApi` (`11.0.0`)
- **xUnit** (`2.9.3`) e **Coverlet** (`6.0.4`) para testes unitários e cobertura

---

## Como Executar Localmente

### Pré-requisitos

- [.NET 11 SDK](https://dotnet.microsoft.com/) instalado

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

Em ambiente de desenvolvimento (`ASPNETCORE_ENVIRONMENT=Development`), a especificação OpenAPI é exposta automaticamente via `MapOpenApi()`.

### Executar os testes unitários

```bash
dotnet test OlharPresente.slnx
```

---

## Status do Projeto

- [x] Estrutura inicial da solução em camadas DDD (`Api`, `Application`, `Domain`, `Infrastructure`, `TestesUnitarios`)
- [x] Modelagem rica da camada de domínio (`Usuario`, `BiometriaFacial`, `EventoAula`, `Inscricao`, `RegistroPresenca`, enums e `RegraNegocioException`)
- [x] Definição dos contratos de repositório e `IUnitOfWork` em `OlharPresente.Domain/Interfaces`
- [x] DTOs, interfaces de serviço e casos de uso principais na camada `Application` (restam concluir `LoginUseCase` e `RevogarBiometriaUseCase`)
- [ ] Persistência (`pgvector`) e implementação dos repositórios na camada `Infrastructure`
- [ ] Endpoints REST, SignalR/notificação em tempo real e autenticação JWT na camada `Api`
- [ ] Cobertura de testes unitários para regras de domínio e casos de uso
- [ ] Desenvolvimento e integração do `Vision-service` (`buffalo_s`) para extração de vetores faciais
