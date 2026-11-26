# Sistema Bioma: Aba "Atacado" (CRM de leads do atacado ClickToys)

## Resumo para o construtor

1. **Um único endpoint público:** `POST /api/atacado/leads` (+ `OPTIONS`), aceitando `application/json` **e** `text/plain` (fallback `sendBeacon`). O contrato das seções 3 e 7 é fixo: a landing page (LP) já está pronta para ele.
2. **Chave pública de ingestão:** no header `X-Lead-Key` **ou** no campo `key` do corpo JSON (usado pelo `sendBeacon`, que não envia headers). **Nunca** na query string. Remover `key` do payload antes de validar e gravar.
3. **CORS com allowlist exata** das 3 origens (seção 3.5), `OPTIONS` → `204` sem exigir chave, e headers CORS em **todas** as respostas (inclusive erros).
4. **Nunca perder lead válido:** idempotência por `client_event_id`, dedup por `whatsapp_e164` em 30 dias, honeypot `website`, rate limit por IP, e campos opcionais longos são **cortados, nunca rejeitados**. Notificação/CAPI rodam depois de gravar e não podem falhar o POST.
5. **Aba "Atacado" só para usuários autenticados** (lista, kanban, KPIs, detalhe, CSV) + regras de privacidade da seção 6. Segredos (token Meta CAPI, service role, sal do IP) ficam **só no servidor**.

> Itens **[SUPOSIÇÃO]** dependem da stack real do Bioma: adapte a implementação, mas não mude nomes de campos, enums, status HTTP nem o transporte da chave. Se algo da stack impedir um item, avise antes. Exemplos em Node/TypeScript + PostgreSQL/Supabase.

---

## 1. Objetivo e escopo

Nova aba **"Atacado"** no Sistema Bioma que armazena e gerencia todos os leads da LP de atacado:

- `https://atacado.clicktoysoficial.com` (produção)
- `https://clicktoys-atacado.clicktoys-atacado-lp.workers.dev` (URL temporária, também ativa)

**Usuários:** time comercial (atendimento via WhatsApp, follow-up, fechamento).

**Fluxo hoje:** o visitante completa o pop-up de 6 passos (ou o formulário `#cadastro`), dispara o evento Pixel `Lead` (Meta, Pixel `2189704205239072`) e é redirecionado para `wa.me/5542988667812` com mensagem pré-preenchida. Nada é salvo.

**Fluxo novo:** no mesmo clique, a LP envia o lead ao Bioma em segundo plano (fire-and-forget). O redirecionamento ao WhatsApp continua ocorrendo em ~400 ms, independentemente da resposta. O Bioma grava, deduplica e exibe o lead.

**Escopo:** endpoint de ingestão, tabelas, aba (lista/kanban/KPIs/detalhe/CSV), privacidade. **Fora do escopo:** disparo de mensagens em massa, ERP/estoque, mudanças na LP.

**Não funcionais:** resposta p95 < 500 ms (típico < 300 ms); sem redirecionamentos 3xx no endpoint; tolerante a campos opcionais ausentes ou vazios.

---

## 2. Modelo de dados

### 2.1 Pipeline (`status`)

| Valor | Rótulo na UI | Significado |
|---|---|---|
| `novo` | Novo | Acabou de chegar |
| `em_contato` | Em contato | Conversa aberta |
| `catalogo_enviado` | Catálogo enviado | Catálogo/tabela enviados |
| `negociando` | Negociando | Quantidade, frete, condições |
| `pedido_fechado` | Pedido fechado | Venda concluída (exige `valor_pedido`) |
| `perdido` | Perdido | Sem interesse/retorno (motivo vira nota) |

### 2.2 DDL (PostgreSQL / Supabase) **[SUPOSIÇÃO: Postgres]**

```sql
create extension if not exists pgcrypto; -- gen_random_uuid()

create type atacado_status as enum
  ('novo','em_contato','catalogo_enviado','negociando','pedido_fechado','perdido');

create table atacado_leads (
  id                uuid primary key default gen_random_uuid(),
  -- formulário
  nome              text        not null,            -- 2..80
  whatsapp          text        not null,            -- como digitado: "(42) 99999-8888"
  whatsapp_e164     text        not null,            -- recalculado no servidor: "5542999998888"
  cidade            text        not null,            -- 2..80
  uf                char(2)     not null,
  perfil            text        not null,            -- lista fechada (seção 3.2)
  interesse         text        not null,            -- lista fechada (seção 3.2)
  -- origem / atribuição (do 1º envio)
  source            text,                            -- 'popup' | 'form'
  cta               text,                            -- texto do botão que abriu o pop-up, ou 'cadastro-inline'
  page_url          text,
  referrer          text,
  utm_source        text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  fbclid            text, gclid text,
  user_agent        text,
  ip_hash           text,                            -- sha256(ip + ATACADO_IP_SALT); nunca o IP cru
  client_event_id   uuid        not null unique,     -- event id do 1º envio (= eventID do Pixel)
  -- gestão comercial
  status            atacado_status not null default 'novo',
  responsavel_id    uuid,                            -- FK p/ usuários do Bioma [SUPOSIÇÃO]
  valor_pedido      numeric(12,2),
  observacoes       text,
  tags              text[]      not null default '{}',
  ultimo_contato_em timestamptz,
  submissoes_count  int         not null default 1,
  -- auditoria
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);
create index atacado_leads_whats_idx  on atacado_leads (whatsapp_e164, criado_em desc);
create index atacado_leads_status_idx on atacado_leads (status);
create index atacado_leads_criado_idx on atacado_leads (criado_em desc);
create index atacado_leads_uf_idx     on atacado_leads (uf);
create index atacado_leads_resp_idx   on atacado_leads (responsavel_id);
create index atacado_leads_utm_idx    on atacado_leads (utm_source, utm_campaign);

-- Toda submissão aceita (inclusive deduplicada). client_event_id único = chave de idempotência.
create table atacado_submissoes_raw (
  id               uuid primary key default gen_random_uuid(),
  lead_id          uuid references atacado_leads(id) on delete cascade,
  client_event_id  uuid not null unique,
  payload          jsonb not null,               -- corpo validado, SEM o campo "key"
  recebido_em      timestamptz not null default now()
);

create type atacado_evento_tipo as enum
  ('criado','reenvio','status','nota','responsavel','valor','contato_whatsapp','tag','edicao');

create table atacado_lead_eventos (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references atacado_leads(id) on delete cascade,
  tipo        atacado_evento_tipo not null,
  de          text,
  para        text,
  texto       text,
  meta        jsonb,                             -- ex.: cta/utm do reenvio
  autor_id    uuid,                              -- null = sistema / LP
  criado_em   timestamptz not null default now()
);
create index atacado_eventos_lead_idx on atacado_lead_eventos (lead_id, criado_em desc);

create or replace function set_atualizado_em() returns trigger as $$
begin new.atualizado_em = now(); return new; end; $$ language plpgsql;
create trigger atacado_leads_upd before update on atacado_leads
  for each row execute function set_atualizado_em();
```

**Supabase:** RLS ligado nas 3 tabelas, **sem** policy pública. A ingestão grava com service role, somente no servidor. A UI acessa via sessão autenticada (seção 5.6).

### 2.3 Idempotência e deduplicação (uma transação)

```sql
begin;
-- a) idempotência: o mesmo client_event_id (fetch + beacon, retry) nunca duplica
insert into atacado_submissoes_raw (client_event_id, payload) values ($id, $payload)
  on conflict (client_event_id) do nothing returning id;
--    nada retornado -> select lead_id from atacado_submissoes_raw where client_event_id = $id;
--    commit; responder 200 {deduplicated:true}. Sem novo evento.
-- b) serializar envios simultâneos do mesmo número
select pg_advisory_xact_lock(hashtext($e164));
-- c) dedup: mesmo número nos últimos 30 dias
select id, status from atacado_leads
  where whatsapp_e164 = $e164 and criado_em >= now() - interval '30 days'
  order by criado_em desc limit 1 for update;
--    encontrou: submissoes_count += 1; evento 'reenvio' (meta: cta, source, utm_*);
--               se status = 'perdido' -> status 'novo' + evento 'status';
--               raw.lead_id = existente; commit; 200 {deduplicated:true}
--    não encontrou: insert atacado_leads; evento 'criado'; raw.lead_id = novo; commit; 201
commit;
```

Fora da janela de 30 dias o mesmo número vira lead novo (o histórico continua pesquisável pelo número).

---

## 3. API de ingestão

### 3.1 Endpoint

`POST /api/atacado/leads`, única rota pública do sistema.

- `Content-Type` aceito: `application/json` ou qualquer `text/plain` (ex.: `text/plain;charset=UTF-8`, enviado pelo `sendBeacon`). Em ambos, ler o corpo cru como UTF-8 e fazer `JSON.parse`.
- Corpo máximo: **8 KB** (a LP envia ~1,5 KB).
- Sem cookies/sessão: não usar `Access-Control-Allow-Credentials`.

### 3.2 Campos do corpo

Obrigatórios inválidos → `400`. **Opcionais nunca causam `400`**: se vierem longos demais, cortar no limite; se vierem `""` ou ausentes, gravar `NULL`. Campos desconhecidos: ignorar.

| Campo | Tipo | Obrig. | Regra |
|---|---|---|---|
| `nome` | string | sim | trim + colapsar espaços; mín. 2 (senão 400); cortar em 80 |
| `whatsapp` | string | sim | como digitado, máscara `(DD) XXXXX-XXXX` ou `(DD) XXXX-XXXX`; validado via normalização (3.3) |
| `whatsapp_e164` | string | não | enviado pela LP como `"55"+dígitos`; **ignorar e recalcular** no servidor |
| `cidade` | string | sim | trim + colapsar espaços; mín. 2; cortar em 80 |
| `uf` | string | sim | maiúsculas; uma das 27: `AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO` |
| `perfil` | string | sim | exatamente um de: `Lojista (loja física)` · `Loja online / marketplace` · `Revendedor(a)` · `Outro` |
| `interesse` | string | sim | exatamente um de: `Kit Top 4` · `Itens soltos` · `Os dois` |
| `client_event_id` | string | sim | UUID v4; idempotência + `event_id` da Meta CAPI (= `eventID` do Pixel) |
| `source` | string | não | `popup` ou `form`; outro valor → `NULL` |
| `cta` | string | não | cortar em 80 |
| `page_url`, `referrer` | string | não | cortar em 500 |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` | string | não | cortar em 120 |
| `fbclid`, `gclid` | string | não | cortar em 300 |
| `user_agent` | string | não | cortar em 400 |
| `created_at` | string | não | ISO-8601 do relógio do cliente; só informativo (ignorar se inválido; `criado_em` = `now()`) |
| `website` | string | não | **honeypot**: a LP envia sempre `""`. Preenchido = bot |
| `key` | string | não | chave pública (alternativa ao header). **Remover antes de validar/gravar** |

Schema de referência (Zod):

```ts
import { z } from "zod";
const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;
const opt = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined), z.string().optional());
const txt = (max: number) => z.string().transform((s) => s.trim().replace(/\s+/g, " ").slice(0, max)).pipe(z.string().min(2));

export const LeadSchema = z.object({
  nome: txt(80),
  whatsapp: z.string().max(30),
  cidade: txt(80),
  uf: z.string().transform((s) => s.trim().toUpperCase()).pipe(z.enum(UFS)),
  perfil: z.enum(["Lojista (loja física)", "Loja online / marketplace", "Revendedor(a)", "Outro"]),
  interesse: z.enum(["Kit Top 4", "Itens soltos", "Os dois"]),
  client_event_id: z.string().uuid(),
  source: z.preprocess((v) => (v === "popup" || v === "form" ? v : undefined), z.enum(["popup", "form"]).optional()),
  cta: opt(80), page_url: opt(500), referrer: opt(500),
  utm_source: opt(120), utm_medium: opt(120), utm_campaign: opt(120), utm_content: opt(120), utm_term: opt(120),
  fbclid: opt(300), gclid: opt(300), user_agent: opt(400), created_at: opt(40),
}).strip(); // whatsapp_e164, website, key e desconhecidos não entram no objeto validado
```

### 3.3 Normalização de `whatsapp_e164`

```ts
function toE164(raw: string): string | null {
  let d = raw.replace(/\D/g, "").replace(/^0+/, "");          // tira prefixo de tronco "0"
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2); // já veio com DDI
  if (d.length !== 10 && d.length !== 11) return null;
  if (!/^[1-9]{2}/.test(d)) return null;                       // DDD 11..99 sem zero
  return "55" + d;                                             // ex.: 5542999998888
}
```

Não exigir o `9` inicial do celular (a LP aceita 10 ou 11 dígitos; rejeitar aqui perderia o lead). Não remover `55` de números com 10/11 dígitos (DDD 55 existe no RS).

Demais strings: remover caracteres de controle. Na UI, **sempre escapar** dados do lead (nunca `innerHTML`).

### 3.4 Respostas

| Status | Quando | Corpo |
|---|---|---|
| `201` | lead novo | `{"ok":true,"id":"<uuid>","deduplicated":false}` |
| `200` | `client_event_id` repetido **ou** mesmo número em 30 dias | `{"ok":true,"id":"<uuid do lead>","deduplicated":true}` |
| `200` | honeypot `website` preenchido | `{"ok":true}`; **nada gravado** |
| `400` | JSON inválido ou obrigatório inválido | `{"ok":false,"error":"validation","fields":{"whatsapp":"inválido"}}` |
| `403` | chave ausente/errada, ou `Origin` presente fora da allowlist | `{"ok":false,"error":"forbidden"}` |
| `413` | corpo > 8 KB | `{"ok":false,"error":"too_large"}` |
| `415` | `Content-Type` diferente de JSON/text-plain | `{"ok":false,"error":"unsupported_media_type"}` |
| `429` | rate limit | `{"ok":false,"error":"rate_limited"}` + `Retry-After: 60` |
| `500` | erro inesperado | `{"ok":false,"error":"internal"}` (logar sem dados pessoais; nunca stack) |

A resposta **nunca** devolve dados pessoais. `401` fica reservado às rotas internas sem sessão (seção 5.6).

### 3.5 CORS (allowlist exata)

Env `ATACADO_ALLOWED_ORIGINS` (separada por vírgula), comparação exata, sem curinga:

```
https://atacado.clicktoysoficial.com,https://clicktoys-atacado.clicktoys-atacado-lp.workers.dev,http://localhost:5173
```

Para origem permitida, em **todas** as respostas (2xx, 4xx, 5xx e `OPTIONS`):

```
Access-Control-Allow-Origin: <origem recebida>   (nunca "*")
Vary: Origin
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type, X-Lead-Key
Access-Control-Max-Age: 86400
```

- `OPTIONS` de origem permitida → `204` com esses headers, **sem** exigir chave e sem rate limit pesado. Origem não permitida → `403` sem headers CORS.
- `POST` com `Origin` presente e fora da lista → `403`. `POST` **sem** `Origin` (curl, testes de servidor) é aceito se a chave for válida.
- `Origin` não é autenticação (clientes fora do navegador forjam); serve só para o CORS.
- Para tirar o `localhost:5173` da produção, basta editar a env.

### 3.6 Chave pública de ingestão

- Env `ATACADO_LEAD_KEY` (aceitar lista separada por vírgula para rotação sem downtime). Valor aleatório longo, ex.: `ct_atacado_pub_` + 32 caracteres.
- Lida de: header `X-Lead-Key` **ou** campo `key` do corpo JSON (qualquer `Content-Type` aceito). Se ambos vierem, vale o header. **Não** ler da query string. Comparar em tempo constante.
- É **pública** (embutida no JS da LP): serve para filtrar ruído e permitir rotação, não é segredo. A proteção real é o conjunto CORS + rate limit + validação + honeypot + idempotência. Opcional futuro: Cloudflare Turnstile (deixar preparado e desligado).
- **Rate limit:** 20 req/min por IP (IP de `CF-Connecting-IP` ou `X-Forwarded-For` do proxy confiável) e teto global de 600 req/min. Contar todos os `POST` (inclusive 4xx). Excedeu → `429`. O limite por IP é folgado de propósito: operadoras móveis compartilham IP (CGNAT) e um `429` significa lead perdido, pois a LP não reenvia 4xx.

### 3.7 Ordem do handler **[SUPOSIÇÃO: framework HTTP qualquer]**

```ts
export async function POST(req: Request, ctx: { waitUntil(p: Promise<unknown>): void }) {
  const origin = req.headers.get("origin");                       // cors(origin) aplica os headers da 3.5
  if (origin && !allowedOrigins.includes(origin)) return json(403, { ok: false, error: "forbidden" }, null);
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.startsWith("application/json") && !ct.startsWith("text/plain")) return json(415, { ok: false, error: "unsupported_media_type" }, origin);
  const raw = await readTextUtf8(req, 8192);                     // null se passar de 8 KB
  if (raw === null) return json(413, { ok: false, error: "too_large" }, origin);
  if (!(await rateLimit(ip(req)))) return json(429, { ok: false, error: "rate_limited" }, origin, { "Retry-After": "60" });
  let body: any; try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "validation", fields: { _: "json inválido" } }, origin); }
  const key = req.headers.get("x-lead-key") ?? (typeof body?.key === "string" ? body.key : "");
  if (!validKey(key)) return json(403, { ok: false, error: "forbidden" }, origin);
  delete body.key;
  if (typeof body.website === "string" && body.website.trim()) return json(200, { ok: true }, origin); // honeypot
  const p = LeadSchema.safeParse(body);
  if (!p.success) return json(400, { ok: false, error: "validation", fields: flatten(p.error) }, origin);
  const e164 = toE164(p.data.whatsapp);
  if (!e164) return json(400, { ok: false, error: "validation", fields: { whatsapp: "inválido" } }, origin);
  const r = await upsertLead({ ...p.data, whatsapp_e164: e164, ip_hash: hashIp(ip(req)) }); // seção 2.3
  if (r.created) {                                               // efeitos colaterais: depois de gravar, nunca falham o POST
    ctx.waitUntil(notifyTeam(r.lead).catch(log));                // ou fila/job; em serverless não usar setTimeout solto
    ctx.waitUntil(sendCapi(r.lead, ip(req), req.headers.get("user-agent")).catch(log));
  }
  return json(r.created ? 201 : 200, { ok: true, id: r.id, deduplicated: !r.created }, origin);
}
```

### 3.8 Meta Conversions API (OPCIONAL)

- Evento server-side `Lead` com `event_id = client_event_id` (o Pixel do navegador usa o mesmo valor como `eventID`, então a Meta deduplica).
- `POST https://graph.facebook.com/<versão estável vigente>/2189704205239072/events`, token em `META_CAPI_TOKEN`, **somente no servidor** (nunca na LP, nunca no repositório).
- Payload: `event_name:"Lead"`, `event_time` (unix s), `event_id`, `action_source:"website"`, `event_source_url: page_url`, `user_data`: SHA-256 minúsculo de `ph` (e164), `fn` (primeiro nome, minúsculo), `ct` (cidade minúscula sem acento/espaço), `st` (uf minúscula), `country` (`"br"`); mais `client_user_agent`, `client_ip_address` (IP cru só neste envio, não gravar) e `fbc = "fb.1.<criado_em em ms>.<fbclid>"` quando houver `fbclid`.
- Só para lead novo (`201`). Falha → só log.
- Ligar apenas depois de o jurídico validar a base legal para compartilhar com a Meta (seção 6).

---

## 4. Notificação ao time (OPCIONAL)

Após gravar lead **novo**, assíncrono, timeout 3 s, sem afetar a resposta e sem retry em loop:

| Canal | Env |
|---|---|
| Slack/Discord (webhook) | `ATACADO_NOTIFY_WEBHOOK_URL` |
| E-mail | `ATACADO_NOTIFY_EMAILS` |
| WhatsApp (Z-API/Evolution/Cloud API) | `ATACADO_NOTIFY_WA_*` |

Texto: `Novo lead atacado: {nome} ({perfil}) de {cidade}/{uf}, interesse: {interesse}. Abrir: {url_do_bioma}/atacado?lead={id}`. Em reenvio, notificar só se o lead foi reaberto de `perdido`. Somente canais internos e privados.

---

## 5. Aba "Atacado" (UI)

### 5.1 Lista
- Paginada (25/50/100), padrão `criado_em desc`.
- Colunas: Nome, WhatsApp (clicável), Cidade/UF, Perfil, Interesse, Status (badge), Responsável, Origem (`utm_source`/`cta`), Criado em (relativo + absoluto em `America/Sao_Paulo`), Último contato, Valor. Ícone "reenviou ×N" se `submissoes_count > 1`.
- Filtros combináveis, refletidos na URL: status (multi), UF (multi), perfil, interesse, responsável, período (hoje/7d/30d/personalizado), `utm_source`, `utm_campaign`, `source`, `cta`, tag, "sem responsável", "sem contato há > N dias".
- Busca (debounce 300 ms): nome, cidade, WhatsApp com ou sem máscara (comparar dígitos com `whatsapp_e164`).
- Ações em massa: atribuir responsável, mudar status, adicionar tag.
- **Exportar CSV** do filtro atual: UTF-8 com BOM, separador `;`, datas ISO, prefixar `'` em células que começam com `= + - @` (anti-injeção de fórmula). Registrar quem exportou.

### 5.2 KPIs (respeitam o período)
Leads hoje/7d/30d com variação; funil por status (contagem e %); conversão = `pedido_fechado / total`; soma de `valor_pedido` fechado; top 5 UFs; por perfil, interesse e origem (`utm_source`+`utm_campaign`, "direto" se vazio); tempo médio até o primeiro contato (`criado` → primeiro evento `status` saindo de `novo`). Gráficos simples, sem dependência pesada.

### 5.3 Kanban
- Alternância Lista | Kanban (preferência por usuário). 6 colunas = status, com contador e soma de valor; até 50 cartões por coluna + "carregar mais".
- Cartão: nome, cidade/UF, perfil, interesse, idade do lead, responsável.
- Arrastar muda status (otimista; reverter com aviso se falhar) e grava evento `status` (`de`, `para`, autor). Para `pedido_fechado` pede `valor_pedido`; para `perdido` pede motivo (nota).
- Mobile: rolagem horizontal e menu "Mover para..." no lugar do arrastar.

### 5.4 Detalhe (drawer; deep link `?lead=<id>`)
1. Dados do formulário editáveis (evento `edicao`).
2. Gestão: status, responsável, valor (BRL), tags, observações.
3. **Abrir WhatsApp:** `https://wa.me/<whatsapp_e164>?text=<template codificado>` em nova aba; registra `contato_whatsapp`, atualiza `ultimo_contato_em`; se `novo`, sugerir `em_contato`. Template editável:
   ```
   Olá, {primeiro_nome}! Aqui é da ClickToys. Recebi seu interesse no atacado ({interesse}) e vou te enviar o catálogo e a tabela de preços. Você é {perfil} em {cidade}/{uf}, certo?
   ```
4. Linha do tempo (eventos, mais recentes primeiro) + campo de nota (Enter envia).
5. Origem (recolhida): `source`, `cta`, `page_url`, `referrer`, UTMs, `fbclid`/`gclid`, `user_agent`.
6. "Excluir lead" (só `gestor`, com confirmação): exclusão definitiva (seção 6).

### 5.5 Mobile
≥ 360 px: lista vira cartões, filtros em painel deslizante, drawer em tela cheia, alvos de toque ≥ 44 px, botão WhatsApp fixo no topo do detalhe, sem rolagem horizontal fora do kanban.

### 5.6 Permissões
- Tudo em `/atacado` e `/api/atacado/*` exige sessão do Bioma **[SUPOSIÇÃO: auth existente]**, exceto `POST`/`OPTIONS /api/atacado/leads`. Sem sessão → `401`.
- Papéis: `comercial` (ver/editar, status, notas, exportar), `gestor` (tudo + massa + excluir + configurações), `leitura` (só ver). A aba some do menu sem permissão.
- Toda escrita da UI gera evento com `autor_id`.

### 5.7 API interna (referência)

| Método | Rota | Função |
|---|---|---|
| GET | `/api/atacado/leads?status=&uf=&perfil=&interesse=&q=&from=&to=&utm_source=&page=` | lista + total (exige sessão) |
| GET | `/api/atacado/leads/:id` | detalhe + eventos |
| PATCH | `/api/atacado/leads/:id` | status, responsável, valor, tags, observações, dados |
| POST | `/api/atacado/leads/:id/eventos` | nota / contato_whatsapp |
| GET | `/api/atacado/kpis?from=&to=` | agregados |
| GET | `/api/atacado/export.csv?<filtros>` | CSV |
| DELETE | `/api/atacado/leads/:id` | exclusão definitiva (gestor) |

---

## 6. Privacidade e LGPD

> Orientação técnica para a implementação, **não é parecer jurídico**. Base legal, prazos, texto de aviso e uso dos dados para anúncios devem ser definidos pelo jurídico/encarregado (DPO) da ClickToys antes do go-live.

| Tema | Regra técnica |
|---|---|
| **Base legal** | A definir pelo jurídico. O sistema deve permitir registrar a finalidade (atendimento comercial ao pedido do próprio visitante). Envio à Meta via CAPI só depois dessa validação. |
| **Minimização** | Guardar só os campos desta spec. IP nunca em texto: apenas `ip_hash` com sal secreto (`ATACADO_IP_SALT`). |
| **Aviso na LP** | Fica a cargo de quem mantém a LP (link para política de privacidade perto do botão de envio). |
| **Retenção** | Job periódico anonimiza leads `perdido` ou sem atividade após o prazo definido pelo jurídico (sugestão técnica: 24 meses): `nome = 'anonimizado'`, `whatsapp`/`whatsapp_e164` = `'anonimizado'`, `cidade = ''`, `observacoes = null`, apagar `payload` das submissões; manter UF/perfil/interesse/UTM para estatística. Prazo configurável por env. |
| **Pedidos do titular** | Ferramenta para `gestor`: buscar por número, exportar tudo (lead + eventos + submissões) e, se pedido, excluir definitivamente (`delete` em cascata), gravando no log de auditoria do Bioma apenas data, executor e id (sem dados pessoais). |
| **Acesso** | Só staff autenticado, papéis mínimos, log de exportações. Backups com o mesmo nível de proteção. |
| **Exposição** | Nenhuma rota pública lista leads. A ingestão só devolve `id`/`deduplicated`. Logs sem corpo completo e sem WhatsApp. |
| **Compartilhamento** | Meta (se CAPI ligada) recebe só hashes SHA-256 + IP/UA do evento. Notificações só em canais internos. |

---

## 7. Contrato com a landing page (já implementado na LP)

### 7.1 Variáveis de build da LP (Vite)

```
VITE_LEADS_ENDPOINT=https://<dominio-do-bioma>/api/atacado/leads
VITE_LEADS_KEY=<mesmo valor de ATACADO_LEAD_KEY>
```

Se **qualquer uma** estiver vazia, a LP não envia nada e mantém o fluxo atual (Pixel + WhatsApp). Nenhum segredo vai para a LP.

### 7.2 Comportamento exato da LP

1. No envio (pop-up ou formulário), gera `client_event_id` (UUID v4) e dispara `fbq('track','Lead',{}, {eventID: client_event_id})`.
2. Se o honeypot `website` estiver preenchido, **não** envia ao Bioma (o usuário segue normalmente).
3. `fetch(POST, keepalive:true, Content-Type: application/json, header X-Lead-Key)`, abortado em 2,5 s. Sem `await`: o redirecionamento ao WhatsApp acontece em ~400 ms de qualquer forma, e nenhum erro é exibido ao usuário.
4. **Fallback** (uma única vez, mesmo `client_event_id`) quando o `fetch` falha por rede/CORS ou volta `5xx`: `navigator.sendBeacon(ENDPOINT, Blob(JSON com o campo "key" incluído, type "text/plain;charset=UTF-8"))`. Sem query string. Respostas `4xx` não são reenviadas.
5. Antes de enviar, a LP corta os campos nos limites da seção 3.2 e o servidor recalcula o `whatsapp_e164`.

### 7.3 Payload exato (fetch)

```json
{
  "nome": "Maria Souza",
  "whatsapp": "(42) 99999-8888",
  "whatsapp_e164": "5542999998888",
  "cidade": "Ponta Grossa",
  "uf": "PR",
  "perfil": "Lojista (loja física)",
  "interesse": "Kit Top 4",
  "source": "popup",
  "cta": "Quero o Kit Top 4",
  "page_url": "https://atacado.clicktoysoficial.com/?utm_source=facebook&utm_campaign=atacado_nov",
  "referrer": "https://l.facebook.com/",
  "utm_source": "facebook",
  "utm_medium": "paid",
  "utm_campaign": "atacado_nov",
  "utm_content": "video_01",
  "utm_term": "",
  "fbclid": "IwAR0exemplo",
  "gclid": "",
  "user_agent": "Mozilla/5.0 (Linux; Android 14) ...",
  "created_at": "2026-11-24T14:03:21.123Z",
  "client_event_id": "3f1c2b9e-6a4d-4b0e-9d0a-7e2c1a5b8f10",
  "website": ""
}
```

No beacon é o mesmo objeto com `"key": "<chave>"` a mais, enviado como `text/plain;charset=UTF-8`. No formulário inline, `source = "form"` e `cta = "cadastro-inline"`. UTMs/`fbclid`/`gclid` são do primeiro acesso da sessão; ausentes vêm `""`.

### 7.4 O que o sistema garante à LP
- `201`/`200` com `{"ok":true,...}`; headers CORS em todas as respostas; `OPTIONS` rápido (`204`).
- Sem redirecionamentos 3xx no endpoint (quebram `POST`/beacon).
- Idempotência por `client_event_id`, já que fetch + beacon podem chegar os dois.

---

## 8. Testes de aceitação

### 8.1 Checklist
- [ ] Aba "Atacado" visível só para usuários autorizados; sem login, `/atacado` e `GET /api/atacado/leads` → `401`.
- [ ] `POST` válido → `201` com `id`, status `novo`.
- [ ] Mesmo `client_event_id` → `200 deduplicated:true`, sem lead nem evento novo.
- [ ] Mesmo WhatsApp, outro `client_event_id`, < 30 dias → `200 deduplicated:true`, `submissoes_count` +1, evento `reenvio`, submissão raw gravada.
- [ ] Mesmo WhatsApp após 30 dias → lead novo.
- [ ] WhatsApp com 9 dígitos, UF inválida, perfil/interesse fora da lista, `client_event_id` não-UUID → `400` com `fields`.
- [ ] `page_url` com 900 caracteres ou `user_agent` com 600 → aceito (`201`), gravado cortado.
- [ ] Honeypot preenchido → `200 {"ok":true}`, nada gravado.
- [ ] Sem chave ou chave errada → `403`. `Origin` fora da allowlist → `403`, sem headers CORS.
- [ ] Chave com `?k=` na URL e sem header/campo → `403` (a query não é aceita).
- [ ] `text/plain` com `key` no corpo → aceito; o campo `key` **não** aparece em `atacado_submissoes_raw.payload`.
- [ ] 21ª requisição do mesmo IP em 1 min → `429` com `Retry-After`.
- [ ] `OPTIONS` → `204` com headers corretos para as 3 origens.
- [ ] Falha na notificação/CAPI não impede o `201`.
- [ ] Filtros, busca (com e sem máscara), paginação e KPIs conferem.
- [ ] Kanban muda status e grava evento; `pedido_fechado` exige valor.
- [ ] "Abrir WhatsApp" abre `wa.me/55...` com o template e registra `contato_whatsapp`.
- [ ] CSV abre no Excel com acentos corretos e sem injeção de fórmula.
- [ ] Em 375 px, lista, filtros, kanban e drawer são utilizáveis.
- [ ] Exclusão remove lead, eventos e submissões; nenhuma resposta pública expõe dados pessoais.

### 8.2 `curl` (bash)

```bash
URL="https://<dominio-do-bioma>/api/atacado/leads"; KEY="<chave>"
O="Origin: https://atacado.clicktoysoficial.com"

# 1) Lead válido -> 201
curl -i -X POST "$URL" -H "$O" -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" \
  -d '{"nome":"Teste Atacado","whatsapp":"(42) 99999-8888","cidade":"Ponta Grossa","uf":"PR","perfil":"Lojista (loja física)","interesse":"Kit Top 4","source":"popup","cta":"teste","client_event_id":"11111111-1111-4111-8111-111111111111","website":""}'

# 2) Repetir o comando 1 (mesmo client_event_id) -> 200 deduplicated:true

# 3) Mesmo WhatsApp, outro client_event_id -> 200 deduplicated:true
curl -i -X POST "$URL" -H "$O" -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" \
  -d '{"nome":"Teste Atacado","whatsapp":"(42) 99999-8888","cidade":"Ponta Grossa","uf":"PR","perfil":"Lojista (loja física)","interesse":"Os dois","client_event_id":"22222222-2222-4222-8222-222222222222"}'

# 4) Obrigatórios inválidos -> 400
curl -i -X POST "$URL" -H "$O" -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" \
  -d '{"nome":"A","whatsapp":"123","cidade":"","uf":"XX","perfil":"?","interesse":"?","client_event_id":"x"}'

# 5) Honeypot -> 200 {"ok":true}, nada gravado
curl -i -X POST "$URL" -H "$O" -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" \
  -d '{"nome":"Bot","whatsapp":"(11) 98888-7777","cidade":"Sao Paulo","uf":"SP","perfil":"Outro","interesse":"Os dois","client_event_id":"33333333-3333-4333-8333-333333333333","website":"http://spam"}'

# 6) Sem chave -> 403
curl -i -X POST "$URL" -H "$O" -H "Content-Type: application/json" -d '{}'

# 7) Estilo sendBeacon: text/plain com "key" no corpo -> 201
curl -i -X POST "$URL" -H "$O" -H "Content-Type: text/plain;charset=UTF-8" \
  -d '{"key":"'"$KEY"'","nome":"Beacon Teste","whatsapp":"(41) 99777-6666","cidade":"Curitiba","uf":"PR","perfil":"Revendedor(a)","interesse":"Itens soltos","source":"form","cta":"cadastro-inline","client_event_id":"44444444-4444-4444-8444-444444444444","website":""}'

# 8) Chave só na query string -> 403 (não suportado)
curl -i -X POST "$URL?k=$KEY" -H "$O" -H "Content-Type: text/plain;charset=UTF-8" \
  -d '{"nome":"Query Teste","whatsapp":"(41) 99777-5555","cidade":"Curitiba","uf":"PR","perfil":"Outro","interesse":"Os dois","client_event_id":"55555555-5555-4555-8555-555555555555"}'

# 9) Preflight -> 204 com Access-Control-Allow-Origin: http://localhost:5173
curl -i -X OPTIONS "$URL" -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type,x-lead-key"

# 10) Origem não permitida -> 403 sem headers CORS
curl -i -X POST "$URL" -H "Origin: https://exemplo-nao-permitido.com" -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" -d '{}'

# 11) Rate limit: 25 chamadas seguidas; a partir da 21ª -> 429
for i in $(seq 1 25); do curl -s -o /dev/null -w "%{http_code}\n" -X POST "$URL" -H "$O" \
  -H "Content-Type: application/json" -H "X-Lead-Key: $KEY" -d '{}'; done
```

Os de número 1 a 8 contam no rate limit: espere 1 minuto antes do teste 11. Depois, apagar os leads de teste pela aba ou por SQL.

---

## 9. Passo a passo

1. Implementar: migration (2), endpoint (3), aba (5), privacidade (6).
2. Envs no servidor: `ATACADO_LEAD_KEY`, `ATACADO_ALLOWED_ORIGINS` (3 origens da 3.5), `ATACADO_IP_SALT`; opcionais `META_CAPI_TOKEN`, `ATACADO_NOTIFY_*`.
3. Publicar com HTTPS e rodar o checklist e os `curl` da seção 8 contra a URL real (sem 301/302 no `POST`).
4. Devolver ao responsável pela LP exatamente:

   | Item | Exemplo |
   |---|---|
   | URL completa do endpoint | `https://<dominio-do-bioma>/api/atacado/leads` |
   | Valor da chave pública | `ct_atacado_pub_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` |

   Se houver ambiente de homologação, informar a URL separada (para testar com `http://localhost:5173`).
5. A LP configura `VITE_LEADS_ENDPOINT`/`VITE_LEADS_KEY`, publica, e o time faz um envio real: o lead deve aparecer na aba em segundos.
6. Primeiras 48 h: acompanhar `4xx/5xx/429`; comparar leads na aba com eventos `Lead` do Pixel (diferença grande indica CORS, chave ou bloqueador); se a CAPI estiver ligada, conferir a deduplicação no Gerenciador de Eventos.
