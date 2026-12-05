# Governança Técnica de Dados Biométricos — LGPD (OlharPresente)

> **Aviso importante:** este documento descreve os **controles técnicos e operacionais** implementados no código-fonte do sistema OlharPresente. Ele **não constitui parecer jurídico** nem substitui a validação formal da Política de Privacidade, do Relatório de Impacto à Proteção de Dados Pessoais (RIPD) e da base legal junto ao Encarregado pelo Tratamento de Dados (DPO) e à assessoria jurídica da instituição.

---

## 1. Natureza do Dado Tratado e Princípio da Minimização

O reconhecimento facial utiliza dados biométricos (considerados **dados pessoais sensíveis** nos termos do art. 5º, II, e art. 11 da LGPD — Lei nº 13.709/2018). Para minimizar riscos e exposição:

1. **Captura transitória da fotografia**: a imagem enviada pelo navegador (`POST /api/biometria` ou `POST /api/eventos/{eventoId}/check-in/facial`) é validada em memória (limite de 5 MB, allowlist `JPEG`/`PNG`/`WebP`, *magic bytes* e limites de dimensão) e encaminhada ao microserviço `vision-service`.
2. **Descarte imediato da foto**: o `vision-service` extrai um vetor matemático normalizado (embedding L2 de **512 floats**, modelo `buffalo_s`) e descarta a imagem original em memória — **nenhuma foto facial é gravada em disco, banco de dados ou object storage**.
3. **Escopo restrito de correspondência**: a busca vetorial (`pgvector`, distância de cosseno `<=>` com limiar mínimo `0.65`) filtra exclusivamente participantes **ativos**, com **inscrição confirmada** no evento em andamento e com **biometria dentro do prazo de retenção** (`data_expiracao_retencao > NOW()`).
4. **Alternativa sem biometria**: o sistema oferece **fallback manual** (`POST /api/eventos/{eventoId}/check-in/manual`) por documento/matrícula para titulares que optem por não consentir com a biometria ou em caso de indisponibilidade da câmera.

---

## 2. Consentimento Versionado e Finalidade

Antes de cadastrar ou atualizar a biometria facial, o Portal do Participante consulta `GET /api/biometria/termo-atual` e apresenta explicitamente ao titular:

- **Versão do termo vigente** (`BiometriaGovernanca:VersaoTermoAtual`, padrão `"1.0"`).
- **Finalidade específica** (`BiometriaGovernanca:FinalidadePadrao`): identificação biométrica por vetor facial exclusivamente para controle de presença nos eventos e aulas em que o titular estiver inscrito.
- **Prazo de retenção** (`BiometriaGovernanca:DiasRetencao`, padrão `365` dias).
- **Direito de revogação a qualquer momento** e aviso de descarte imediato da imagem original.

Na tabela `biometrias_faciais`, são persistidos junto ao vetor:

| Coluna | Descrição |
| --- | --- |
| `consentimento_lgpd` | Confirmação explícita do aceite (`true`). |
| `data_consentimento` | Carimbo de data/hora UTC do aceite ou renovação. |
| `versao_termo_consentimento` | Versão do termo aceito pelo titular (até 20 caracteres). |
| `finalidade_tratamento` | Finalidade declarada no momento do aceite (até 300 caracteres). |
| `data_expiracao_retencao` | Data/hora UTC limite para retenção do vetor facial. |

---

## 3. Retenção e Descarte Automatizado

- **Configuração**: o prazo de retenção é parametrizável via `BiometriaGovernanca:DiasRetencao` (variável de ambiente `BIOMETRIA_DIAS_RETENCAO`, padrão `365` dias) e a frequência de varredura via `BiometriaGovernanca:IntervaloLimpezaMinutos` (padrão `60` minutos).
- **Proteção imediata na consulta**: mesmo antes da próxima varredura periódica, vetores com `data_expiracao_retencao <= NOW()` já são ignorados na consulta de check-in facial.
- **Rotina automatizada (`LimpezaBiometriaExpiradaWorker`)**: executada em segundo plano pela API via `DescartarBiometriasExpiradasUseCase`, exclui fisicamente os registros vencidos de `biometrias_faciais` e grava na trilha de auditoria o evento `DescartadoPorRetencao` na mesma transação (`IUnitOfWork`).

---

## 4. Revogação pelo Titular

O titular pode revogar o consentimento a qualquer momento no Portal do Participante (`DELETE /api/biometria` → `RevogarBiometriaUseCase`):

1. O registro em `biometrias_faciais` (contendo o vetor de 512 dimensões) é **excluído fisicamente** do banco de dados.
2. Na **mesma transação**, é gravado um evento `Revogado` em `auditoria_consentimento_biometrico`.
3. Caso o titular tente realizar check-in em eventos futuros sem recadastrar biometria, o check-in continua possível via **fallback manual**.

---

## 5. Trilha de Auditoria Imutável (`auditoria_consentimento_biometrico`)

Para comprovar a conformidade do ciclo de vida do consentimento mesmo após a exclusão do vetor biométrico, toda mudança de estado gera um registro append-only em `auditoria_consentimento_biometrico`:

- **Ações rastreadas (`EnumAcaoConsentimento`)**:
  - `Concedido` (1) — primeiro cadastro biométrico com aceite do termo.
  - `Atualizado` (2) — atualização do vetor / renovação do consentimento.
  - `Revogado` (3) — revogação e exclusão física do vetor a pedido do titular.
  - `DescartadoPorRetencao` (4) — exclusão automática após expiração do prazo de retenção.
- **Ausência de dados biométricos na auditoria**: a tabela guarda apenas `id`, `usuario_id`, `acao`, `versao_termo`, `finalidade`, `ocorrido_em_utc` e `observacao` — **nunca** armazena vetores ou fotos.
- **Independência de ciclo de vida**: a exclusão do registro em `biometrias_faciais` não remove os registros correspondentes da trilha de auditoria.

---

## 6. Pendências para Validação Jurídica e do DPO (Antes de Produção)

Antes de disponibilizar o ambiente em produção, a organização controladora deve validar e formalizar:

- [ ] Aprovação do texto completo do Termo de Consentimento e da Política de Privacidade pelo Jurídico/DPO (e atualização de `BIOMETRIA_VERSAO_TERMO` sempre que o texto mudar).
- [ ] Definição institucional do prazo exato de retenção (`BIOMETRIA_DIAS_RETENCAO`) e do prazo de retenção da própria trilha de auditoria (`auditoria_consentimento_biometrico`).
- [ ] Elaboração do Relatório de Impacto à Proteção de Dados Pessoais (RIPD) para o tratamento de dados biométricos.
- [ ] Canal formal de atendimento aos direitos dos titulares (art. 18 da LGPD) e indicação pública do Encarregado (DPO).
- [ ] Política de backups criptografados do PostgreSQL e descarte de backups antigos compatível com a política de retenção/revogação.
