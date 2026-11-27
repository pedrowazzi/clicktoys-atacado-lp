import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  animate,
  m as motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { COPY, brl, num } from "../data/content";
import { genUrl, optUrl } from "../lib/assets";
import { CtaBtn, Scene, useP, useTextRef } from "./kit";
import { Toy } from "./Toy";
import { useStaticScenes } from "./useNarrow";
import "./kit2.css";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
};

/** Imagem gerada com cadeia opt/<base>.webp -> gen/<base>.png -> fallback (CSS). */
function GenImg({ base, className, fallback }: { base: string; className?: string; fallback: ReactNode }) {
  const list = useMemo(() => [optUrl(`${base}.webp`), genUrl(`${base}.png`)], [base]);
  const [i, setI] = useState(0);
  if (i >= list.length) return <>{fallback}</>;
  return <img src={list[i]} alt="" draggable={false} decoding="async" className={className} onError={() => setI((n) => n + 1)} />;
}

function useNarrow() {
  const [n, setN] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 720px)");
    const f = () => setN(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return n;
}

/* ================= 2. PREÇO ================= */
// brinquedos ao redor do bloco: [id, left%, top%, tamanho(us), profundidade(px de parallax), tilt(°)]
type PToy = [string, number, number | string, number, number, number];
const PRICE_TOYS: PToy[] = [
  ["gear-sphere", 9, 20, 16, 70, -8],
  ["star10", 91, 16, 13, -50, 8],
  ["octopus", 6, 72, 15, -80, 6],
  ["trex", 94, 76, 15, 60, -6],
  ["spinner-ball", 25, 94, 10, 35, 5],
  ["magic-wand", 76, 95, 10, -30, -5],
  ["infinity-cube", 23, 6, 9, -25, 4],
  ["dragon-egg", 79, 5, 9, 40, -4],
  ["crazy-cube", 97, 47, 9, -45, 7],
];
// celular: faixas livres de 150px acima e abaixo do bloco (padding no kit2.css); os grandes entram cortados pela borda da tela
const PRICE_TOYS_MOB: PToy[] = [
  ["gear-sphere", 6, "84px", 18, 12, -8],
  ["star10", 95, "68px", 17, -12, 8],
  ["infinity-cube", 38, "46px", 10, -8, 4],
  ["dragon-egg", 64, "104px", 10, 8, -4],
  ["octopus", 7, "calc(100% - 82px)", 18, -12, 6],
  ["trex", 94, "calc(100% - 68px)", 17, 12, -6],
  ["spinner-ball", 38, "calc(100% - 104px)", 10, -8, 5],
  ["magic-wand", 64, "calc(100% - 48px)", 10, 8, -5],
];

function ParallaxToy({ spec, sp }: { spec: PToy; sp: MotionValue<number> }) {
  const [id, x, y, size, depth, tilt] = spec;
  const dy = useTransform(sp, [0, 1], [depth, -depth]);
  return (
    <motion.div
      className="ptoy"
      aria-hidden="true"
      style={{ left: `${x}%`, top: typeof y === "number" ? `${y}%` : y, y: dy, width: `calc(var(--us) * ${size})`, opacity: size < 11 ? 0.8 : 1 }}
    >
      <div className="float" style={{ rotate: `${tilt}deg`, animationDelay: `${(size * 137 + depth) % 3}s` }}>
        <Toy id={id} />
      </div>
    </motion.div>
  );
}

export function PriceScene() {
  const reduced = !!useReducedMotion();
  const narrow = useNarrow();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -30% 0px" });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // progresso do preço: TEMPO (não scroll). 0 = "compra 22,90", 1 = "vende 39,90"
  const prog = useMotionValue(reduced ? 1 : 0);
  const [done, setDone] = useState(reduced);

  useEffect(() => {
    if (!inView || reduced) return;
    const c = animate(prog, 1, { duration: 2.2, delay: 0.9, ease: "easeOut", onComplete: () => setDone(true) });
    return () => c.stop();
  }, [inView, reduced, prog]);

  const money = useTransform(prog, [0, 1], [22.9, 39.9]);
  const priceRef = useTextRef<HTMLSpanElement>(money, (v) => num(v));
  const profit = useTransform(money, (v) => v - 22.9);
  const profitRef = useTextRef<HTMLSpanElement>(profit, (v) => brl(v));
  // "Você compra por" fica até a barra quase encher; "Você vende por" entra no final
  const labelBuy = useTransform(prog, [0.88, 0.98], [1, 0]);
  const labelSell = useTransform(prog, [0.88, 0.98], [0, 1]);

  return (
    <section id="preco" ref={ref} className="pricesec">
      <div className="grid-bg" aria-hidden="true" />
      {(narrow ? PRICE_TOYS_MOB : PRICE_TOYS).map((t) => (
        <ParallaxToy key={t[0]} spec={t} sp={scrollYProgress} />
      ))}
      <div className="price__inner">
        <div className="price__head">
          <h2>{COPY.price.title}</h2>
          <p>{COPY.price.sub}</p>
        </div>
        <motion.div
          className="tag"
          initial={reduced ? false : { opacity: 0, y: 28, scale: 0.94 }}
          animate={inView || reduced ? { opacity: 1, y: 0, scale: 1 } : undefined}
          transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <div className="tag__hole" />
          <div className="tag__label">
            <motion.span style={{ opacity: labelBuy }}>{COPY.price.buy}</motion.span>
            <motion.span style={{ opacity: labelSell }}>{COPY.price.sell}</motion.span>
          </div>
          <div className="tag__price">
            <small>R$</small>
            <span ref={priceRef}>22,90</span>
          </div>
          <div className="tag__meter">
            <motion.i style={{ scaleX: prog }} />
          </div>
          <motion.div
            className="tag__profit"
            initial={false}
            animate={done ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.4 }}
          >
            {COPY.price.profit}: <b ref={profitRef}>R$ 0,00</b>
          </motion.div>
        </motion.div>
        <motion.div
          className="price__cta"
          initial={false}
          animate={done ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
          style={{ pointerEvents: done ? "auto" : "none" }}
        >
          <CtaBtn>{COPY.price.cta}</CtaBtn>
        </motion.div>
      </div>
    </section>
  );
}

/* ================= 3. KIT TOP 4 ================= */
const KIT = ["gear-sphere", "star10", "star-sensory", "dragon-egg"];
const BOOM_AT = 0.55; // progresso em que a caixa explode (a partir daí é tempo, não scroll)
const BOOM_MS = 1.4;

// posição final dos brinquedos (ux, svh) em arco acima da caixa
const ARC_DESK = [
  { x: -24, y: -11, r: -10 },
  { x: -8, y: -19, r: 6 },
  { x: 8, y: -19, r: -6 },
  { x: 24, y: -11, r: 10 },
];
const ARC_MOB = [
  { x: -33, y: -10, r: -10 },
  { x: -11, y: -18, r: 6 },
  { x: 11, y: -18, r: -6 },
  { x: 33, y: -10, r: 10 },
];

export function KitScene() {
  return (
    <Scene id="kit" height="280vh" staticAt={0.95} className="scene--blue kit">
      <KitInner />
    </Scene>
  );
}

/** Fase 1: os 4 brinquedos orbitam a caixa (0..0.46) e convergem para dentro dela (0.46..0.54). */
function pose(i: number, p: number) {
  const orbit = ease(p / 0.46);
  const ang = ((i * 90 + orbit * 540 - 90) * Math.PI) / 180;
  const fall = ease((p - 0.46) / 0.08);
  const R = lerp(34, 0, fall);
  const px = Math.cos(ang) * R;
  const py = lerp(Math.sin(ang) * 10, 0, fall);
  const depth = (Math.sin(ang) + 1) / 2; // 0..1 (frente)
  const sc = lerp(0.85 + depth * 0.4, 0.3, fall);
  const op = p < 0.06 ? p / 0.06 : fall > 0.8 ? 1 - (fall - 0.8) / 0.2 : 1;
  return { px, py, sc, op, depth, rot: orbit * 360 * (i % 2 ? -1 : 1) };
}

function OrbitToy({ i, id }: { i: number; id: string }) {
  const p = useP();
  const x = useTransform(p, (v) => `calc(var(--ux) * ${pose(i, v).px})`);
  const y = useTransform(p, (v) => `${pose(i, v).py}svh`);
  const scale = useTransform(p, (v) => pose(i, v).sc);
  const opacity = useTransform(p, (v) => pose(i, v).op);
  const rotate = useTransform(p, (v) => pose(i, v).rot);
  const zIndex = useTransform(p, (v) => (pose(i, v).depth > 0.5 ? 4 : 1));
  return (
    <motion.div className="fly kittoy" style={{ x, y, scale, opacity, rotate, zIndex }}>
      <Toy id={id} />
    </motion.div>
  );
}

/** Fase 3: depois da explosão o brinquedo SAI da caixa e assenta no arco (tempo: boomT 0..1). */
// hump: salto vertical (svh) da trajetória; no celular é 0 para o brinquedo não subir até o logo do header
function ShootToy({ i, id, bt, arc, reduced, hump = 9 }: { i: number; id: string; bt: MotionValue<number>; arc: { x: number; y: number; r: number }[]; reduced: boolean; hump?: number }) {
  const u = (v: number) => (reduced ? 1 : clamp((v - 0.05 - i * 0.045) / 0.5));
  const a = arc[i];
  const x = useTransform(bt, (v) => `calc(var(--ux) * var(--karc, 1) * ${a.x * easeOutBack(u(v))})`);
  const y = useTransform(bt, (v) => `${a.y * easeOutBack(u(v)) - Math.sin(Math.PI * u(v)) * hump}svh`);
  const scale = useTransform(bt, (v) => lerp(0.3, 0.85, easeOutBack(u(v))));
  const rotate = useTransform(bt, (v) => lerp(i % 2 ? 220 : -220, a.r, ease(u(v))));
  const opacity = useTransform(bt, (v) => (u(v) > 0 ? 1 : 0));
  return (
    <motion.div className="fly kittoy" style={{ x, y, scale, rotate, opacity, zIndex: 6 }}>
      <div className="float" style={{ animationDelay: `${i * 0.6}s` }}>
        <Toy id={id} />
      </div>
    </motion.div>
  );
}

// 14 faíscas: ângulo/distância/escala pseudo-aleatórios fixos (determinístico entre renders)
const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const r2 = Math.abs(Math.sin(i * 78.233 + 1) * 24634.6345) % 1;
  const r3 = Math.abs(Math.sin(i * 39.346 + 2) * 53758.1) % 1;
  return { ang: (i / 14) * Math.PI * 2 + r1 * 0.4, dist: 14 + r2 * 24, size: 4 + r3 * 6, delay: r1 * 0.12, seed: r2 * 6 };
});

function Spark({ s, bt }: { s: (typeof SPARKS)[number]; bt: MotionValue<number> }) {
  const u = (v: number) => clamp((v - s.delay) / 0.65);
  const x = useTransform(bt, (v) => `calc(var(--ux) * ${Math.cos(s.ang) * s.dist * ease(u(v))})`);
  const y = useTransform(bt, (v) => `${Math.sin(s.ang) * s.dist * 0.75 * ease(u(v)) - 4}svh`);
  const opacity = useTransform(bt, (v) => {
    const k = u(v);
    return k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k) * (0.65 + 0.35 * Math.sin(k * 22 + s.seed));
  });
  const scale = useTransform(bt, (v) => 0.4 + 0.9 * Math.sin(Math.PI * u(v)));
  const rotate = useTransform(bt, (v) => s.seed * 40 + u(v) * 140);
  return (
    <motion.div className="kitspark" style={{ x, y, opacity, scale, rotate, width: `calc(var(--us) * ${s.size})` }} aria-hidden="true">
      <GenImg base="star-glow" fallback={<i className="kitspark__css" />} />
    </motion.div>
  );
}

function CssBox({ open }: { open?: boolean }) {
  return (
    <div className={`cssbox ${open ? "cssbox--open" : ""}`}>
      {open ? <u /> : <i />}
      <b>Kit Top 4</b>
    </div>
  );
}

/** layout empilhado (celular/tablet): título em cima, palco embaixo dele, cartão na base. */
function useStacked() {
  const [n, setN] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const f = () => setN(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return n;
}

function KitStage({ boom, reduced }: { boom: boolean; reduced: boolean }) {
  const p = useP();
  const narrow = useNarrow();
  const stacked = useStacked();
  const arc = narrow ? ARC_MOB : ARC_DESK;
  // depois da explosão o palco se reorganiza (scroll): desktop -> desliza p/ a esquerda do grupo; celular -> sobe e encolhe p/ abrir espaço ao cartão
  const shift = useTransform(p, (v) => (reduced && stacked ? 0 : ease((v - 0.6) / 0.14)));
  const stageX = useTransform(shift, (t) => (stacked ? "0px" : `calc((var(--kw) + 32px) * -0.5 * ${t})`));
  const stageY = useTransform(shift, (t) => `calc(var(--kshy) * ${t})`);
  const stageS = useTransform(shift, (t) => lerp(1, stacked ? 0.74 : 0.96, t));
  const bt = useMotionValue(reduced && boom ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      bt.set(boom ? 1 : 0);
      return;
    }
    const c = animate(bt, boom ? 1 : 0, { duration: boom ? BOOM_MS : 0.3, ease: "linear" });
    return () => c.stop();
  }, [boom, reduced, bt]);

  // caixa: entra com overshoot (0.1..0.28), treme cada vez mais (0.3..0.54), "pop" na explosão
  const boxScale = useTransform([p, bt] as MotionValue<number>[], ([pv, bv]: number[]) => {
    const inn = easeOutBack((pv - 0.1) / 0.18);
    const build = clamp((pv - 0.3) / 0.24);
    const pulse = 1 + 0.04 * build * Math.sin(build * 40);
    const pop = 1 + 0.14 * Math.sin(Math.PI * clamp(bv / 0.2));
    return Math.max(0, inn) * pulse * pop;
  });
  const boxRot = useTransform([p, bt] as MotionValue<number>[], ([pv, bv]: number[]) => {
    const build = clamp((pv - 0.3) / 0.24);
    return Math.sin(pv * 300) * 9 * build * build * (1 - clamp(bv * 6));
  });
  const boxO = useTransform(p, [0.1, 0.16], [0, 1]);
  const closedO = useTransform(bt, (v) => (v < 0.015 ? 1 : 0));
  const openO = useTransform(bt, (v) => (v < 0.015 ? 0 : 1));

  // tampa: voa para cima girando
  const lidY = useTransform(bt, (v) => `${-ease(v / 0.7) * 46}svh`);
  const lidX = useTransform(bt, (v) => `calc(var(--ux) * ${ease(v / 0.7) * 9})`);
  const lidR = useTransform(bt, (v) => ease(v / 0.7) * 560);
  const lidO = useTransform(bt, [0, 0.001, 0.55, 0.75], [0, 1, 1, 0]);
  // shockwave + clarão
  const ringS = useTransform(bt, (v) => lerp(0.15, 2.6, ease(v / 0.6)));
  const ringO = useTransform(bt, [0, 0.015, 0.6], [0, 0.95, 0]);
  const glowS = useTransform(bt, (v) => lerp(0.4, 2.2, ease(v / 0.35)));
  const glowO = useTransform(bt, [0, 0.015, 0.3], [0, 0.95, 0]);

  return (
    <motion.div className="kitstage" style={{ x: stageX, y: stageY, scale: stageS }}>
      <motion.div className="kitglow" style={{ scale: glowS, opacity: glowO }} aria-hidden="true" />
      <motion.div className="kitbox" style={{ scale: boxScale, rotate: boxRot, opacity: boxO }}>
        <motion.div className="kitbox__in" style={{ opacity: closedO }}>
          <GenImg base="box-closed" fallback={<CssBox />} />
        </motion.div>
        <motion.div className="kitbox__in kitbox__in--abs" style={{ opacity: openO }}>
          <GenImg base="box-open" fallback={<CssBox open />} />
        </motion.div>
      </motion.div>
      {KIT.map((id, i) => (
        <OrbitToy key={id} i={i} id={id} />
      ))}
      <motion.div className="kitring" style={{ scale: ringS, opacity: ringO }} aria-hidden="true">
        <GenImg base="burst-ring" fallback={<i className="kitring__css" />} />
      </motion.div>
      <motion.div className="kitlid" style={{ x: lidX, y: lidY, rotate: lidR, opacity: lidO }} aria-hidden="true">
        <GenImg base="box-lid" fallback={<i className="csslid" />} />
      </motion.div>
      {SPARKS.map((s, i) => (
        <Spark key={i} s={s} bt={bt} />
      ))}
      {KIT.map((id, i) => (
        <ShootToy key={id} i={i} id={id} bt={bt} arc={arc} reduced={reduced} hump={narrow ? 0 : 3} />
      ))}
    </motion.div>
  );
}

/** Filho do cartão: sobe e aparece em sequência (escalonado pelo progresso da cena). */
function Rise({ at, className, children }: { at: number; className?: string; children: ReactNode }) {
  const p = useP();
  const o = useTransform(p, [at, at + 0.05], [0, 1]);
  const y = useTransform(p, [at, at + 0.05], [14, 0]);
  return (
    <motion.div className={className} style={{ opacity: o, y }}>
      {children}
    </motion.div>
  );
}

const KIT_ITEMS = ["Esfera de engrenagem", "Estrela 10 pontas", "Estrela sensorial", "Ovo do dragão"];


function KitInner() {
  const p = useP();
  const reduced = useStaticScenes();
  const stacked = useStacked();
  const [boom, setBoom] = useState(() => p.get() >= BOOM_AT);
  useMotionValueEvent(p, "change", (v) => setBoom(v >= BOOM_AT));
  // título: no celular some na explosão (o espaço vai para o cartão); no desktop fica no topo
  const head = useTransform(p, [0, 0.46, 0.55], [1, 1, reduced || !stacked ? 1 : 0]);
  const headY = useTransform(p, [0, 0.1], [12, 0]);
  // cartão de oferta entra depois do palco começar a se reorganizar
  const card = useTransform(p, [0.62, 0.7], [0, 1]);
  const cardY = useTransform(p, [0.62, 0.7], [36, 0]);
  const cardS = useTransform(p, [0.62, 0.7], [0.96, 1]);
  const cardPe = useTransform(p, [0.62, 0.7], ["none", "auto"]);
  const link = useTransform(p, [0.72, 0.8], [0, 1]);
  return (
    <>
      <div className="grid-bg" aria-hidden="true" />
      <motion.div className="kit__head" style={{ opacity: head, y: headY }}>
        <h2>{COPY.kit.title}</h2>
        <p>{COPY.kit.sub}</p>
      </motion.div>
      <KitStage boom={boom} reduced={reduced} />
      <motion.div className="kitcard" style={{ opacity: card, y: cardY, scale: cardS, pointerEvents: cardPe }}>
        <Rise at={0.64} className="kc__label">
          <span>Kit Top 4 · 4 peças</span>
        </Rise>
        <Rise at={0.67} className="kc__prices">
          <div className="kc__col">
            <span className="kc__lab">{COPY.kit.buy}</span>
            <strong className="kc__val">{brl(74.9)}</strong>
          </div>
          <div className="kc__link" aria-hidden="true">
            <motion.i style={{ scaleX: link }} />
            <svg viewBox="0 0 10 14" width="9" height="13">
              <path d="M2 1.5 8 7l-6 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="kc__col kc__col--sell">
            <span className="kc__lab">Revenda sugerida</span>
            <strong className="kc__val">{brl(159.9)}</strong>
            <span className="kc__more">ou até mais caro 🚀</span>
          </div>
        </Rise>
        <Rise at={0.7} className="kc__profit">
          <span className="kc__profit-t">
            Lucro a partir de <strong>{brl(159.9 - 74.9)}</strong> por kit
          </span>
          <span className="kc__pill">{COPY.kit.margin}</span>
        </Rise>
        <Rise at={0.73}>
          <ul className="kc__chips">
            {KIT_ITEMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Rise>
        <Rise at={0.76}>
          <p className="kc__fine">Entra no seu pedido mínimo de R$ 1.000 · Peças avulsas a partir de {brl(22.9)}</p>
        </Rise>
        <Rise at={0.79} className="kc__cta">
          <CtaBtn>{COPY.kit.cta}</CtaBtn>
        </Rise>
      </motion.div>
    </>
  );
}

