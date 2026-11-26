import { useState } from "react";
import { m as motion, useMotionValueEvent, useTransform } from "motion/react";
import { COPY } from "../data/content";
import { CtaBtn, Fly, Scene, useP } from "./kit";
import HeroVideo from "./HeroVideo";
import { useNarrow, useStaticScenes } from "./useNarrow";
import "./hero-m.css";

const TOYS: {
  id: string;
  from: [number, number, number];
  to: [number, number, number];
  size: number;
}[] = [
  // saídas dos brinquedos de cima são mais laterais que verticais para não passarem sob o logo/CTA do header
  { id: "gear-sphere", from: [-42, -27, -20], to: [-104, -36, 160], size: 18 },
  { id: "star10", from: [42, -28, 15], to: [104, -34, -140], size: 17 },
  { id: "star-sensory", from: [-41, 27, 10], to: [-82, 56, 140], size: 17 },
  { id: "dragon-egg", from: [41, 28, -10], to: [82, 58, -120], size: 18 },
  { id: "octopus", from: [-20, -42, 8], to: [-8, -90, 90], size: 14 },
  { id: "trex", from: [38, 43, -6], to: [48, 86, -100], size: 13 },
  { id: "spinner-ball", from: [-46, 2, 30], to: [-96, 4, 220], size: 14 },
  { id: "magic-wand", from: [46, -4, -25], to: [98, -6, -200], size: 14 },
];

// Cadeia de fallback: hero-bg2 (fundo limpo, sem brinquedos) -> hero-scene antigo -> gradiente CSS.
const BG2_D = ["/assets/opt/hero-bg2.webp", "/assets/gen/hero-bg2.webp"];
const BG2_M = ["/assets/opt/hero-bg2-mobile.webp", "/assets/gen/hero-bg2-mobile.webp"];
const OLD_D = ["/assets/gen/hero-scene.webp", "/assets/gen/hero-scene.png"];
const OLD_M = ["/assets/gen/hero-scene-mobile.webp", "/assets/gen/hero-scene-mobile.png", ...OLD_D];
const HERO_DESKTOP = [...BG2_D, ...OLD_D];
const HERO_MOBILE = [...BG2_M, ...BG2_D, ...OLD_M];

/**
 * Mobile (<900px): brinquedos só nas faixas livres (topo, rodapé), grandes e cortados pelas bordas da tela,
 * explodindo para fora no scroll. Unidades: x em vw (--ux), y em svh, size em vw (--us definido no hero-m.css).
 */
const TOYS_M: typeof TOYS = [
  { id: "gear-sphere", from: [-40, -34.5, -20], to: [-74, -60, -80], size: 24 },
  { id: "star10", from: [43, -40, 15], to: [78, -64, 90], size: 34 },
  { id: "star-sensory", from: [-39, 47, 10], to: [-76, 70, -70], size: 30 },
  { id: "trex", from: [1, 50, -6], to: [6, 76, 40], size: 27 },
  { id: "dragon-egg", from: [40, 47, -10], to: [76, 72, 80], size: 30 },
];

function HeroBg() {
  const p = useP();
  const [mobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches);
  const list = mobile ? HERO_MOBILE : HERO_DESKTOP;
  const [i, setI] = useState(0);
  const y = useTransform(p, [0, 1], ["0%", "12%"]);
  const scale = useTransform(p, [0, 1], [1.05, 1.35]);
  // fundo novo (limpo) usa overlay leve; o antigo (com brinquedos nas bordas) mantém o glow forte
  const clean = /hero-bg2/.test(list[i] ?? "");
  return (
    <>
      <motion.div className={`hero__bg ${clean ? "hero__bg--clean" : ""}`} style={{ y, scale }} aria-hidden="true">
        {i < list.length && <img src={list[i]} alt="" fetchPriority="high" onError={() => setI((n) => n + 1)} />}
      </motion.div>
      <div className={`hero__glow ${clean ? "hero__glow--clean" : ""}`} aria-hidden="true" />
    </>
  );
}

function HeroText() {
  const p = useP();
  const narrow = useNarrow();
  const reduced = useStaticScenes();
  // mobile: scroll mais longo + painel 2 entra antes e fica totalmente visível por mais tempo
  const k = narrow ? [0.3, 0.46, 0.46, 0.62] : [0.4, 0.62, 0.62, 0.82];
  const o1 = useTransform(p, [k[0], k[1]], [1, 0]);
  const y1 = useTransform(p, [k[0], k[1]], [0, -60]);
  const pe1 = useTransform(p, [k[0] + 0.1, k[0] + 0.16], ["auto", "none"]);
  const o2 = useTransform(p, [k[2], k[3]], [0, 1]);
  const y2 = useTransform(p, [k[2], k[3]], [50, 0]);
  const pe2 = useTransform(p, [k[2] - 0.02, k[2] + 0.04], ["none", "auto"]);
  const bar = useTransform(p, [0, 1], [0, 1]);
  const hint = useTransform(p, [0, 0.12], [1, 0]);
  const [vidOn, setVidOn] = useState(false);
  useMotionValueEvent(o2, "change", (v) => setVidOn(v > 0.3));
  return (
    <>
      <motion.div className="hero__text" style={{ opacity: o1, y: y1, pointerEvents: pe1 }}>
        <span className="eyebrow">{COPY.hero.eyebrow}</span>
        <h1>
          {COPY.hero.title} <span className="hl">{COPY.hero.titleAccent}</span>
        </h1>
        <p className="lead">{COPY.hero.sub}</p>
        <CtaBtn>{COPY.hero.cta}</CtaBtn>
        <small className="micro">{COPY.hero.micro}</small>
        <ul className="chips">
          {COPY.hero.chips.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </motion.div>
      <motion.div className="hero__text hero__text--2" style={{ opacity: o2, y: y2, pointerEvents: pe2 }}>
        <div className="hero__split">
          <div className="hero__copy">
            <span className="eyebrow">{COPY.slogan}</span>
            <h2>Fábrica própria em 3D. Preço de atacado direto da fábrica.</h2>
            <CtaBtn>{COPY.hero.cta}</CtaBtn>
          </div>
          <HeroVideo active={reduced || vidOn} />
        </div>
      </motion.div>
      <motion.div className="hint" style={{ opacity: hint }} aria-hidden="true">
        <span>{COPY.hero.scroll}</span>
        <i />
      </motion.div>
      <motion.div className="hero__bar" style={{ scaleX: bar }} aria-hidden="true" />
    </>
  );
}

export default function Hero() {
  const narrow = useNarrow();
  const toys = narrow ? TOYS_M : TOYS;
  return (
    <Scene id="topo" height={narrow ? "330vh" : "230vh"} staticAt={0.2} className="hero">
      <HeroBg />
      {toys.map((t, i) => (
        <Fly
          key={`${narrow ? "m" : "d"}-${t.id}`}
          id={t.id}
          eager
          float
          size={t.size}
          z={2}
          range={narrow ? [0, 0.55] : [0, 0.8]}
          from={{ x: t.from[0], y: t.from[1], r: t.from[2], s: narrow ? 1 : 0.8, o: 0.95 }}
          to={{
            x: t.to[0],
            y: t.to[1],
            r: t.to[2],
            s: narrow ? 1.25 + (i % 3) * 0.12 : 1.7 + (i % 3) * 0.2,
            o: 0,
          }}
        />
      ))}
      <HeroText />
    </Scene>
  );
}
