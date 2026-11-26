import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  m as motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { Toy } from "./Toy";
import { useStaticScenes } from "./useNarrow";
import { useWhatsapp } from "../lib/assets";

/* ---------- scene progress ---------- */
const SceneCtx = createContext<MotionValue<number> | null>(null);
export function useP(): MotionValue<number> {
  const p = useContext(SceneCtx);
  if (!p) throw new Error("useP fora de <Scene>");
  return p;
}

export function useCoarse() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const f = () => setCoarse(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return coarse;
}

type SceneProps = {
  id?: string;
  height?: string;
  /** progresso usado quando prefers-reduced-motion */
  staticAt?: number;
  className?: string;
  children: ReactNode;
};

/** Cena "pinned": seção alta com palco sticky; o progresso (0..1) é distribuído via contexto. */
export function Scene({ id, height = "220vh", staticAt = 1, className = "", children }: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useStaticScenes();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const still = useMotionValue(staticAt);
  const p = reduced ? still : scrollYProgress;
  return (
    <section
      id={id}
      ref={ref}
      className={`scene ${reduced ? "scene--static" : ""} ${className}`}
      style={reduced ? undefined : { height }}
    >
      <div className="scene__stick">
        <SceneCtx.Provider value={p}>{children}</SceneCtx.Provider>
      </div>
    </section>
  );
}

/* ---------- Fly: camada animada por progresso ---------- */
export type Pose = { x?: number; y?: number; r?: number; s?: number; o?: number };
type FlyProps = {
  id?: string; // toy id
  file?: string;
  from: Pose;
  to: Pose;
  range?: [number, number];
  size: number; // em "us" (ver css)
  z?: number;
  float?: boolean;
  className?: string;
  children?: ReactNode;
  eager?: boolean;
  p?: MotionValue<number>;
};

const d = (v: number | undefined, def: number) => (v === undefined ? def : v);

/** x em unidades "ux" (≈1% da largura útil), y em svh. */
export function Fly({ id, file, from, to, range = [0, 1], size, z = 1, float, className = "", children, eager, p: pp }: FlyProps) {
  const ctx = useP();
  const p = pp ?? ctx;
  const x = useTransform(p, range, [d(from.x, 0), d(to.x, 0)]);
  const y = useTransform(p, range, [d(from.y, 0), d(to.y, 0)]);
  const rotate = useTransform(p, range, [d(from.r, 0), d(to.r, 0)]);
  const scale = useTransform(p, range, [d(from.s, 1), d(to.s, 1)]);
  const opacity = useTransform(p, range, [d(from.o, 1), d(to.o, 1)]);
  const xs = useTransform(x, (v) => `calc(var(--ux) * ${v})`);
  const ys = useTransform(y, (v) => `${v}svh`);
  return (
    <motion.div
      className={`fly ${className}`}
      style={{ x: xs, y: ys, rotate, scale, opacity, zIndex: z, width: `calc(var(--us) * ${size})` }}
    >
      <div className={float ? "float" : ""} style={float ? { animationDelay: `${(size * 137) % 3}s` } : undefined}>
        {id ? <Toy id={id} file={file} eager={eager} /> : children}
      </div>
    </motion.div>
  );
}

/* ---------- Reveal ---------- */
export function Reveal({ children, delay = 0, className = "", as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "h2" | "p" }) {
  const reduced = useReducedMotion();
  const M = motion[as] as typeof motion.div;
  return (
    <M
      className={className}
      initial={reduced ? false : { opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </M>
  );
}

/* ---------- Botões ---------- */
type BtnProps = {
  href?: string;
  wa?: boolean; // visual verde do WhatsApp
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  big?: boolean;
  type?: "button" | "submit";
  ghost?: boolean;
  external?: boolean;
};

/** Botão com micro-interações calmas (hover/press via CSS). */
export function Button({ href, wa, children, className = "", onClick, big, type = "button", ghost, external }: BtnProps) {
  const cls = `btn ${wa ? "btn--wa" : ""} ${ghost ? "btn--ghost" : ""} ${big ? "btn--big" : ""} ${className}`;
  if (href) {
    return (
      <a
        className={cls}
        href={href}
        onClick={onClick}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        <span className="btn__shine" />
        <span className="btn__label">{children}</span>
      </a>
    );
  }
  return (
    <button className={cls} type={type} onClick={onClick}>
      <span className="btn__shine" />
      <span className="btn__label">{children}</span>
    </button>
  );
}

export const CtaBtn = ({ children, big = true, className = "" }: { children: ReactNode; big?: boolean; className?: string }) => (
  <Button href="#cadastro" big={big} className={className} wa>
    {children}
  </Button>
);

/** Link direto para o WhatsApp (mensagem simples). */
export function WaDirect({ text, children, className = "", ghost = true, wa = false }: { text: string; children: ReactNode; className?: string; ghost?: boolean; wa?: boolean }) {
  const n = useWhatsapp();
  return (
    <Button href={`https://wa.me/${n}?text=${encodeURIComponent(text)}`} external ghost={ghost} wa={wa} className={className}>
      {children}
    </Button>
  );
}

/* ---------- texto numérico atualizado sem re-render ---------- */
export function useTextRef<T extends HTMLElement>(mv: MotionValue<number>, fmt: (n: number) => string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const upd = (v: number) => {
      if (ref.current) ref.current.textContent = fmt(v);
    };
    upd(mv.get());
    return mv.on("change", upd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mv]);
  return ref;
}
