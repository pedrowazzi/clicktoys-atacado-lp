import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useVideoMeta } from "../lib/assets";

/** Vídeo do time (atacado) no 2º painel do hero. Não renderiza nada se video.json/mp4 não existirem. */
export default function HeroVideo({ active }: { active: boolean }) {
  const meta = useVideoMeta();
  const reduced = !!useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  // o mp4 (~3 MB) só começa a baixar quando o painel aparece ou depois que o usuário já rolou a página
  const [armed, setArmed] = useState(false);
  const [started, setStarted] = useState(false); // usuário tocou: com som
  const [muted, setMuted] = useState(true);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [meta]);

  useEffect(() => {
    if (armed) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
    const f = () => {
      if (window.scrollY > 160) setArmed(true);
    };
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [armed]);

  // toca só quando o painel está visível (opacidade do hero + viewport); reduced-motion: só após o toque
  const shouldPlay = active && inView && (!reduced || started);
  const load = armed || shouldPlay || started;
  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if (shouldPlay) void v.play().catch(() => {});
    else v.pause();
  }, [shouldPlay, meta, load]);

  if (!meta || broken) return null;
  const ar = meta.width && meta.height ? meta.width / meta.height : 9 / 16;
  const hasAudio = meta.hasAudio !== false;

  const start = () => {
    const v = vid.current;
    if (!v) return;
    v.muted = false;
    v.currentTime = 0;
    setMuted(false);
    setStarted(true);
    void v.play().catch(() => {
      v.muted = true;
      setMuted(true);
    });
  };
  const toggle = () => {
    const v = vid.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  return (
    <div ref={wrap} className="hvid" style={{ ["--ar" as string]: ar.toFixed(4) }}>
      <video
        ref={vid}
        src={load ? meta.src : undefined}
        poster={load ? meta.poster : undefined}
        muted
        loop
        playsInline
        preload={load ? "metadata" : "none"}
        aria-label="Vídeo do time ClickToys sobre o atacado"
        onError={() => setBroken(true)}
      />
      {!started && (hasAudio || reduced) && (
        <button type="button" className="hvid__play" onClick={start}>
          <span className="hvid__ring" aria-hidden="true" />
          <span className="hvid__label">{reduced ? "▶ Assistir" : "🔊 Toque para ouvir"}</span>
        </button>
      )}
      {started && hasAudio && (
        <div className="hvid__ctrl">
          <button type="button" onClick={toggle} aria-label={muted ? "Ativar som" : "Silenciar"}>
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      )}
    </div>
  );
}
