import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { LazyMotion, useReducedMotion } from "motion/react";
import Hero from "./components/Hero";
import { Header, ProgressBar, StickyCta } from "./components/Chrome";
import { loadBrand, loadInstagram, loadProducts } from "./lib/assets";

// Seções abaixo da dobra são carregadas sob demanda (e pré-carregadas no idle).
const loaders = {
  scenes: () => import("./components/Scenes"),
  s1: () => import("./components/Sections1"),
  s2: () => import("./components/Sections2"),
  s3: () => import("./components/Sections3"),
};
const PriceScene = lazy(() => loaders.scenes().then((m) => ({ default: m.PriceScene })));
const KitScene = lazy(() => loaders.scenes().then((m) => ({ default: m.KitScene })));
const Calculator = lazy(() => loaders.s1().then((m) => ({ default: m.Calculator })));
const Gallery = lazy(() => loaders.s1().then((m) => ({ default: m.Gallery })));
const Store = lazy(() => loaders.s1().then((m) => ({ default: m.Store })));
const Social = lazy(() => loaders.s2().then((m) => ({ default: m.Social })));
const Founder = lazy(() => loaders.s2().then((m) => ({ default: m.Founder })));
const Steps = lazy(() => loaders.s2().then((m) => ({ default: m.Steps })));
const Signup = lazy(() => loaders.s3().then((m) => ({ default: m.Signup })));
const Faq = lazy(() => loaders.s3().then((m) => ({ default: m.Faq })));
const Final = lazy(() => loaders.s3().then((m) => ({ default: m.Final })));
const Footer = lazy(() => loaders.s3().then((m) => ({ default: m.Footer })));

// Pop-up de lead: chunk próprio (carrega no idle ou no 1º toque num CTA).
const LeadModal = lazy(() => import("./components/LeadModal"));

// Recursos de animação do motion (hover/inView/exit) fora do chunk inicial.
const motionFeatures = () => import("./lib/motionFeatures").then((m) => m.default);

const Ph = ({ h = "100vh" }: { h?: string }) => <div style={{ minHeight: h }} aria-hidden="true" />;

/** Montado logo depois do LeadModal (mesmo Suspense): reabre o pop-up se o toque veio antes do chunk. */
function LeadReady({ mounted, pending }: { mounted: { current: boolean }; pending: { current: string | null } }) {
  useEffect(() => {
    mounted.current = true;
    const src = pending.current;
    pending.current = null;
    if (src !== null) void import("./lib/lead").then((m) => m.openLead(src));
  }, [mounted, pending]);
  return null;
}

/**
 * URL com #âncora (ex.: anúncio com #cadastro): as seções são lazy, então o salto nativo do navegador não
 * acontece. Espera a seção existir e rola até ela descontando o header fixo (sem abrir o pop-up: ele só abre
 * em clique num CTA). Reajusta algumas vezes enquanto os chunks acima terminam de montar, e desiste se o
 * usuário começar a rolar por conta própria.
 */
function useInitialHashScroll() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || id === "topo" || !/^[\w-]+$/.test(id)) return;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    let stop = false;
    const quit = () => (stop = true);
    const evs = ["wheel", "touchstart", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, quit, { passive: true, once: true }));
    const timers: number[] = [];
    const align = () => {
      if (stop) return;
      const el = document.getElementById(id);
      if (!el) return;
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64);
      if (Math.abs(window.scrollY - top) > 2) window.scrollTo({ top, behavior: "auto" });
    };
    const t0 = Date.now();
    const poll = window.setInterval(() => {
      if (stop || Date.now() - t0 > 8000) return window.clearInterval(poll);
      if (!document.getElementById(id)) return;
      window.clearInterval(poll);
      align();
      [250, 700, 1500, 2500].forEach((d) => timers.push(window.setTimeout(align, d)));
    }, 100);
    return () => {
      stop = true;
      window.clearInterval(poll);
      timers.forEach((t) => window.clearTimeout(t));
      evs.forEach((e) => window.removeEventListener(e, quit));
    };
  }, []);
}

const isTouch = () => typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches;

export default function App() {
  const reduced = useReducedMotion();
  const [leadOn, setLeadOn] = useState(false);
  const leadMounted = useRef(false);
  const leadPending = useRef<string | null>(null);
  useInitialHashScroll();

  useEffect(() => {
    void loadBrand();
    void loadProducts();
    void loadInstagram();
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
    idle(() => {
      Object.values(loaders).forEach((l) => void l());
      setLeadOn(true);
    });
    // toque num CTA antes do pop-up estar pronto: carrega e abre assim que montar (sem perder o clique)
    const early = (e: MouseEvent) => {
      if (leadMounted.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href="#cadastro"]');
      if (!a) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      leadPending.current = (a.getAttribute("data-cta") || a.getAttribute("aria-label") || a.textContent || "").trim().replace(/\s+/g, " ").slice(0, 80) || "cta";
      setLeadOn(true);
    };
    window.addEventListener("click", early, true);
    return () => window.removeEventListener("click", early, true);
  }, []);

  // Rolagem: Lenis só em desktop (mouse). Em celular/tablet touch o scroll nativo é mais fluido e economiza JS/CPU.
  useEffect(() => {
    const root = document.documentElement;
    let idleT = 0;
    const markScrolling = () => {
      // classe html.is-scrolling durante o scroll (desliga hover/pointer-events dos cards e iframes)
      if (!root.classList.contains("is-scrolling")) root.classList.add("is-scrolling");
      window.clearTimeout(idleT);
      idleT = window.setTimeout(() => root.classList.remove("is-scrolling"), 160);
    };

    if (isTouch() || reduced) {
      if (reduced) return;
      window.addEventListener("scroll", markScrolling, { passive: true });
      // âncoras internas: rola suave já descontando o header fixo (o Lenis fazia isso no desktop)
      const onAnchor = (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
        const id = a?.getAttribute("href")?.slice(1);
        if (!a || !id) return;
        const el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        const top = id === "topo" ? 0 : Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64);
        window.scrollTo({ top, behavior: "smooth" });
        history.replaceState(null, "", `#${id}`);
      };
      window.addEventListener("click", onAnchor);
      return () => {
        window.removeEventListener("scroll", markScrolling);
        window.removeEventListener("click", onAnchor);
        window.clearTimeout(idleT);
      };
    }

    let cleanup = () => {};
    let dead = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (dead) return;
      const lenis = new Lenis({ lerp: 0.12, anchors: { offset: -64 } });
      lenis.on("scroll", markScrolling);
      let raf = 0;
      const loop = (t: number) => {
        lenis.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      // pausa o scroll suave enquanto o pop-up de lead está aberto
      const onLead = (e: Event) => ((e as CustomEvent<{ open: boolean }>).detail?.open ? lenis.stop() : lenis.start());
      window.addEventListener("lead:state", onLead);
      cleanup = () => {
        window.removeEventListener("lead:state", onLead);
        cancelAnimationFrame(raf);
        lenis.destroy();
      };
    });
    return () => {
      dead = true;
      cleanup();
      window.clearTimeout(idleT);
    };
  }, [reduced]);

  return (
    <LazyMotion features={motionFeatures}>
      <ProgressBar />
      <Header />
      <main>
        <Hero />
        <Suspense fallback={<Ph h="280vh" />}>
          <PriceScene />
        </Suspense>
        <Suspense fallback={<Ph h="340vh" />}>
          <KitScene />
        </Suspense>
        <Suspense fallback={<Ph />}>
          <Calculator />
          <Gallery />
          <Store />
        </Suspense>
        <Suspense fallback={<Ph />}>
          <Social />
          <Founder />
          <Steps />
        </Suspense>
        <Suspense fallback={<Ph />}>
          <Signup />
          <Faq />
          <Final />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <Footer />
      </Suspense>
      <StickyCta />
      {leadOn && (
        <Suspense fallback={null}>
          <LeadModal />
          <LeadReady mounted={leadMounted} pending={leadPending} />
        </Suspense>
      )}
    </LazyMotion>
  );
}
