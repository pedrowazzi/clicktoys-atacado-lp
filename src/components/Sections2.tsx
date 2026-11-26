import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { m as motion, useScroll, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { COPY, INSTAGRAM_HANDLE, MARQUEE_FALLBACK } from "../data/content";
import { useInstagram } from "../lib/assets";
import type { Reel } from "../lib/assets";
import { CtaBtn, Reveal, WaDirect } from "./kit";
import "./team.css";
import "./reels.css";

/* ================= 7. PROVA SOCIAL ================= */
function ReelCard({ r }: { r: Reel }) {
  const [play, setPlay] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const [engaged, setEngaged] = useState(false); // false = escudo transparente sobre o iframe (a roda rola a página)
  const cap = r.caption ? (r.caption.length > 95 ? r.caption.slice(0, 92) + "..." : r.caption) : "Vídeo do nosso Instagram";
  return (
    <div className={`reel${play ? " is-playing" : ""}`} onMouseLeave={() => setEngaged(false)}>
      {play ? (
        <>
          <iframe
            title={cap}
            src={`https://www.instagram.com/reel/${r.shortcode}/embed`}
            loading="lazy"
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
            scrolling="no"
          />
          {!engaged && <div className="reel__shield" onClick={() => setEngaged(true)} aria-hidden="true" />}
          <button type="button" className="reel__close" onClick={() => setPlay(false)} aria-label="Fechar vídeo">
            ×
          </button>
        </>
      ) : (
        <button type="button" className="reel__poster" onClick={() => setPlay(true)} aria-label={`Assistir: ${cap}`}>
          {r.thumb && imgOk ? <img src={r.thumb} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setImgOk(false)} /> : <span className="reel__bg" />}
          <span className="reel__play" aria-hidden="true">▶</span>
          {r.views ? <span className="reel__views">{String(r.views)} views</span> : null}
          <span className="reel__cap">{cap}</span>
        </button>
      )}
    </div>
  );
}

const REEL_GAP_FALLBACK = 14;

/* Trilho horizontal nativo com dots, setas (desktop) e dica "Arraste". Lenis não captura o gesto. */
function ReelsRow({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const [idx, setIdx] = useState(0);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [moved, setMoved] = useState(false);

  const stepOf = (el: HTMLDivElement) => {
    const first = el.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(el).columnGap) || REEL_GAP_FALLBACK;
    return first ? first.offsetWidth + gap : el.clientWidth;
  };

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const overflow = max > 2;
    const atEnd = overflow && el.scrollLeft >= max - 2;
    const i = atEnd ? count - 1 : Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / stepOf(el))));
    setIdx(i);
    setEdge({ start: el.scrollLeft <= 2, end: !overflow || atEnd });
    if (el.scrollLeft > 8) setMoved(true);
  }, [count]);

  // shift+roda no desktop: rola o trilho na horizontal (Lenis trataria como vertical)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      e.stopPropagation();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(raf.current);
    };
  }, [measure]);

  const onScroll = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      measure();
    });
  };

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * stepOf(el), behavior: "smooth" });
  };

  const goTo = (i: number) => {
    const el = ref.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    el.scrollTo({ left: card.offsetLeft - pad, behavior: "smooth" });
  };

  return (
    <div className={`reels-wrap${moved ? " is-moved" : ""}`}>
      <div className="reels-stage">
        <button type="button" className="reels-nav reels-nav--prev" onClick={() => go(-1)} disabled={edge.start} aria-label="Vídeo anterior">
          ‹
        </button>
        <div
          ref={ref}
          className="reels"
          onScroll={onScroll}
          data-lenis-prevent-touch
          role="region"
          aria-label="Vídeos do Instagram"
          tabIndex={0}
        >
          {children}
        </div>
        <button type="button" className="reels-nav reels-nav--next" onClick={() => go(1)} disabled={edge.end} aria-label="Próximo vídeo">
          ›
        </button>
      </div>
      <div className="reels-meta">
        {count > 1 && (
          <div className="reels-dots">
            {Array.from({ length: count }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`reels-dot${i === idx ? " is-active" : ""}`}
                onClick={() => goTo(i)}
                aria-label={`Ir para o vídeo ${i + 1}`}
                aria-current={i === idx ? "true" : undefined}
              />
            ))}
          </div>
        )}
        <p className="reels-hint" aria-hidden="true">Arraste para ver mais →</p>
      </div>
    </div>
  );
}

function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {row.concat(row).map((t, i) => (
          <span key={i}>{t}<i>✦</i></span>
        ))}
      </div>
    </div>
  );
}

export function Social() {
  const { ig, profile } = useInstagram();
  const reels = ig?.reels.slice(0, 8) ?? [];
  const items = [...MARQUEE_FALLBACK];
  if (ig) {
    const max = Math.max(...ig.reels.map((r) => r.viewsN));
    const maxR = ig.reels.find((r) => r.viewsN === max);
    const tot = Math.floor(ig.totalViews / 10000) * 10;
    items.unshift(
      ...(tot >= 100 ? [`+${tot} mil visualizações nos nossos vídeos`] : []),
      ...(maxR && max >= 10000 ? [`Um único vídeo com ${String(maxR.views)} visualizações`] : []),
      "Produtos em estoque, prontos para enviar",
      "Produção própria, feita em 3D no Paraná",
      "Lotes limitados",
    );
  }
  return (
    <section className="section social" id="videos">
      <Marquee items={items} />
      <div className="wrap">
        <Reveal>
          <h2 className="h2">{ig ? "Produtos que já viralizaram" : COPY.social.title}</h2>
          <p className="sub">
            {ig ? "Seu cliente já viu esses brinquedos no feed. Vídeos reais do nosso Instagram: toque para assistir." : COPY.social.sub}
          </p>
        </Reveal>
      </div>
      <ReelsRow count={reels.length > 0 ? reels.length : 3}>
        {reels.length > 0
          ? reels.map((r) => <ReelCard key={r.shortcode} r={r} />)
          : [0, 1, 2].map((i) => (
              <a key={i} className="reel reel--ph" href={profile} target="_blank" rel="noopener noreferrer">
                <span className="reel__bg" />
                <span className="reel__play" aria-hidden="true">▶</span>
                <strong>{COPY.social.placeholderTitle}</strong>
                <small>{COPY.social.placeholderSub}</small>
              </a>
            ))}
      </ReelsRow>
      <div className="wrap center">
        <a className="link" href={profile} target="_blank" rel="noopener noreferrer">
          {COPY.social.cta} {INSTAGRAM_HANDLE} →
        </a>
        <div style={{ height: 18 }} />
        <CtaBtn>{COPY.hero.cta}</CtaBtn>
      </div>
    </section>
  );
}

/* ================= 8. QUEM ESTÁ POR TRÁS ================= */
const FOUNDER_CHAIN = [
  "/assets/opt/founder-v2.webp",
  "/assets/gen/founder-v2.webp",
  "/assets/gen/founder.webp",
  "/assets/ig/man-frame-2.png",
  "/assets/ig/man-frame-1.png",
];
const FOUNDER_ALT = "Um dos responsáveis pela ClickToys na fábrica em União da Vitória (PR)";
const FOUNDER_CAPTION = "Um dos responsáveis pela ClickToys";
const FOUNDER_CARDS = [
  { t: "Fábrica própria em 3D", d: "Mais de 50 impressoras 3D em União da Vitória (PR) produzindo nossos brinquedos." },
  { t: "Time de marketing e criadores parceiros", d: "Nosso time de marketing e criadores parceiros cuidam do conteúdo dos produtos." },
  {
    t: "Criativos prontos para sua loja",
    d: "Disponibilizamos criativos dos nossos produtos (fotos e vídeos) para você divulgar na sua loja e nas suas redes.",
  },
  { t: "Atendimento direto no WhatsApp", d: "Fale com quem responde, produz e assina cada pedido." },
];

export function Founder() {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [b1, setB1] = useState(true);
  const [b2, setB2] = useState(true);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [50, -50]);
  const r = useTransform(scrollYProgress, [0, 0.5, 1], [-3, 0, 3]);
  const y2 = useTransform(scrollYProgress, [0, 1], [90, -40]);
  return (
    <section className="section founder" id="quem-somos">
      <div className="wrap founder__grid" ref={ref}>
        <div className="founder__media">
          <motion.div className="founder__photo" style={{ y, rotate: r }}>
            {i < FOUNDER_CHAIN.length ? (
              <img
                src={FOUNDER_CHAIN[i]}
                srcSet={i === 0 ? "/assets/opt/founder-v2-560.webp 560w, /assets/opt/founder-v2.webp 900w" : undefined}
                sizes={i === 0 ? "(max-width: 899px) 70vw, 420px" : undefined}
                alt={FOUNDER_ALT}
                loading="lazy"
                decoding="async"
                onError={() => setI(i + 1)}
              />
            ) : (
              <span className="founder__blob">CT</span>
            )}
            <span className="founder__tag">{FOUNDER_CAPTION}</span>
          </motion.div>
          <motion.div className="founder__b" style={{ y: y2 }}>
            {b1 && (
              <span className="founder__shot">
                <img src="/assets/ig/frame-producao-impressoras.webp" alt="Impressoras 3D da ClickToys" loading="lazy" decoding="async" onError={() => setB1(false)} />
              </span>
            )}
            {b2 && <img src="/assets/ig/frame-atacado-caixa.webp" alt="Caixa de atacado ClickToys" loading="lazy" decoding="async" onError={() => setB2(false)} />}
          </motion.div>
        </div>
        <div className="founder__copy">
          <Reveal>
            <span className="eyebrow eyebrow--dark">Quem está por trás</span>
            <h2 className="h2">Marca de verdade, com dono presente e time próprio</h2>
            <p>
              Aqui tem gente de verdade por trás: quem responde, produz e assina cada pedido. Somos uma marca com fábrica própria,
              time interno e criadores parceiros, para o seu atacado ter procedência e suporte direto.
            </p>
            <p className="founder__slogan">{COPY.slogan}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="team-cards">
              {FOUNDER_CARDS.map((c) => (
                <li key={c.t} className="team-card">
                  <strong>{c.t}</strong>
                  <span>{c.d}</span>
                </li>
              ))}
            </ul>
            <WaDirect text="Olá! Quero conhecer o atacado da Clicktoys." wa ghost={false}>
              Falar com o time no WhatsApp
            </WaDirect>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ================= 9. COMO FUNCIONA ================= */
function StepDot({ n, p, at }: { n: number; p: MotionValue<number>; at: number }) {
  const s = useTransform(p, [at - 0.08, at], [0.6, 1]);
  const o = useTransform(p, [at - 0.08, at], [0.35, 1]);
  return (
    <motion.span className="step__n" style={{ scale: s, opacity: o }}>
      {n}
    </motion.span>
  );
}

export function Steps() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const L = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const ats = [0.12, 0.5, 0.9];
  return (
    <section className="section steps" id="como-funciona" ref={ref}>
      <div className="wrap">
        <Reveal>
          <h2 className="h2 center">{COPY.steps.title}</h2>
        </Reveal>
        <div className="steps__grid">
          <svg className="steps__line steps__line--h" viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 8 1 L 92 1" className="bg" />
            <motion.path d="M 8 1 L 92 1" className="fg" style={{ pathLength: L }} />
          </svg>
          <svg className="steps__line steps__line--v" viewBox="0 0 2 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 1 6 L 1 94" className="bg" />
            <motion.path d="M 1 6 L 1 94" className="fg" style={{ pathLength: L }} />
          </svg>
          {COPY.steps.items.map((s, i) => (
            <Reveal key={s.t} delay={i * 0.1} className="step">
              <StepDot n={i + 1} p={scrollYProgress} at={ats[i]} />
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </Reveal>
          ))}
        </div>
        <div className="center">
          <CtaBtn>{COPY.steps.cta}</CtaBtn>
        </div>
      </div>
    </section>
  );
}
