import "./gallery.css";
import { useEffect, useRef, useState } from "react";
import { animate, m as motion, useMotionValue, useReducedMotion } from "motion/react";
import { AVG_COST, AVG_MARGIN, AVG_REV, COPY, PRODUCTS, brl } from "../data/content";
import type { Product } from "../data/content";
import { findProductPhoto, lead } from "../lib/assets";
import { CtaBtn, Reveal, useTextRef } from "./kit";
import { Toy } from "./Toy";

/* ================= 4. CALCULADORA ================= */
export function Calculator() {
  const [inv, setInv] = useState(2000);
  const pieces = Math.floor(inv / AVG_COST);
  const revenue = pieces * AVG_REV;
  const profit = revenue - inv;

  const mvP = useMotionValue(pieces);
  const mvR = useMotionValue(revenue);
  const mvL = useMotionValue(profit);
  useEffect(() => {
    const o = { duration: 0.5, ease: "easeOut" as const };
    const c = [animate(mvP, pieces, o), animate(mvR, revenue, o), animate(mvL, profit, o)];
    lead.investimento = inv;
    return () => c.forEach((x) => x.stop());
  }, [inv, pieces, revenue, profit, mvP, mvR, mvL]);
  const rP = useTextRef<HTMLElement>(mvP, (v) => String(Math.round(v)));
  const rR = useTextRef<HTMLElement>(mvR, (v) => brl(v));
  const rL = useTextRef<HTMLElement>(mvL, (v) => brl(v));
  const pct = ((inv - 1000) / 9000) * 100;

  return (
    <section className="section calc" id="calculadora">
      <div className="wrap">
        <Reveal>
          <h2 className="h2">{COPY.calc.title}</h2>
          <p className="sub">{COPY.calc.sub}</p>
        </Reveal>
        <Reveal delay={0.1} className="calc__card">
          <label htmlFor="inv" className="calc__label">
            {COPY.calc.label}: <b>{brl(inv)}</b>
          </label>
          <input
            id="inv"
            type="range"
            min={1000}
            max={10000}
            step={500}
            value={inv}
            onChange={(e) => setInv(Number(e.target.value))}
            style={{ ["--pct" as string]: `${pct}%` }}
            aria-valuetext={brl(inv)}
          />
          <div className="calc__ticks">
            <span>R$ 1.000</span>
            <span>R$ 10.000</span>
          </div>
          <div className="calc__out">
            <div>
              <small>{COPY.calc.pieces}</small>
              <b ref={rP}>{pieces}</b>
            </div>
            <div>
              <small>{COPY.calc.revenue}</small>
              <b ref={rR}>{brl(revenue)}</b>
            </div>
            <div className="hot">
              <small>{COPY.calc.profit}</small>
              <b ref={rL}>{brl(profit)}</b>
            </div>
          </div>
          <p className="fine">
            {COPY.calc.disclaimer} Margem média considerada: {Math.round(AVG_MARGIN * 100)}%.
          </p>
          <CtaBtn>{COPY.calc.cta}</CtaBtn>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= 5. GALERIA (carrossel nativo com scroll-snap) ================= */
/** foto local /assets/products/x.ext -> srcset com a cópia 640w (products/s/x.webp) + original (1254w). Fontes externas: sem srcset. */
function smallPhoto(url: string): string | undefined {
  const m = /^\/assets\/products\/([^/]+)\.(?:webp|png|jpe?g)$/i.exec(url);
  return m ? `/assets/products/s/${m[1]}.webp 640w, ${url} 1254w` : undefined;
}

function Card({ p }: { p: Product }) {
  // na galeria a foto real do produto tem prioridade; sem foto, usa o render 3D marcado como ilustrativo
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    void findProductPhoto(p.id).then((u) => on && setPhoto(u));
    return () => {
      on = false;
    };
  }, [p.id]);
  return (
    <li className="gcard-wrap">
      <article className={`gcard ${p.kit ? "gcard--kit" : ""}`}>
        {p.kit && <span className="gcard__badge">Mais vendido</span>}
        <div className="gcard__media">
          {photo ? (
            <img
              className="gcard__img"
              src={photo}
              srcSet={smallPhoto(photo)}
              sizes="(max-width: 720px) 210px, 300px"
              alt={`Foto do produto: ${p.name}`}
              loading="lazy"
              decoding="async"
              onError={() => setPhoto(null)}
            />
          ) : (
            <>
              <Toy id={p.id} className="gcard__img" alt={`Ilustração: ${p.name}`} file={p.kit ? "box-burst.webp" : undefined} fallback="blob" />
              <span className="gcard__ill">Imagem ilustrativa</span>
            </>
          )}
        </div>
        <h3 className="gcard__name">{p.name}</h3>
        <dl className="gcard__tbl">
          <div>
            <dt>{COPY.gallery.atacado}</dt>
            <dd>{brl(p.atacado)}</dd>
          </div>
          <div>
            <dt>Revenda sugerida</dt>
            <dd>{brl(p.revenda)}</dd>
          </div>
          <div className="m">
            <dt>{COPY.gallery.margem}</dt>
            <dd>{p.margem}%</dd>
          </div>
        </dl>
        <a className="gcard__cta" href="#cadastro">
          {COPY.gallery.cta} →
        </a>
      </article>
    </li>
  );
}

export function Gallery() {
  const reduced = useReducedMotion();
  const scroller = useRef<HTMLUListElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    const sync = () => {
      raf = 0;
      const max = el.scrollWidth - el.clientWidth;
      const ratio = el.scrollWidth ? Math.min(1, el.clientWidth / el.scrollWidth) : 1;
      const pos = max > 0 ? el.scrollLeft / max : 0;
      if (thumb.current) {
        thumb.current.style.width = `${ratio * 100}%`;
        thumb.current.style.left = `${pos * (1 - ratio) * 100}%`;
      }
      const start = el.scrollLeft <= 2;
      const end = el.scrollLeft >= max - 2;
      setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
    };
    const req = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    sync();
    el.addEventListener("scroll", req, { passive: true });
    // shift+roda: rola o carrossel na horizontal (Lenis trataria como vertical)
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      e.stopPropagation();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    const ro = new ResizeObserver(req);
    ro.observe(el);
    window.addEventListener("resize", req);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener("scroll", req);
      el.removeEventListener("wheel", onWheel);
      ro.disconnect();
      window.removeEventListener("resize", req);
    };
  }, []);

  const go = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const first = el.querySelector<HTMLElement>(".gcard-wrap");
    const gap = parseFloat(getComputedStyle(el).columnGap) || 14;
    const step = (first?.offsetWidth ?? 240) + gap;
    const n = Math.max(1, Math.floor(el.clientWidth / step) - 1);
    el.scrollBy({ left: dir * step * n, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <section className="gallery" id="produtos">
      <div className="wrap gallery__head">
        <div className="gallery__titles">
          <h2 className="h2">{COPY.gallery.title}</h2>
          <p className="sub">Arraste para o lado e escolha o que combina com a sua vitrine.</p>
        </div>
        <div className="gallery__arrows">
          <button type="button" className="gallery__arrow" aria-label="Produtos anteriores" onClick={() => go(-1)} disabled={edge.start}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="gallery__arrow" aria-label="Próximos produtos" onClick={() => go(1)} disabled={edge.end}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
      <ul ref={scroller} className="gallery__scroller" data-lenis-prevent-touch tabIndex={0} aria-label="Carrossel de produtos">
        {PRODUCTS.map((p) => (
          <Card key={p.id} p={p} />
        ))}
      </ul>
      <div className="wrap">
        <div className="gallery__bar" aria-hidden="true">
          <i ref={thumb as React.RefObject<HTMLElement>} />
        </div>
        <div className="gallery__cta">
          <CtaBtn>{COPY.hero.cta}</CtaBtn>
          <p>Receba a tabela completa e o catálogo com fotos no WhatsApp</p>
        </div>
      </div>
    </section>
  );
}

/* ================= 6. NA SUA LOJA ================= */
const STORE_SRCS = ["/assets/opt/store-real.webp", "/assets/gen/store-real.png", "/assets/gen/store-shelf.webp"];

export function Store() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  return (
    <section className="section store" id="loja">
      <div className="wrap store__grid">
        <motion.div
          className="store__img"
          initial={reduced ? false : { opacity: 0, y: 28, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: "0px 0px -12% 0px" }}
          transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <img
            className="store__photo"
            src={STORE_SRCS[i]}
            srcSet={i === 0 ? "/assets/opt/store-real-800.webp 800w, /assets/opt/store-real.webp 1400w" : undefined}
            sizes={i === 0 ? "(max-width: 899px) 100vw, 600px" : undefined}
            alt="Prateleira de loja com fidgets ClickToys expostos"
            loading="lazy"
            decoding="async"
            onError={() => setI((n) => Math.min(n + 1, STORE_SRCS.length - 1))}
          />
        </motion.div>
        <div className="store__copy">
          <Reveal>
            <h2 className="h2">{COPY.store.title}</h2>
            <p className="sub">{COPY.store.sub}</p>
          </Reveal>
          <div className="benefits">
            {COPY.store.benefits.map((b, i) => (
              <Reveal as="div" key={b.t} delay={i * 0.08} className="benefit">
                <span className="benefit__ic" aria-hidden="true">{b.icon}</span>
                <div>
                  <h3>{b.t}</h3>
                  <p>{b.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.2}>
            <CtaBtn>{COPY.store.cta}</CtaBtn>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

