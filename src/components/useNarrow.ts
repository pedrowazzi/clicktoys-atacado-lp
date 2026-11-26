import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/** true abaixo de 900px (layout mobile/tablet). */
export function useNarrow(max = 899) {
  const q = `(max-width: ${max}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setNarrow(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return narrow;
}

/** celular deitado / janela muito baixa: sem altura para cenas pinned. */
export function useShortLandscape() {
  const q = "(orientation: landscape) and (max-height: 500px)";
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return on;
}

/** cenas estáticas (empilhadas) quando prefers-reduced-motion OU celular deitado. */
export function useStaticScenes() {
  const reduced = !!useReducedMotion();
  const short = useShortLandscape();
  return reduced || short;
}
