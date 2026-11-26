import { INTERESSES, PERFIS, UFS, WA_TEMPLATE } from "../data/content";
import { getWhatsapp } from "./assets";

/* Constantes e rotina de envio compartilhadas pelo pop-up de captura. */
export { INTERESSES, PERFIS, UFS };

export const LEAD_OPEN_EVENT = "lead:open";
export const LEAD_STATE_EVENT = "lead:state"; // detail: { open: boolean }
export const LEAD_NAV_EVENT = "lead:navigate"; // cancelável: permite interceptar a navegação (testes)

export type LeadValues = { nome: string; whats: string; cidade: string; uf: string; perfil: string; interesse: string };
export const EMPTY_LEAD: LeadValues = { nome: "", whats: "", cidade: "", uf: "", perfil: "", interesse: "" };

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function track(kind: "track" | "trackCustom", name: string, eventId?: string) {
  try {
    if (eventId) window.fbq?.(kind, name, {}, { eventID: eventId });
    else window.fbq?.(kind, name);
  } catch {
    /* analytics nunca quebra a UI */
  }
}

let lastCta = "";
export function openLead(source?: string) {
  lastCta = source ?? "";
  window.dispatchEvent(new CustomEvent(LEAD_OPEN_EVENT, { detail: { source } }));
}

export const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export const validPhone = (v: string) => {
  const n = v.replace(/\D/g, "").length;
  return n >= 10 && n <= 11;
};

/** Mensagem exatamente no formato do formulário #cadastro. */
export function buildMessage(f: LeadValues): string {
  // replacer em função: "$&", "$1" digitados pelo usuário não são interpretados
  const vals: Record<string, string> = {
    nome: f.nome.trim().replace(/\s+/g, " "),
    cidade: f.cidade.trim().replace(/\s+/g, " "),
    uf: f.uf,
    perfil: f.perfil,
    interesse: f.interesse,
    whats: f.whats,
  };
  return WA_TEMPLATE.replace(/\{(nome|cidade|uf|perfil|interesse|whats)\}/g, (_, k: string) => vals[k]);
}

export function buildUrl(f: LeadValues): string {
  return `https://wa.me/${getWhatsapp()}?text=${encodeURIComponent(buildMessage(f))}`;
}

/* ---------- integração Sistema Bioma (não bloqueante) ----------
 * Contrato: SISTEMA-BIOMA-ABA-ATACADO.md, seções 3 e 7.
 * - Desligada se VITE_LEADS_ENDPOINT ou VITE_LEADS_KEY estiver vazio: nada é enviado nem gravado.
 * - fetch JSON com header X-Lead-Key; se a rede falhar (ou 5xx), fallback sendBeacon text/plain
 *   com a chave no CORPO (campo "key"), nunca na query string.
 * - Nunca bloqueia nem atrasa o redirecionamento e nunca mostra erro ao usuário.
 * - Nenhum segredo no front: a chave é pública; o token da Meta CAPI fica só no servidor.
 */
const LEADS_ENDPOINT = (import.meta.env.VITE_LEADS_ENDPOINT ?? "").trim();
const LEADS_KEY = (import.meta.env.VITE_LEADS_KEY ?? "").trim();
const LEADS_ON = !!LEADS_ENDPOINT && !!LEADS_KEY;
const ATTR_KEY = "ct_attr_v1";
const ATTR_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const;
type AttrField = (typeof ATTR_FIELDS)[number];
type Attr = Record<AttrField, string>;
/* limites iguais aos da spec (seção 3.2): o cliente corta para o servidor nunca rejeitar por tamanho */
const MAX: Record<AttrField, number> = {
  utm_source: 120,
  utm_medium: 120,
  utm_campaign: 120,
  utm_content: 120,
  utm_term: 120,
  fbclid: 300,
  gclid: 300,
};
const cut = (v: string, n: number) => (v.length > n ? v.slice(0, n) : v);
const clean = (v: string, n: number) => cut(v.trim().replace(/\s+/g, " "), n);

const warn = (...a: unknown[]) => {
  if (import.meta.env.DEV) console.warn("[leads]", ...a);
};

/** Lê UTMs/fbclid/gclid da URL e persiste na sessão (primeiro toque vence; sobrevive à navegação). */
export function captureAttribution(): Attr {
  const out = Object.fromEntries(ATTR_FIELDS.map((k) => [k, ""])) as Attr;
  if (!LEADS_ON) return out; // integração desligada: não toca no sessionStorage
  try {
    const raw = sessionStorage.getItem(ATTR_KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<Attr>;
      for (const k of ATTR_FIELDS) {
        const v = j[k];
        if (typeof v === "string") out[k] = cut(v, MAX[k]);
      }
    }
  } catch {
    /* ignore */
  }
  try {
    const q = new URLSearchParams(window.location.search);
    let changed = false;
    for (const k of ATTR_FIELDS) {
      const v = q.get(k);
      if (v && !out[k]) {
        out[k] = cut(v, MAX[k]);
        changed = true;
      }
    }
    if (changed) sessionStorage.setItem(ATTR_KEY, JSON.stringify(out));
  } catch {
    /* ignore */
  }
  return out;
}
if (typeof window !== "undefined") captureAttribution();

/** UUID v4 (o servidor valida o formato). randomUUID só existe em contexto seguro; fallback via getRandomValues/Math.random. */
const newId = (): string => {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* ignore */
  }
  const b = new Uint8Array(16);
  try {
    crypto.getRandomValues(b);
  } catch {
    for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  }
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

function sendLead(f: LeadValues, id: string, source: "popup" | "form", cta: string) {
  if (!LEADS_ON) return;
  try {
    const body = {
      nome: clean(f.nome, 80),
      whatsapp: f.whats,
      whatsapp_e164: `55${f.whats.replace(/\D/g, "")}`,
      cidade: clean(f.cidade, 80),
      uf: f.uf,
      perfil: f.perfil,
      interesse: f.interesse,
      source,
      cta: cut(cta, 80),
      page_url: cut(window.location.href, 500),
      referrer: cut(document.referrer, 500),
      ...captureAttribution(),
      user_agent: cut(navigator.userAgent, 400),
      created_at: new Date().toISOString(),
      client_event_id: id,
      website: "",
    };
    let beaconSent = false;
    const beacon = () => {
      if (beaconSent) return;
      beaconSent = true;
      try {
        // sendBeacon não envia headers customizados: a chave vai no corpo (campo "key"), nunca na URL
        navigator.sendBeacon?.(
          LEADS_ENDPOINT,
          new Blob([JSON.stringify({ ...body, key: LEADS_KEY })], { type: "text/plain;charset=UTF-8" }),
        );
      } catch (e) {
        warn("beacon falhou", e);
      }
    };
    if (typeof fetch !== "function") return beacon();
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = window.setTimeout(() => ctl?.abort(), 2500);
    fetch(LEADS_ENDPOINT, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", "X-Lead-Key": LEADS_KEY },
      body: JSON.stringify(body),
      signal: ctl?.signal,
    })
      .then((r) => {
        if (r.status >= 500) {
          warn("endpoint respondeu", r.status, "- reenviando via beacon");
          beacon(); // mesmo client_event_id: o servidor é idempotente
        } else if (!r.ok) warn("endpoint respondeu", r.status);
      })
      .catch((e) => {
        warn("fetch falhou", e);
        if (!ctl?.signal.aborted) beacon();
      })
      .finally(() => window.clearTimeout(timer));
  } catch (e) {
    warn("erro ao enviar lead", e);
  }
}

let lastSubmit = { at: 0, url: "" };

/**
 * Dispara o evento Lead (eventID = client_event_id, p/ dedup com a CAPI), envia o lead ao Sistema Bioma
 * (fire-and-forget) e redireciona para o WhatsApp após ~400ms. Retorna a URL (para o link de fallback).
 * `honeypot` preenchido = bot: não envia ao sistema, mas o fluxo do usuário segue normal.
 * Clique duplo (mesmos dados em < 1,5 s) é ignorado para não duplicar o Lead no Pixel.
 */
export function submitLead(f: LeadValues, delay = 400, opts: { source?: "popup" | "form"; honeypot?: string } = {}): string {
  const url = buildUrl(f);
  const now = Date.now();
  if (now - lastSubmit.at < 1500 && lastSubmit.url === url) return url;
  lastSubmit = { at: now, url };
  clearSaved(); // enviado: a próxima abertura do pop-up começa limpa
  const id = newId();
  track("track", "Lead", id);
  if (!opts.honeypot) sendLead(f, id, opts.source ?? "popup", opts.source === "form" ? "cadastro-inline" : lastCta);
  window.setTimeout(() => {
    const ev = new CustomEvent(LEAD_NAV_EVENT, { detail: { url }, cancelable: true });
    if (window.dispatchEvent(ev)) window.location.assign(url);
  }, delay);
  return url;
}

/* ---------- persistência parcial ---------- */
const KEY = "ct_lead_v1";
export function loadSaved(): LeadValues {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_LEAD };
    const j = JSON.parse(raw) as Partial<LeadValues>;
    const out = { ...EMPTY_LEAD };
    (Object.keys(out) as (keyof LeadValues)[]).forEach((k) => {
      if (typeof j[k] === "string") out[k] = j[k] as string;
    });
    if (!PERFIS.includes(out.perfil)) out.perfil = "";
    if (!INTERESSES.includes(out.interesse)) out.interesse = "";
    if (!UFS.includes(out.uf)) out.uf = "";
    return out;
  } catch {
    return { ...EMPTY_LEAD };
  }
}
export function clearSaved() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
export function saveLead(f: LeadValues) {
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {
    /* ignore */
  }
}
