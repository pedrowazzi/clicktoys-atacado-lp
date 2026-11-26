import { fileURLToPath, pathToFileURL } from "node:url";
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Casca estática do hero dentro de #root (gerada a partir de src/data/content.ts, então o texto nunca fica
 * defasado). O navegador pinta headline + CTA assim que o CSS chega, sem esperar o JS do React; o React
 * substitui a casca ao montar (createRoot limpa o container). Se algo falhar, #root fica vazio como antes.
 */
function heroShell(): Plugin {
  return {
    name: "clicktoys-hero-shell",
    async transformIndexHtml(html) {
      let shell = "";
      try {
        const file = fileURLToPath(new URL("./src/data/content.ts", import.meta.url));
        const mod = (await import(/* @vite-ignore */ `${pathToFileURL(file).href}?t=${Date.now()}`)) as {
          COPY: { hero: { eyebrow: string; title: string; titleAccent: string; sub: string; cta: string; micro: string; chips: string[] } };
        };
        const h = mod.COPY.hero;
        shell =
          `<section id="topo" class="scene hero" data-shell><div class="scene__stick">` +
          `<div class="hero__bg hero__bg--clean" aria-hidden="true" style="transform:scale(1.05)"><picture style="display:block;height:100%">` +
          `<source media="(max-width: 720px)" srcset="/assets/opt/hero-bg2-mobile.webp" type="image/webp">` +
          `<img src="/assets/opt/hero-bg2.webp" alt="" fetchpriority="high"></picture></div>` +
          `<div class="hero__glow hero__glow--clean" aria-hidden="true"></div>` +
          `<div class="hero__text"><span class="eyebrow">${esc(h.eyebrow)}</span>` +
          `<h1>${esc(h.title)} <span class="hl">${esc(h.titleAccent)}</span></h1>` +
          `<p class="lead">${esc(h.sub)}</p>` +
          `<a class="btn btn--wa btn--big" href="#cadastro"><span class="btn__shine"></span><span class="btn__label">${esc(h.cta)}</span></a>` +
          `<small class="micro">${esc(h.micro)}</small>` +
          `<ul class="chips">${h.chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` +
          `</div></div></section>`;
      } catch (e) {
        console.warn("[hero-shell] desativada:", (e as Error).message);
      }
      return html.replace("<!--hero-shell-->", shell);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // o plugin da Cloudflare só serve para o deploy reserva no Workers; na Vercel ele publicaria um wrangler.json desnecessário
  plugins: [react(), ...(process.env.VERCEL ? [] : [cloudflare()]), heroShell()],
})
