# OlharPresente — Frontend Web (Angular)

Aplicação web do sistema **OlharPresente**, construída com **Angular 22**, **TypeScript**, **Signals**, **SCSS** e **`@microsoft/signalr`** para integração com a API REST e notificações de check-in em tempo real.

---

## Estrutura do Projeto

```text
frontend/
├── Dockerfile                                   # Build multi-stage (node:22-alpine -> nginx:alpine)
├── nginx.conf                                   # Fallback SPA, headers de segurança HTTP e proxy /api e /hubs (WebSockets)
├── .dockerignore
├── angular.json
├── package.json
├── tsconfig.json
├── public/
│   └── favicon.ico
└── src/
    ├── index.html
    ├── main.ts
    ├── styles.scss                                # Tokens CSS globais, base clara suave, componentes compartilhados e acessibilidade
    ├── environments/
    │   ├── environment.ts                       # Desenvolvimento local (`npm start` -> http://localhost:5295)
    │   └── environment.prod.ts                  # Produção/Docker (caminhos relativos `/api` e `/hubs/presenca`)
    └── app/
        ├── app.config.ts                        # Providers globais (Router, HttpClient + jwtInterceptor)
        ├── app.routes.ts                        # Rotas (/login, /participante, /admin, /totem/:eventoId) com guards
        ├── app.ts                               # Componente raiz (<router-outlet />)
        ├── core/
        │   ├── guards/
        │   │   └── auth.guard.ts                # authGuard e adminGuard
        │   ├── interceptors/
        │   │   └── jwt.interceptor.ts           # Anexa Authorization: Bearer <token>
        │   ├── models/
        │   │   ├── auth.model.ts                # EnumPerfilUsuario, Login/Registro/AuthResponse
        │   │   ├── biometria-checkin.model.ts   # DTOs de biometria, check-in e SignalR
        │   │   └── evento.model.ts              # EnumStatusEvento, EventoAula e InscritoPresencaDto
        │   └── services/
        │       ├── auth.service.ts              # Autenticação, sessão em localStorage e Signals
        │       ├── biometria.service.ts         # Cadastro (FormData + LGPD) e revogação biométrica
        │       ├── checkin.service.ts           # Check-in facial (FormData) e fallback manual
        │       ├── eventos.service.ts           # Gestão de eventos, inscrições e lista de presenças
        │       └── presenca-signalr.service.ts  # Conexão SignalR (/hubs/presenca) em tempo real
        └── features/
            ├── admin/
            │   └── painel-admin.component.ts    # Gestão de eventos, personalização do totem, PDF e SignalR
            ├── autenticacao/
            │   └── autenticacao.component.ts    # Tela de login e cadastro de usuários
            ├── participante/
            │   └── portal-participante.component.ts # Portal do participante (webcam LGPD + eventos)
            └── totem/
                └── totem-portaria.component.ts  # Janela independente do Totem (banner, contraste WCAG e auto-close)
```

---

## Camada `app/core/`

### Modelos (`src/app/core/models/`)
- **`auth.model.ts`**: `EnumPerfilUsuario`, `RegistrarUsuarioRequest`, `LoginRequest` e `AuthResponse`.
- **`evento.model.ts`**: `EnumStatusEvento`, `CriarEventoAulaRequest`, `EventoAulaResponse` e `InscritoPresencaDto`.
- **`biometria-checkin.model.ts`**: `TermoConsentimentoBiometriaResponse`, `CadastroBiometriaResponse`, `CheckInFallbackManualRequest`, `CheckInResponse` e `NotificacaoCheckInDto`.

### Serviços (`src/app/core/services/`)
- **`AuthService`**: gerencia registro, login, logout e persistência da sessão em `localStorage` (`olhar_presente_sessao`), expondo Signals reativos (`usuarioAtual`, `estaAutenticado`, `ehAdministrador`).
- **`BiometriaService`**: obtém o termo de consentimento vigente (`GET /api/biometria/termo-atual`), envia captura facial com aceite LGPD (`POST /api/biometria` via `multipart/form-data`) e executa revogação biométrica (`DELETE /api/biometria`).
- **`EventosService`**: encapsula listagem de eventos abertos (`GET /api/eventos`) e administrativa (`GET /api/eventos/gerenciar`), criação, atualização (`PUT`), exclusão após encerramento (`DELETE`), início, encerramento, reabertura no prazo (`PATCH /reabrir`), inscrição de participantes, consulta de presenças e download de relatório em PDF (`GET /relatorio-pdf`).
- **`CheckInService`**: executa check-in facial enviando o frame capturado (`POST /api/eventos/{eventoId}/check-in/facial`) e fallback manual por documento (`POST /api/eventos/{eventoId}/check-in/manual`).
- **`PresencaSignalRService`**: gerencia a conexão com `/hubs/presenca` com reconexão automática e autenticação JWT via `accessTokenFactory`, entrando/saindo de grupos de evento (`EntrarNoGrupoEvento` / `SairDoGrupoEvento`) e expondo `ultimoCheckInRecebido` e `conectado` como Signals.

### Segurança HTTP e Rotas (`src/app/core/interceptors/` e `src/app/core/guards/`)
- **`jwtInterceptor`**: intercepta requisições HTTP e injeta automaticamente o cabeçalho `Authorization: Bearer <token>` quando há sessão ativa.
- **`authGuard`**: protege rotas que exigem autenticação, redirecionando para `/login`.
- **`adminGuard`**: restringe rotas administrativas a usuários autenticados com perfil `Administrador`, redirecionando demais usuários para `/participante`.

---

## Funcionalidades (`src/app/features/`) e Rotas (`app.routes.ts`)

| Rota | Componente | Proteção | Responsabilidade |
| --- | --- | --- | --- |
| `/login` | **`AutenticacaoComponent`** | Pública | Login e auto-cadastro (sempre como `Participante`, sem seleção de perfil privilegiado) com formulários reativos tipados (`ReactiveFormsModule`), botão ocultar/revelar senha e redirecionamento automático para `/admin` ou `/participante`. |
| `/participante` | **`PortalParticipanteComponent`** | `authGuard` | Captura facial via webcam (`getUserMedia` + `<canvas>` JPEG), exibição da versão do termo **LGPD**, finalidade e prazo de retenção antes do aceite, cadastro/revogação biométrica e inscrição em eventos/aulas abertos (exibindo apresentador/palestrante e descrição justificada). |
| `/admin` | **`PainelAdminComponent`** | `adminGuard` | Criação, edição (**Alterar Dados**), exportação de **Relatório PDF**, exclusão protegida (**Excluir Evento**, liberada apenas após o encerramento), **Reabrir Portaria** (dentro do prazo limite de validação), botão **Abrir Totem**, personalização de **Imagem Lateral** (`1080 × 1920 px` ou `1080 × 1350 px`, modos *Preencher* / *Ajustar*) e **Cor de Fundo do Totem** sincronizadas ao vivo, campo **Apresentador / Palestrante**, contadores de limite de caracteres, modo **Totem**, **fallback manual** e lista de presença em tempo real via **SignalR**. |
| `/totem/:eventoId` | **`TotemPortariaComponent`** | `adminGuard` | Janela independente do **Totem** em duas colunas (banner do evento à esquerda sem controles administrativos + câmera facial, fallback manual e lista de presença sem número de documento à direita), cor de fundo com **contraste automático WCAG**, contador regressivo e **fechamento automático** ao expirar o prazo limite de validação. |

Rotas desconhecidas ou raiz (`/` e `**`) redirecionam automaticamente para `/login`.

---

## Configuração de Ambiente

O projeto separa desenvolvimento local e produção/Docker via `fileReplacements` em [`angular.json`](angular.json):

- **Desenvolvimento local (`npm start`) — [`src/environments/environment.ts`](src/environments/environment.ts)**:
  ```ts
  export const environment = {
    production: false,
    apiUrl: 'http://localhost:5295/api',
    hubUrl: 'http://localhost:5295/hubs/presenca'
  };
  ```
- **Produção / Docker (`npm run build -- --configuration production`) — [`src/environments/environment.prod.ts`](src/environments/environment.prod.ts)**:
  ```ts
  export const environment = {
    production: true,
    apiUrl: '/api',
    hubUrl: '/hubs/presenca'
  };
  ```

> No container Nginx ([`nginx.conf`](nginx.conf)), as rotas `/api/` e `/hubs/` (com suporte a WebSockets/SignalR) são encaminhadas internamente para `http://api:8080`, preservando `X-Forwarded-Proto` e eliminando qualquer referência fixa a `localhost:5295` no bundle de produção.

---

## Como Executar

### Via Docker Compose (na raiz do repositório)

```bash
docker compose up --build
```

O serviço `frontend-angular` (`olhar-presente-web`) realiza o build de produção em `node:22-alpine`, serve o bundle via `nginx:alpine` com fallback SPA (`nginx.conf`) e expõe a aplicação em `http://localhost:4200`.

### Localmente com Node.js / npm

Pré-requisitos: **Node.js** e **npm**.

```bash
cd frontend

# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento (http://localhost:4200)
npm start

# Build de produção
npm run build

# Executar testes unitários (Vitest)
npm test
```
