import { useEffect, useState } from "react";
import { INSTAGRAM_URL, PRODUCTS, WHATSAPP_NUMBER } from "../data/content";

/* ---------- helpers ---------- */
async function safeJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) return null;
    const txt = await r.text();
    if (txt.trim().startsWith("<")) return null; // SPA fallback html
    return JSON.parse(txt.replace(/^﻿/, "")) as T; // products.json vem com BOM
  } catch {
    return null;
  }
}

export const genUrl = (file: string) => `/assets/gen/${file}`;
export const toyUrl = (id: string) => genUrl(`toy-${id}.png`);
/** cópias WebP 640px dos PNGs de gen/ (geradas com sharp; originais preservados) */
export const optUrl = (file: string) => `/assets/opt/${file}`;

/* ---------- brand.json ---------- */
export type Brand = {
  colors?: { primary?: string; secondary?: string; accent?: string; dark?: string; light?: string };
  whatsapp?: { number?: string; messageTemplate?: string };
};

let whatsapp = WHATSAPP_NUMBER;
const listeners = new Set<() => void>();
let brandPromise: Promise<Brand | null> | null = null;

export function normalizePhone(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
}

export function loadBrand(): Promise<Brand | null> {
  if (!brandPromise) {
    brandPromise = safeJson<Brand>("/assets/brand/brand.json").then((b) => {
      if (b) {
        const c = b.colors;
        const root = document.documentElement.style;
        if (c?.primary) root.setProperty("--blue", c.primary);
        if (c?.secondary) root.setProperty("--blue-dark", c.secondary);
        if (c?.accent) root.setProperty("--wa", c.accent);
        if (c?.light) root.setProperty("--soft", c.light);
        if (b.whatsapp?.number) whatsapp = normalizePhone(b.whatsapp.number);
      }
      if (!whatsapp) {
        console.warn(
          "[ClickToys] WHATSAPP_NUMBER vazio. Defina em src/data/content.ts ou em /assets/brand/brand.json (whatsapp.number).",
        );
      }
      listeners.forEach((l) => l());
      return b;
    });
  }
  return brandPromise;
}

export function getWhatsapp() {
  return whatsapp;
}

/** Link do WhatsApp com texto. Sem número, abre o seletor de contato do WhatsApp. */
export function waLink(text: string) {
  const n = getWhatsapp();
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function useWhatsapp() {
  const [n, setN] = useState(whatsapp);
  useEffect(() => {
    const l = () => setN(whatsapp);
    listeners.add(l);
    void loadBrand();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return n;
}

/* ---------- products.json (fotos reais) ---------- */
type ProductsJson = { handle: string; title: string; image?: string; price?: string }[];
let productsPromise: Promise<ProductsJson> | null = null;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function loadProducts(): Promise<ProductsJson> {
  if (!productsPromise) {
    productsPromise = safeJson<ProductsJson>("/assets/products/products.json").then((j) => (Array.isArray(j) ? j : []));
  }
  return productsPromise;
}

/** Foto real do produto (ou null). */
export async function findProductPhoto(toyId: string): Promise<string | null> {
  const prod = PRODUCTS.find((p) => p.id === toyId);
  const list = await loadProducts();
  if (!prod) return null;
  const kws = prod.keywords.map(norm);
  const hit = list.find((p) => {
    const t = norm(`${p.title} ${p.handle}`);
    return kws.some((k) => t.includes(k));
  });
  if (!hit) return null;
  if (hit.image) return hit.image.startsWith("http") || hit.image.startsWith("/") ? hit.image : `/assets/products/${hit.image}`;
  return `/assets/products/${hit.handle}.jpg`;
}

/* ---------- instagram.json ---------- */
export type Reel = { url: string; shortcode: string; caption?: string; views?: string | number; viewsN: number; topic?: string; thumb?: string };
type RawIg = { profile?: { url?: string; handle?: string }; reels?: Omit<Reel, "viewsN">[] };

/** "125 mil" -> 125000 ; "3.027" -> 3027 ; "72,6 mil" -> 72600 */
export function parseViews(v: unknown): number {
  const s = String(v ?? "");
  if (/mil/i.test(s)) return Math.round(parseFloat(s.replace(/[^\d,]/g, "").replace(",", ".")) * 1000) || 0;
  return parseInt(s.replace(/\D/g, ""), 10) || 0;
}

const FEATURED = ["De7lpL7JhU9", "De7io83JML6", "De7hhyBp3J_", "De7SD8wJZxz", "DevKadcpGA4"];

export type IgData = { reels: Reel[]; profile: string; totalViews: number };
let igPromise: Promise<IgData | null> | null = null;
export function loadInstagram(): Promise<IgData | null> {
  if (!igPromise) {
    igPromise = safeJson<RawIg>("/assets/ig/instagram.json").then((j) => {
      if (!j || !Array.isArray(j.reels) || !j.reels.length) return null;
      const all: Reel[] = j.reels.map((r) => ({ ...r, viewsN: parseViews(r.views) }));
      const feat = FEATURED.map((c) => all.find((r) => r.shortcode === c)).filter((r): r is Reel => !!r);
      const rest = all.filter((r) => !FEATURED.includes(r.shortcode)).sort((x, y) => y.viewsN - x.viewsN);
      return {
        reels: [...feat, ...rest],
        profile: j.profile?.url || INSTAGRAM_URL,
        totalViews: all.reduce((t, r) => t + r.viewsN, 0),
      };
    });
  }
  return igPromise;
}

export function useInstagram() {
  const [ig, setIg] = useState<IgData | null>(null);
  useEffect(() => {
    let on = true;
    void loadInstagram().then((d) => on && setIg(d));
    return () => {
      on = false;
    };
  }, []);
  return { ig, profile: ig?.profile ?? INSTAGRAM_URL };
}

/* ---------- lead (investimento escolhido na calculadora) ---------- */
export const lead: { investimento?: number } = {};

/* ---------- video.json (vídeo do time no hero) ---------- */
export type VideoMeta = { src: string; poster?: string; width?: number; height?: number; duration?: number; hasAudio?: boolean };
let videoPromise: Promise<VideoMeta | null> | null = null;
export function loadVideo(): Promise<VideoMeta | null> {
  if (!videoPromise) {
    videoPromise = safeJson<VideoMeta>("/assets/video/video.json").then((j) => (j && typeof j.src === "string" && j.src ? j : null));
  }
  return videoPromise;
}
export function useVideoMeta() {
  const [m, setM] = useState<VideoMeta | null>(null);
  useEffect(() => {
    let on = true;
    void loadVideo().then((d) => on && setM(d));
    return () => {
      on = false;
    };
  }, []);
  return m;
}
