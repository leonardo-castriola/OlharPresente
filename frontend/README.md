# OlharPresente — Frontend Web (Angular)

Aplicação web do sistema **OlharPresente**, construída com **Angular 22**, **TypeScript**, **Signals**, **SCSS** e **`@microsoft/signalr`** para integração com a API REST e notificações de check-in em tempo real.

---

## Estrutura do Projeto

```text
frontend/
├── angular.json
├── package.json
├── tsconfig.json
├── public/
│   └── favicon.ico
└── src/
    ├── index.html
    ├── main.ts
    ├── styles.scss
    ├── environments/
    │   └── environment.ts                       # URLs da API REST e do Hub SignalR
    ├── app/
    │   ├── app.config.ts                        # Providers globais (Router, HttpClient + jwtInterceptor)
    │   ├── app.routes.ts                        # Rotas da aplicação
    │   ├── app.ts / app.html / app.scss         # Componente raiz
    │   ├── app.spec.ts                          # Teste unitário inicial (Vitest)
    │   ├── core/
    │   │   ├── guards/
    │   │   │   └── auth.guard.ts                # authGuard e adminGuard
    │   │   ├── interceptors/
    │   │   │   └── jwt.interceptor.ts           # Anexa Authorization: Bearer <token>
    │   │   ├── models/
    │   │   │   ├── auth.model.ts                # EnumPerfilUsuario, Login/Registro/AuthResponse
    │   │   │   ├── biometria-checkin.model.ts   # DTOs de biometria, check-in e SignalR
    │   │   │   └── evento.model.ts              # EnumStatusEvento, EventoAula e InscritoPresencaDto
    │   │   └── services/
    │   │       ├── auth.service.ts              # Autenticação, sessão em localStorage e Signals
    │   │       ├── biometria.service.ts         # Cadastro (FormData + LGPD) e revogação biométrica
    │   │       ├── checkin.service.ts           # Check-in facial (FormData) e fallback manual
    │   │       ├── eventos.service.ts           # Gestão de eventos, inscrições e lista de presenças
    │   │       └── presenca-signalr.service.ts  # Conexão SignalR (/hubs/presenca) em tempo real
    │   └── features/
    │       ├── autenticacao/
    │       │   └── autenticacao.component.ts    # Tela de login e cadastro de usuários
    │       └── participante/
    │           └── portal-participante.component.ts # Portal do participante (webcam LGPD + eventos)
```

---

## Camada `app/core/`

### Modelos (`src/app/core/models/`)
- **`auth.model.ts`**: `EnumPerfilUsuario`, `RegistrarUsuarioRequest`, `LoginRequest` e `AuthResponse`.
- **`evento.model.ts`**: `EnumStatusEvento`, `CriarEventoAulaRequest`, `EventoAulaResponse` e `InscritoPresencaDto`.
- **`biometria-checkin.model.ts`**: `CadastroBiometriaResponse`, `CheckInFallbackManualRequest`, `CheckInResponse` e `NotificacaoCheckInDto`.

### Serviços (`src/app/core/services/`)
- **`AuthService`**: gerencia registro, login, logout e persistência da sessão em `localStorage` (`olhar_presente_sessao`), expondo Signals reativos (`usuarioAtual`, `estaAutenticado`, `ehAdministrador`).
- **`BiometriaService`**: envia captura facial com aceite LGPD (`POST /api/biometria` via `multipart/form-data`) e revogação biométrica (`DELETE /api/biometria`).
- **`EventosService`**: encapsula listagem de eventos abertos, criação, início, encerramento, inscrição de participantes e consulta de presenças por evento.
- **`CheckInService`**: executa check-in facial enviando o frame capturado (`POST /api/eventos/{eventoId}/check-in/facial`) e fallback manual por documento (`POST /api/eventos/{eventoId}/check-in/manual`).
- **`PresencaSignalRService`**: gerencia a conexão com `/hubs/presenca` com reconexão automática e autenticação JWT via `accessTokenFactory`, entrando/saindo de grupos de evento (`EntrarNoGrupoEvento` / `SairDoGrupoEvento`) e expondo `ultimoCheckInRecebido` e `conectado` como Signals.

### Segurança HTTP e Rotas (`src/app/core/interceptors/` e `src/app/core/guards/`)
- **`jwtInterceptor`**: intercepta requisições HTTP e injeta automaticamente o cabeçalho `Authorization: Bearer <token>` quando há sessão ativa.
- **`authGuard`**: protege rotas que exigem autenticação, redirecionando para `/login`.
- **`adminGuard`**: restringe rotas administrativas a usuários autenticados com perfil `Administrador`, redirecionando demais usuários para `/participante`.

---

## Funcionalidades (`src/app/features/`)

- **`AutenticacaoComponent`** (`features/autenticacao/autenticacao.component.ts`): tela *standalone* com abas **Entrar** e **Criar Conta**, formulários reativos tipados (`ReactiveFormsModule`), seleção de perfil (`Participante` ou `Administrador`), exibição de erros e redirecionamento automático para `/admin` ou `/participante`.
- **`PortalParticipanteComponent`** (`features/participante/portal-participante.component.ts`): painel *standalone* do participante com captura facial via webcam (`getUserMedia` + `<canvas>` JPEG), aceite de consentimento **LGPD**, cadastro e revogação biométrica, além da listagem de eventos/aulas abertos com indicação de vagas e inscrição.

---

## Configuração de Ambiente

As URLs de integração com o backend ficam em [`src/environments/environment.ts`](src/environments/environment.ts):

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',
  hubUrl: 'http://localhost:5000/hubs/presenca'
};
```

> Ajuste a porta conforme o endereço em que a `OlharPresente.Api` estiver executando (por padrão `http://localhost:5295` via Docker Compose / `launchSettings.json`).

---

## Como Executar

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
