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
│   ├── favicon.ico
│   ├── manifest.webmanifest                     # Manifesto PWA (`display: standalone`) para tablets/totem
│   ├── sw.js                                    # Service Worker estrito (cacheia apenas ícones/manifesto; nunca `/api/` ou `/hubs/`)
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
└── src/
    ├── index.html
    ├── main.ts
    ├── styles.scss                                # Tokens CSS globais, base clara suave, componentes compartilhados e acessibilidade
    ├── environments/
    │   ├── environment.ts                       # Desenvolvimento local (`npm start` -> http://localhost:5295)
    │   └── environment.prod.ts                  # Produção/Docker (caminhos relativos `/api` e `/hubs/presenca`)
    └── app/
        ├── app.config.ts                        # Providers globais (Router, HttpClient + jwtInterceptor)
        ├── app.routes.ts                        # Rotas lazy-loaded (/login, /cadastro/*, /participante, /admin, /totem/:eventoId)
        ├── app.ts                               # Componente raiz (<router-outlet />)
        ├── core/
        │   ├── guards/
        │   │   └── auth.guard.ts                # authGuard e adminGuard
        │   ├── interceptors/
        │   │   └── jwt.interceptor.ts           # Anexa Authorization: Bearer <token>
        │   ├── models/
        │   │   ├── auth.model.ts                # EnumPerfilUsuario, Login/Registro/Admin/AuthResponse
        │   │   ├── biometria-checkin.model.ts   # DTOs de biometria, check-in e SignalR
        │   │   └── evento.model.ts              # EnumStatusEvento, EventoAula e InscritoPresencaDto
        │   └── services/
        │       ├── auth.service.ts              # Autenticação, sessão em localStorage e Signals
        │       ├── biometria.service.ts         # Cadastro (FormData + LGPD) e revogação biométrica
        │       ├── checkin.service.ts           # Check-in facial (FormData) e fallback manual
        │       ├── eventos.service.ts           # Gestão de eventos, inscrições e lista de presenças
        │       ├── presenca-signalr.service.ts  # Conexão SignalR (/hubs/presenca) em tempo real
        │       └── tema.service.ts              # Alternância Light/Dark Mode com persistência em localStorage
        ├── shared/
        │   └── botao-tema.component.ts          # Botão reutilizável de alternância Tema Claro / Tema Escuro
        └── features/
            ├── admin/
            │   ├── lista-presenca.component.ts      # Lista de presença com KPIs, busca, filtros, ordenação, LGPD, CSV e validação em 1 clique
            │   ├── modal-qr-evento.component.ts     # Modal acessível de QR Code de inscrição com cópia de link e impressão de cartaz
            │   ├── painel-admin.component.ts        # Painel admin com menu horizontal, filtros de status, sub-abas, Duplicar, PDF e SignalR
            │   ├── personalizar-totem.component.ts  # Personalização do Totem com prévia ao vivo 16:9, drag & drop, som, cooldown e lote
            │   └── qr-svg-generator.ts              # Gerador offline de QR Code ISO/IEC 18004 em SVG sem dependências externas
            ├── autenticacao/
            │   ├── autenticacao.component.ts          # Login unificado (Participante e Administrador)
            │   ├── cadastro-administrador.component.ts # Cadastro independente de Administrador (com código)
            │   └── cadastro-participante.component.ts  # Cadastro independente de Participante
            ├── participante/
            │   └── portal-participante.component.ts # Portal do participante (webcam LGPD + eventos + desfazer inscrição)
            └── totem/
                ├── detector-aproximacao.ts             # Detecção leve client-side de aproximação, iluminação e nitidez (Laplaciano)
                ├── feedback-sonoro-totem.ts            # Feedback sonoro sintetizado via Web Audio API (sem dependências externas)
                ├── totem-lista-atendente.component.ts  # Lista de presença do Modo Atendente com KPIs, busca, filtros e validação em 1 clique
                └── totem-portaria.component.ts         # Totem/Quiosque com Wake Lock, som, overlay, atalhos, autocomplete, QR offline e auto-close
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
- **`EventosService`**: encapsula listagem de eventos abertos (`GET /api/eventos`) e administrativa (`GET /api/eventos/gerenciar`), criação, atualização (`PUT`), exclusão após encerramento (`DELETE`), início, encerramento, reabertura no prazo (`PATCH /reabrir`), reabertura manual por tempo determinado após expiração (`PATCH /reabrir-temporariamente`), inscrição/cancelamento de participantes, consulta de presenças e download de relatório em PDF (`GET /relatorio-pdf`).
- **`CheckInService`**: executa check-in facial enviando o frame capturado (`POST /api/eventos/{eventoId}/check-in/facial`) e fallback manual por documento (`POST /api/eventos/{eventoId}/check-in/manual`).
- **`PresencaSignalRService`**: gerencia a conexão com `/hubs/presenca` com reconexão automática e autenticação JWT via `accessTokenFactory`, entrando/saindo de grupos de evento (`EntrarNoGrupoEvento` / `SairDoGrupoEvento`) e expondo `ultimoCheckInRecebido` e `conectado` como Signals.
- **`TemaService` e `BotaoTemaComponent`**: oferecem alternância **Light / Dark Mode** na área de trabalho (`/login`, `/participante` e `/admin`), persistindo a preferência em `localStorage` (`olhar_presente_tema`) via `:root[data-tema='escuro']` sem afetar a aparência configurada para o Totem (`/totem/:eventoId`).

### Segurança HTTP e Rotas (`src/app/core/interceptors/` e `src/app/core/guards/`)
- **`jwtInterceptor`**: intercepta requisições HTTP e injeta automaticamente o cabeçalho `Authorization: Bearer <token>` quando há sessão ativa.
- **`authGuard`**: protege rotas que exigem autenticação, redirecionando para `/login`.
- **`adminGuard`**: restringe rotas administrativas a usuários autenticados com perfil `Administrador`, redirecionando demais usuários para `/participante`.

---

## Funcionalidades (`src/app/features/`) e Rotas (`app.routes.ts`)

| Rota | Componente | Proteção | Responsabilidade |
| --- | --- | --- | --- |
| `/login` | **`AutenticacaoComponent`** | Pública | **Login unificado** para Participantes e Administradores (redirecionando automaticamente para `/participante` ou `/admin`), com botão ocultar/revelar senha, Light/Dark Mode e links para as duas áreas independentes de cadastro. |
| `/cadastro/participante` | **`CadastroParticipanteComponent`** | Pública | Área independente de cadastro para **Participantes** (`POST /api/autenticacao/registrar`), redirecionando para `/participante`. |
| `/cadastro/administrador` | **`CadastroAdministradorComponent`** | Pública | Área independente de cadastro para **Administradores** (`POST /api/autenticacao/registrar-administrador`), exigindo Código de Autorização Administrativo e redirecionando para `/admin`. |
| `/participante` | **`PortalParticipanteComponent`** | `authGuard` | Captura facial via webcam (`getUserMedia` + `<canvas>` JPEG) com guia visual leve em 3 passos, exibição da versão do termo **LGPD**, finalidade e prazo de retenção antes do aceite, feedbacks acessíveis com ícone + `aria-live`, cadastro/revogação biométrica, inscrição e botão **Desfazer Inscrição** (quando inscrito sem presença confirmada) em eventos/aulas abertos. |
| `/admin` | **`PainelAdminComponent`** | `adminGuard` | Layout empilhado de largura total com menu horizontal superior (`Eventos & Portaria`, `+ Novo Evento` em formulário de 2 colunas equilibradas com atalhos de início/duração, `<datalist>` de locais/palestrantes, card de prévia da janela de check-in e indicador de pendências, e `Atualizar Lista`) e faixa superior retrátil de **Eventos Cadastrados** (grade horizontal, busca, filtros por status **Todos/Abertos/Agendados/Encerrados** e barra de ocupação); abaixo exibe o evento selecionado com **3 sub-abas independentes** (**Portaria & Check-in**, **Lista de Presença** e **Personalizar Totem** via `PersonalizarTotemComponent` com resumo recolhido, prévia ao vivo 16:9, cards de modo, drag & drop, som, cooldown `3s/4s/6s` e aplicar apenas neste evento ou a todos os eventos), abertura/encerramento inline da portaria, **Relatório PDF**, **Alterar Dados**, **Duplicar**, **QR Code** offline em SVG (`ModalQrEventoComponent`), exclusão protegida, **Reabrir Portaria** / **Reabrir +Tempo**, **Abrir Totem**, fallback manual (`Enter`) e `ListaPresencaComponent` em tempo real via **SignalR** (KPIs, barra de progresso, busca, filtros, ordenação, mascaramento LGPD de CPF, CSV, destaque `NOVO`, validação manual em 1 clique e paginação). |
| `/totem/:eventoId` | **`TotemPortariaComponent`** | `adminGuard` | Janela independente do **Totem/Tablet** com tema escuro suave padrão (`#0f172a`), contraste automático WCAG, alvos de toque `>= 56 px`, **Screen Wake Lock**, seletor de câmera (`enumerateDevices`), **feedback sonoro Web Audio API** (`feedback-sonoro-totem.ts`), reconexão automática de rede/webcam e alternância **Modo Atendente** (captura manual ou híbrida `Auto-captura`, atalhos `Espaço`/`F2`/`Esc`, botão `Ocultar Banner`, modal `QR Inscrição`, fallback com autocomplete por nome/CPF e `TotemListaAtendenteComponent` com KPIs, busca, filtros e validação em 1 clique) vs **Modo Autoatendimento** (captura automática com pré-checagem de iluminação/nitidez/distância/múltiplos rostos, moldura oval dinâmica, overlay de boas-vindas com barra de cooldown de 4s, **Modo Quiosque Protegido** via toque longo de 2,5s ou `Ctrl+Shift+K`, **QR Code offline** no card *"Sem biometria cadastrada?"*, **10 últimas presenças** em ordem decrescente sem documentos/ausentes) e fechamento automático no prazo. |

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
>
> **PWA / Quiosque:** a aplicação inclui [`manifest.webmanifest`](public/manifest.webmanifest), ícones (`192×192` e `512×512`), botão **Tela Cheia** no Totem e Service Worker minimalista ([`sw.js`](public/sw.js), registrado apenas em produção) que **nunca** armazena em cache `/api/`, `/hubs/`, sessão, listas de presença ou biometria. O reconhecimento facial continua dependendo da rede e, em tablets dedicados, recomenda-se modo quiosque/MDM do sistema operacional.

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
