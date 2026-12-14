# Guia Passo a Passo — Deploy 100% Gratuito para Portfólio

Este guia descreve como publicar o **OlharPresente** gratuitamente combinando:
- **Neon.tech** (`PostgreSQL + pgvector`)
- **Hugging Face Spaces** (`vision-service` — Docker Free com 16 GB RAM)
- **MonsterASP.NET** (`OlharPresente.Api` — .NET 11 + SignalR)
- **Vercel** (`frontend/` — Angular 22 com HTTPS gratuito)
- **GitHub Actions** (Keep-Alive automático a cada 12 horas)

---

## 1. Banco de Dados — Neon.tech (`PostgreSQL + pgvector`)

1. Acesse [neon.tech](https://neon.tech) e crie um projeto gratuito (ex.: `olhar-presente`).
2. Na aba **Connection Details**, copie os dados (`Host`, `Database`, `User`, `Password`).
3. Monte a connection string no formato Npgsql:

```text
Host=ep-xxxx.us-east-2.aws.neon.tech;Port=5432;Database=neondb;Username=neondb_owner;Password=SUA_SENHA;SSL Mode=Require;Trust Server Certificate=true
```

> **Dica:** O `OlharPresenteDbContext` habilita automaticamente `CREATE EXTENSION IF NOT EXISTS vector;` quando as migrations são aplicadas na 1ª subida (`Database__AplicarMigrationsNoStartup=true`).

---

## 2. Motor de Visão Computacional — Hugging Face Spaces (Docker Free)

1. Acesse [huggingface.co/spaces](https://huggingface.co/spaces) e clique em **Create new Space**.
2. Preencha:
   - **Space name**: `olhar-presente-vision`
   - **SDK**: `Docker` → **Blank**
   - **Hardware**: `CPU basic · 2 vCPU · 16 GB RAM · Free`
   - **Visibility**: `Public` (ou `Private`, lembrando que `Public` facilita o `GET /health` sem token).
3. No `README.md` do Space, garanta que o cabeçalho YAML tenha `app_port: 7860`:

```yaml
---
title: OlharPresente Vision Service
emoji: 👁️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
---
```

4. Envie os arquivos da pasta `vision-service/` (`Dockerfile`, `requirements.txt` e a pasta `app/`) para o repositório do Space.
   - O [`vision-service/Dockerfile`](../vision-service/Dockerfile) já aceita `PORT` dinâmico (`${PORT:-8000}`); nas variáveis do Space (**Settings → Variables**), adicione:
     - `PORT=7860`
     - `APP_ENV=production`
5. Aguarde o build finalizar e teste no navegador:
   - `https://<seu-usuario>-olhar-presente-vision.hf.space/health` → deve retornar `{"status":"ok", ...}`.

---

## 3. Backend `.NET 11` + SignalR — MonsterASP.NET (Free)

1. Crie uma conta e um site gratuito em [monsterasp.net](https://www.monsterasp.net).
2. Verifique no painel do site se o **Application Pool** está em **64-bit** (`win-x64`) ou **32-bit** (`win-x86`).
3. Na raiz do projeto local, publique como **Self-Contained** (embute o runtime `.NET 11` sem depender da versão instalada no IIS):

```bash
dotnet publish OlharPresente.Api/OlharPresente.Api.csproj -c Release -r win-x64 --self-contained true -o ./publish-monster
```

*(Se o pool for 32-bit, troque `win-x64` por `win-x86`.)*

4. Abra o `publish-monster/web.config` gerado e adicione o bloco `<environmentVariables>` dentro de `<aspNetCore>`:

```xml
<aspNetCore processPath=".\OlharPresente.Api.exe" stdoutLogEnabled="false" stdoutLogFile=".\logs\stdout" hostingModel="inprocess">
  <environmentVariables>
    <environmentVariable name="ASPNETCORE_ENVIRONMENT" value="Production" />
    <environmentVariable name="ConnectionStrings__DefaultConnection" value="Host=...;Database=neondb;Username=...;Password=...;SSL Mode=Require;Trust Server Certificate=true" />
    <environmentVariable name="Jwt__ChaveSecreta" value="GERE_UMA_CHAVE_ALEATORIA_COM_NO_MINIMO_32_CARACTERES" />
    <environmentVariable name="Cors__OrigensPermitidas" value="https://SEU-PROJETO.vercel.app" />
    <environmentVariable name="VisaoComputacional__UrlBase" value="https://SEU-USUARIO-olhar-presente-vision.hf.space" />
    <environmentVariable name="Database__AplicarMigrationsNoStartup" value="true" />
    <environmentVariable name="AdminInicial__Email" value="admin@olharpresente.demo" />
    <environmentVariable name="AdminInicial__Senha" value="TroquePorUmaSenhaForte@2026" />
    <environmentVariable name="DemoSeed__Habilitado" value="true" />
  </environmentVariables>
</aspNetCore>
```

5. Envie o conteúdo de `publish-monster/` para a pasta `wwwroot` do MonsterASP.NET via **FTP** ou **WebDeploy**.
6. Teste os endpoints públicos:
   - `https://seu-site.runasp.net/health` (confirma conexão com o Neon)
   - `https://seu-site.runasp.net/api/saude/ia` (confirma conexão com o Hugging Face Spaces)

> **Após a 1ª subida:** opcionalmente altere `Database__AplicarMigrationsNoStartup` para `false` no `web.config` para deixar o startup ainda mais rápido.

---

## 4. Frontend Angular 22 — Vercel (Free)

1. Em [`frontend/src/environments/environment.prod.ts`](../frontend/src/environments/environment.prod.ts), aponte `apiUrl` e `hubUrl` para a URL HTTPS do MonsterASP.NET:

```ts
export const environment = {
  production: true,
  apiUrl: 'https://seu-site.runasp.net/api',
  hubUrl: 'https://seu-site.runasp.net/hubs/presenca'
};
```

2. Faça commit e push dessa alteração no GitHub.
3. Acesse [vercel.com](https://vercel.com) → **Add New Project** → importe o repositório `OlharPresente`.
4. Configure o projeto:
   - **Root Directory**: `frontend`
   - **Node.js Version**: `22.x` *(Settings → General → Node.js Version)*
   - **Build Command** e **Output Directory**: já vêm pré-configurados em [`frontend/vercel.json`](../frontend/vercel.json).
5. Clique em **Deploy**.
6. Copie a URL gerada (ex.: `https://olhar-presente.vercel.app`) e confirme que ela está exatamente igual em `Cors__OrigensPermitidas` no MonsterASP.NET.

---

## 5. Keep-Alive Automático — GitHub Actions (Grátis)

O workflow [`.github/workflows/keep-alive.yml`](../.github/workflows/keep-alive.yml) já está pronto no repositório e roda automaticamente a cada **12 horas** para impedir a hibernação do Hugging Face Spaces (48h).

1. No GitHub, abra **Settings → Secrets and variables → Actions → New repository secret**.
2. Cadastre:
   - `VISION_HEALTH_URL`: `https://<seu-usuario>-olhar-presente-vision.hf.space/health`
   - `API_HEALTH_URL`: `https://<seu-site>.runasp.net/health/live`
3. Na aba **Actions**, selecione **Keep-Alive Motor de IA e API** e clique em **Run workflow** para testar na hora.
