import { useEffect, useState } from "react";
import { AnimatePresence, m as motion, useScroll, useSpring } from "motion/react";
import { COPY } from "../data/content";
import { Button } from "./kit";
import "./header-m.css";

export function ProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24, restDelta: 0.001 });
  return <motion.div className="progress" style={{ scaleX }} aria-hidden="true" />;
}

export function Header() {
  const [solid, setSolid] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 40);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (
    <header className={`header ${solid ? "is-solid" : ""}`}>
      <a href="#topo" className="header__logo" aria-label="ClickToys Atacado">
        {logoOk ? (
          <img src="/assets/brand/logo-white-sm.webp" alt="ClickToys" width="480" height="150" decoding="async" fetchPriority="high" onError={() => setLogoOk(false)} />
        ) : (
          <strong>ClickToys</strong>
        )}
        <span>Atacado</span>
      </a>
      <Button href="#cadastro" wa className="header__cta">
        {COPY.headerCta}
      </Button>
    </header>
  );
}

/** Barra de CTA fixa no mobile: aparece depois do hero e some quando o formulário está visível. */
export function StickyCta() {
  const [past, setPast] = useState(false);
  const [atForm, setAtForm] = useState(false);
  useEffect(() => {
    const f = () => setPast(window.scrollY > window.innerHeight * 0.6);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const attach = () => {
      // some no formulário e no CTA final (evita dois botões iguais empilhados)
      const els = ["cadastro", "final"].map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
      if (els.length < 2) return false;
      const vis = new Map<Element, boolean>();
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => vis.set(e.target, e.isIntersecting));
          setAtForm([...vis.values()].some(Boolean));
        },
        { threshold: 0.15 },
      );
      els.forEach((e) => io!.observe(e));
      return true;
    };
    if (!attach()) {
      const t = window.setInterval(() => attach() && window.clearInterval(t), 500);
      return () => {
        window.clearInterval(t);
        io?.disconnect();
      };
    }
    return () => io?.disconnect();
  }, []);
  const show = past && !atForm;
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="stickybar"
          initial={{ y: 90 }}
          animate={{ y: 0 }}
          exit={{ y: 90 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
        >
          <Button href="#cadastro" wa big>
            Quero o catálogo no WhatsApp
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
