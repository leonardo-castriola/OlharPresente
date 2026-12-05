# Guia de Implantação em Produção — OlharPresente

Este guia consolida os passos operacionais para publicar a stack **OlharPresente** em produção utilizando `docker-compose.yml` + `docker-compose.prod.yml` atrás de um proxy reverso com **HTTPS/TLS**.

> Para requisitos institucionais, retenção biométrica, trilha de auditoria e pendências de validação pelo DPO/Jurídico, consulte também [`GOVERNANCA_BIOMETRIA_LGPD.md`](GOVERNANCA_BIOMETRIA_LGPD.md).

---

## 1. Preparação de Segredos e `.env`

1. Copie o modelo de variáveis e restrinja a permissão do arquivo no servidor:

```bash
cp .env.example .env
chmod 600 .env
```

2. Gere segredos fortes e aleatórios (nunca reutilize valores de desenvolvimento):

```bash
# Chave JWT (>= 32 bytes; recomendado 48 bytes em Base64)
openssl rand -base64 48

# Senha forte do PostgreSQL
openssl rand -base64 32
```

3. Preencha no `.env` os valores obrigatórios para `docker-compose.prod.yml`:

```env
ASPNETCORE_ENVIRONMENT=Production
APP_ENV=production

POSTGRES_DB=olhar_presente_db
POSTGRES_USER=olhar_admin
POSTGRES_PASSWORD=<SENHA_FORTE_GERADA>

JWT_CHAVE_SECRETA=<CHAVE_JWT_GERADA>
JWT_EMISSOR=OlharPresente.Api
JWT_AUDIENCIA=OlharPresente.Web

CORS_ORIGENS_PERMITIDAS=https://app.seudominio.com
APLICAR_MIGRATIONS_NO_STARTUP=false
HTTPS_REDIRECIONAR=true

# Proxy reverso TLS -> Nginx do frontend -> API (2 saltos)
PROXY_REDES_CONFIAVEIS=172.16.0.0/12,10.0.0.0/8,192.168.0.0/16
PROXY_PROXIES_CONFIAVEIS=
PROXY_FORWARD_LIMIT=2

# Limites de recursos dos containers
POSTGRES_MEM_LIMIT=1g
POSTGRES_CPU_LIMIT=1.0
VISION_MEM_LIMIT=2g
VISION_CPU_LIMIT=2.0
API_MEM_LIMIT=1g
API_CPU_LIMIT=1.0
FRONTEND_MEM_LIMIT=256m
FRONTEND_CPU_LIMIT=0.5

# Limites do vision-service e política LGPD
VISION_MAX_IMAGE_BYTES=5242880
VISION_MAX_CONCURRENT_INFERENCES=2
VISION_INFERENCE_TIMEOUT_SECONDS=10
BIOMETRIA_DIAS_RETENCAO=365
BIOMETRIA_VERSAO_TERMO=1.0
```

> **Fail-fast:** se `POSTGRES_PASSWORD`, `JWT_CHAVE_SECRETA` ou `CORS_ORIGENS_PERMITIDAS` estiverem ausentes, curtos ou com valores padrão/exemplo, tanto o Docker Compose quanto `ValidadorConfiguracaoSeguranca` abortam a subida imediatamente.

---

## 2. Aplicação Controlada de Migrations

Em produção, `APLICAR_MIGRATIONS_NO_STARTUP` permanece `false` por padrão. Escolha uma das estratégias abaixo antes de liberar o tráfego:

### Opção A — Script SQL idempotente (recomendado para pipelines CI/CD e DBA)

```bash
dotnet ef migrations script --idempotent \
  --project OlharPresente.Infrastructure \
  --startup-project OlharPresente.Api \
  -o migracao_producao.sql

# Revise o arquivo gerado e aplique no PostgreSQL de destino:
psql "$CONNECTION_STRING_PROD" -v ON_ERROR_STOP=1 -f migracao_producao.sql
```

### Opção B — Execução controlada única na primeira subida

1. Suba primeiro o banco e valide a saúde (`docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d postgres`).
2. Execute uma subida pontual com `APLICAR_MIGRATIONS_NO_STARTUP=true` e, após confirmar nos logs que todas as migrations foram aplicadas, volte para `false`.

---

## 3. Subida da Stack em Produção

Ignore o `docker-compose.override.yml` (exclusivo de desenvolvimento) passando explicitamente os dois arquivos:

```bash
# Valide a composição antes de subir
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet

# Build e subida em produção
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Comportamento garantido por padrão em `docker-compose.prod.yml`:
- `postgres`, `vision-service` e `pgadmin` **não** são expostos ao host/internet.
- `frontend-angular` (`127.0.0.1:4200`) e `api` (`127.0.0.1:5295`) escutam apenas em loopback para receber tráfego exclusivamente do proxy reverso TLS.
- O bundle Angular de produção (`environment.prod.ts`) usa caminhos relativos (`/api` e `/hubs/presenca`), encaminhados pelo Nginx interno (`frontend/nginx.conf`) para `http://api:8080`.

---

## 4. Configuração do Proxy Reverso TLS

### Opção A — Caddy (TLS automático via Let's Encrypt)

```caddyfile
app.seudominio.com {
    request_body {
        max_size 6MB
    }

    reverse_proxy 127.0.0.1:4200 {
        header_up X-Forwarded-Proto {scheme}
        header_up X-Forwarded-For {remote_host}
    }
}
```

### Opção B — Nginx no host (com certificado TLS / Certbot)

```nginx
server {
    listen 80;
    server_name app.seudominio.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name app.seudominio.com;

    ssl_certificate     /etc/letsencrypt/live/app.seudominio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.seudominio.com/privkey.pem;

    client_max_body_size 6m;

    location / {
        proxy_pass http://127.0.0.1:4200;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $http_connection;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 3600s;
    }
}
```

---

## 5. Bootstrap do 1º Administrador e Gestão de Acessos

1. Na primeira implantação (quando ainda não existe nenhum `Administrador` ativo no banco), preencha temporariamente no `.env`:
   - `ADMIN_INICIAL_EMAIL`
   - `ADMIN_INICIAL_SENHA` (mínimo 8 caracteres fortes)
   - `ADMIN_INICIAL_NOME`
   - `ADMIN_INICIAL_DOCUMENTO`
2. Suba a API e confirme no log a criação do administrador inicial.
3. **Remova `ADMIN_INICIAL_SENHA` do `.env`** após o bootstrap (o seed é idempotente e não recria quando já há administrador ativo).
4. Novos administradores devem ser promovidos exclusivamente via `PATCH /api/usuarios/{usuarioId}/perfil` por um administrador autenticado — toda alteração fica registrada na tabela `auditoria_alteracao_perfil`.

---

## 6. Rotina de Backup e Restauro (PostgreSQL)

Exemplo de backup lógico compactado e criptografado (ajuste o destino de armazenamento externo e a política de retenção em alinhamento com o DPO):

```bash
# Backup compactado via container postgres
DATA=$(date +%Y%m%d_%H%M%S)
docker exec olhar-presente-postgres \
  pg_dump -U "${POSTGRES_USER:-olhar_admin}" -d "${POSTGRES_DB:-olhar_presente_db}" -Fc \
  > "backup_olhar_presente_${DATA}.dump"

# Criptografe o artefato antes de enviar ao cofre/storage externo (ex.: age ou gpg)
gpg --symmetric --cipher-algo AES256 "backup_olhar_presente_${DATA}.dump"
shred -u "backup_olhar_presente_${DATA}.dump"
```

> **Atenção LGPD:** backups contendo a tabela `biometrias_faciais` também armazenam vetores biométricos. Defina junto ao DPO o prazo máximo de expiração de backups antigos e um procedimento para reaplicar revogações em caso de *restore*.

### Rotação de Chave JWT
Para rotacionar `JWT_CHAVE_SECRETA`, atualize o segredo no cofre/ambiente e reinicie o container `api`. Tokens emitidos com a chave antiga serão invalidados imediatamente (os usuários precisarão efetuar novo login).

---

## 7. Checklist de Validação Pós-Implantação

- [ ] `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` exibe `postgres`, `vision-service` e `api` como **`healthy`** e `frontend-angular` em execução.
- [ ] Portas `5432` (PostgreSQL), `8000` (`vision-service`) e `5050` (pgAdmin) **não** estão acessíveis externamente.
- [ ] `https://app.seudominio.com/swagger` e `https://app.seudominio.com/docs` retornam **`404`**.
- [ ] `curl -s http://127.0.0.1:5295/health` retorna HTTP **`200`** (`{"status":"saudavel","banco":"conectado"}`).
- [ ] `POST /api/autenticacao/registrar` (mesmo enviando `"perfil": 1`) cria conta como `Participante` (`perfil = 2`).
- [ ] Cadastro biométrico exibe versão do termo/finalidade/retenção, rejeita arquivos inválidos ou > 5 MB, e revogação (`DELETE /api/biometria`) limpa `biometrias_faciais` mantendo `GET /api/biometria/minha-auditoria`.
- [ ] WebSocket SignalR (`/hubs/presenca`) conecta via `wss://` no Painel Admin e no Modo Totem sem erro de proxy ou CORS.
