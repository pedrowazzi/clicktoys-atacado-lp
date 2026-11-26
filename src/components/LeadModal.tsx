import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as RKeyboardEvent, PointerEvent as RPointerEvent } from "react";
import { AnimatePresence, m as motion, useReducedMotion } from "motion/react";
import {
  EMPTY_LEAD,
  INTERESSES,
  LEAD_OPEN_EVENT,
  LEAD_STATE_EVENT,
  PERFIS,
  UFS,
  loadSaved,
  maskPhone,
  openLead,
  saveLead,
  submitLead,
  track,
  validPhone,
} from "../lib/lead";
import type { LeadValues } from "../lib/lead";
import "./leadmodal.css";

const STEPS = 6;
const TOYS = ["gear-sphere", "star10", "dragon-egg", "trex", "octopus", "magic-wand"];
const PERFIL_EMOJI = ["🏬", "🛒", "🤝", "✨"];
const INTERESSE_EMOJI = ["🎁", "🧩", "🔥"];
const CONFETTI = ["#FFD23F", "#0067FC", "#1FAA59", "#FF5D8F", "#7FB2FF", "#fff"];

const firstName = (n: string) => n.trim().split(/\s+/)[0] || "";

function firstIncomplete(v: LeadValues): number {
  if (v.nome.trim().length < 2) return 0;
  if (!validPhone(v.whats)) return 1;
  if (!v.perfil) return 2;
  if (!v.interesse) return 3;
  if (v.cidade.trim().length < 2 || !v.uf) return 4;
  return 5;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2 + Math.random() * 0.4;
        const d = 90 + Math.random() * 120;
        return {
          dx: Math.cos(a) * d,
          dy: Math.sin(a) * d - 40,
          r: Math.random() * 540 - 270,
          c: CONFETTI[i % CONFETTI.length],
          w: 6 + Math.random() * 6,
          delay: Math.random() * 0.12,
        };
      }),
    [],
  );
  return (
    <div className="lead__confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <motion.i
          key={i}
          style={{ background: b.c, width: b.w, height: b.w * 1.6 }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: b.dx, y: [0, b.dy, b.dy + 140], opacity: [1, 1, 0], rotate: b.r, scale: 1 }}
          transition={{ duration: 1.3, delay: b.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

export default function LeadModal() {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [vals, setVals] = useState<LeadValues>(EMPTY_LEAD);
  const [err, setErr] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [kb, setKb] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const advTimer = useRef(0);
  const curRef = useRef<string>("0");
  const hpRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(false);
  // proteção contra fechamento acidental (toque "fantasma" no fundo quando o teclado/seletor nativo some)
  const downOnBackdrop = useRef(false);
  const vvChangedAt = useRef(0);
  const pickerAt = useRef(0);

  /* ---------- abrir / fechar ---------- */
  const doOpen = useCallback(() => {
    // já aberto (ex.: clique repetido/replay do clique pendente): não reinicia o passo nem os dados
    if (openRef.current) return;
    openRef.current = true;
    const active = document.activeElement;
    triggerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    const saved = loadSaved();
    setVals(saved);
    // restaura o que foi digitado, mas reabre no 1º passo incompleto (ou no início se tudo já estava preenchido)
    const fi = firstIncomplete(saved);
    setStep(fi >= STEPS - 1 ? 0 : fi);
    setDir(1);
    setErr("");
    setUrl(null);
    setOpen(true);
    track("trackCustom", "LeadStart");
  }, []);

  const close = useCallback(() => {
    window.clearTimeout(advTimer.current);
    openRef.current = false;
    downOnBackdrop.current = false;
    setOpen(false);
  }, []);

  /* Fundo: fecha só se o toque COMEÇOU e TERMINOU no próprio fundo, e nunca logo após o teclado virtual
     ou um seletor nativo mudarem o layout (o toque cairia no fundo sem o usuário querer). */
  const onBackdropDown = (e: RPointerEvent<HTMLDivElement>) => {
    downOnBackdrop.current = e.target === e.currentTarget && e.isPrimary && e.button === 0;
  };
  const onBackdropUp = (e: RPointerEvent<HTMLDivElement>) => {
    const ok = downOnBackdrop.current && e.target === e.currentTarget;
    downOnBackdrop.current = false;
    const now = Date.now();
    if (ok && now - vvChangedAt.current > 600 && now - pickerAt.current > 600) close();
  };

  useEffect(() => {
    const onOpen = () => doOpen();
    window.addEventListener(LEAD_OPEN_EVENT, onOpen);
    // Qualquer âncora para #cadastro (botões, CtaBtn, cards) abre o pop-up; sem JS continua rolando até o formulário.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href="#cadastro"]');
      if (!a) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const label = (a.getAttribute("data-cta") || a.getAttribute("aria-label") || a.textContent || "").trim().replace(/\s+/g, " ").slice(0, 80);
      openLead(label || "cta");
    };
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(LEAD_OPEN_EVENT, onOpen);
      window.removeEventListener("click", onClick, true);
    };
  }, [doOpen]);

  /* scroll lock, estado global, retorno de foco */
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.classList.add("lead-open");
    window.dispatchEvent(new CustomEvent(LEAD_STATE_EVENT, { detail: { open: true } }));
    return () => {
      root.classList.remove("lead-open");
      window.dispatchEvent(new CustomEvent(LEAD_STATE_EVENT, { detail: { open: false } }));
      const t = triggerRef.current;
      if (t && document.contains(t)) t.focus({ preventScroll: true });
    };
  }, [open]);

  /* teclado virtual: ajusta altura/posição ao visualViewport */
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const el = overlayRef.current;
    if (!vv || !el) return;
    let lastH = vv.height;
    const upd = () => {
      if (Math.abs(vv.height - lastH) > 1) vvChangedAt.current = Date.now(); // teclado abrindo/fechando
      lastH = vv.height;
      el.style.setProperty("--vvh", `${vv.height}px`);
      el.style.setProperty("--vvt", `${vv.offsetTop}px`);
      setKb(vv.height < window.innerHeight * 0.75);
      const a = document.activeElement;
      if (a instanceof HTMLElement && dialogRef.current?.contains(a) && /INPUT|SELECT/.test(a.tagName)) {
        a.scrollIntoView({ block: "nearest", behavior: "auto" });
      }
    };
    upd();
    vv.addEventListener("resize", upd);
    vv.addEventListener("scroll", upd);
    return () => {
      vv.removeEventListener("resize", upd);
      vv.removeEventListener("scroll", upd);
    };
  }, [open]);

  /* persistência parcial */
  useEffect(() => {
    if (open) saveLead(vals);
  }, [vals, open]);

  /* foco no campo do passo */
  const focusAf = useCallback(() => {
    const root = dialogRef.current;
    if (!root) return;
    const cur = root.querySelector<HTMLElement>(`[data-step="${curRef.current}"]`) ?? root;
    const af = cur.querySelector<HTMLElement>("[data-af]");
    (af ?? cur.querySelector<HTMLElement>("[data-heading]"))?.focus({ preventScroll: true });
  }, []);
  // abertura do diálogo / tela final (trocas de passo focam em onAnimationStart do passo)
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(focusAf, reduced ? 30 : 260);
    return () => window.clearTimeout(t);
  }, [open, url, reduced, focusAf]);

  /* Esc + focus trap */
  const onKeyDown = (e: RKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      // Esc que só fecha um seletor nativo (UF) ou vem de composição/autorrepetição não fecha o pop-up
      if (e.repeat || e.nativeEvent.isComposing) return;
      if (e.target instanceof HTMLSelectElement && Date.now() - pickerAt.current < 1500) return;
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((n) => n.offsetParent !== null || n === document.activeElement);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const a = document.activeElement;
    if (e.shiftKey && (a === first || !dialogRef.current?.contains(a))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (a === last || !dialogRef.current?.contains(a))) {
      e.preventDefault();
      first.focus();
    }
  };

  /* ---------- navegação ---------- */
  const go = (n: number) => {
    window.clearTimeout(advTimer.current);
    setDir(n > step ? 1 : -1);
    setErr("");
    setStep(Math.max(0, Math.min(STEPS - 1, n)));
  };

  const set = (k: keyof LeadValues, v: string) => {
    setVals((o) => ({ ...o, [k]: v }));
    if (err) setErr("");
  };

  const validate = (s: number): string => {
    if (s === 0 && vals.nome.trim().length < 2) return "Digite seu nome para continuar.";
    if (s === 1 && !validPhone(vals.whats)) return "Informe seu WhatsApp com DDD (10 ou 11 números).";
    if (s === 2 && !vals.perfil) return "Escolha uma opção.";
    if (s === 3 && !vals.interesse) return "Escolha uma opção.";
    if (s === 4) {
      if (vals.cidade.trim().length < 2) return "Informe sua cidade.";
      if (!vals.uf) return "Escolha o estado (UF).";
    }
    return "";
  };

  const next = () => {
    const m = validate(step);
    if (m) {
      setErr(m);
      return;
    }
    go(step + 1);
  };

  const choose = (k: "perfil" | "interesse", v: string) => {
    setVals((o) => ({ ...o, [k]: v }));
    setErr("");
    window.clearTimeout(advTimer.current);
    advTimer.current = window.setTimeout(() => {
      setDir(1);
      setStep((s) => Math.min(STEPS - 1, s + 1));
    }, reduced ? 80 : 260);
  };

  const finish = () => {
    for (let s = 0; s < 5; s++) {
      const m = validate(s);
      if (m) {
        setDir(-1);
        setStep(s);
        setErr(m);
        return;
      }
    }
    setUrl(submitLead(vals, 400, { source: "popup", honeypot: hpRef.current?.value }));
  };

  const onEnter = (e: RKeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (step === 5) finish();
      else next();
    }
  };

  /* ---------- render ---------- */
  const nome = firstName(vals.nome);
  const pct = url ? 100 : Math.round(((step + 1) / STEPS) * 100);
  const titles = [
    "Como podemos te chamar?",
    nome ? `Prazer, ${nome}! Qual seu WhatsApp?` : "Qual seu WhatsApp?",
    "Você é…",
    "O que você quer no seu mix?",
    "Pra onde enviamos?",
    "Tudo pronto! Confere aí:",
  ];
  const micro = [
    "Leva menos de 30 segundos ⚡",
    "Seus dados ficam só com a ClickToys 🔒",
    "Metade do caminho já foi 🔥",
    nome ? `Falta pouco, ${nome}!` : "Falta pouco!",
    "Quase lá! Só a sua cidade 📍",
    "Último passo 🎉",
  ];
  curRef.current = url ? "done" : String(step);
  const unlocked = !!url;
  const slide = reduced ? { opacity: 1 } : { opacity: 0, x: dir * 36 };
  const slideOut = reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: dir * -28, transition: { duration: 0.09 } };

  const titleId = "lead-title";
  const summary: { icon: string; label: string; step: number }[] = [
    { icon: "👤", label: vals.nome.trim(), step: 0 },
    { icon: "📱", label: vals.whats, step: 1 },
    { icon: "📍", label: `${vals.cidade.trim()}/${vals.uf}`, step: 4 },
    { icon: PERFIL_EMOJI[PERFIS.indexOf(vals.perfil)] ?? "🏬", label: vals.perfil, step: 2 },
    { icon: INTERESSE_EMOJI[INTERESSES.indexOf(vals.interesse)] ?? "🎁", label: vals.interesse, step: 3 },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="lead"
          ref={overlayRef}
          className={`leadm ${kb ? "leadm--kb" : ""}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.2 }}
          onPointerDown={onBackdropDown}
          onPointerUp={onBackdropUp}
          onPointerCancel={() => (downOnBackdrop.current = false)}
        >
          <motion.div
            ref={dialogRef}
            className="lead__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-lenis-prevent
            onKeyDown={onKeyDown}
            initial={reduced ? false : { y: 48, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
          >
            <header className="lead__top">
              <div className="lead__meta">
                <span className="lead__micro" key={step + (url ? "d" : "")}>
                  {url ? "Catálogo liberado! 🎉" : micro[step]}
                </span>
                <b className="lead__pct" aria-hidden="true">
                  {pct}%
                </b>
                <button type="button" className="lead__x" onClick={close} aria-label="Fechar">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <div className="lead__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progresso do cadastro">
                <motion.div className="lead__fill" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: reduced ? 0 : 0.45, ease: [0.3, 0.8, 0.3, 1] }} />
                <motion.div className="lead__toy" initial={false} animate={{ left: `${pct}%` }} transition={{ duration: reduced ? 0 : 0.5, ease: [0.3, 0.8, 0.3, 1] }} aria-hidden="true">
                  <img src={`/assets/opt/toy-${TOYS[Math.min(step, TOYS.length - 1)]}.webp`} alt="" width="36" height="36" draggable={false} />
                </motion.div>
              </div>
              <div className="lead__dots" aria-hidden="true">
                {Array.from({ length: STEPS }, (_, i) => (
                  <i key={i} className={i < step || url ? "is-done" : i === step ? "is-on" : ""} />
                ))}
              </div>
            </header>

            <div className="lead__body">
              <input
                ref={hpRef}
                type="text"
                name="website"
                defaultValue=""
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
              />
              <div className="lead__sr" role="status" aria-live="polite">
                {url ? "Catálogo liberado. Abrindo seu WhatsApp." : `Passo ${step + 1} de ${STEPS}: ${titles[step]}`}
              </div>
              <AnimatePresence mode="popLayout" initial={false}>
                {url ? (
                  <motion.div key="done" data-step="done" className="lead__step lead__done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : 0.35 }}>
                    {!reduced && <Confetti />}
                    <div className="lead__trophy" aria-hidden="true">
                      🎉
                    </div>
                    <h2 id={titleId} className="lead__h" data-heading tabIndex={-1}>
                      Catálogo liberado!
                    </h2>
                    <p className="lead__lead">Abrindo seu WhatsApp…</p>
                    <a className="lead__fallback" href={url} data-af>
                      Não abriu? Toque aqui
                    </a>
                  </motion.div>
                ) : (
                  <motion.div key={step} data-step={step} className="lead__step" initial={slide} animate={{ opacity: 1, x: 0 }} exit={slideOut} transition={{ duration: reduced ? 0 : 0.2, ease: "easeOut" }} onAnimationStart={focusAf}>
                    <h2 id={titleId} className="lead__h" data-heading tabIndex={-1}>
                      {titles[step]}
                    </h2>

                    {step === 0 && (
                      <div className="lead__field">
                        <input
                          data-af
                          className="lead__input"
                          value={vals.nome}
                          onChange={(e) => set("nome", e.target.value)}
                          onKeyDown={onEnter}
                          placeholder="Seu nome"
                          autoComplete="name"
                          autoCapitalize="words"
                          enterKeyHint="next"
                          aria-label="Seu nome"
                          aria-invalid={err ? true : undefined}
                          aria-describedby={err ? "lead-err" : undefined}
                        />
                      </div>
                    )}

                    {step === 1 && (
                      <div className="lead__field">
                        <input
                          data-af
                          className="lead__input"
                          type="tel"
                          inputMode="numeric"
                          value={vals.whats}
                          onChange={(e) => set("whats", maskPhone(e.target.value))}
                          onKeyDown={onEnter}
                          placeholder="(DD) 9XXXX-XXXX"
                          autoComplete="tel"
                          enterKeyHint="next"
                          aria-label="Seu WhatsApp com DDD"
                          aria-invalid={err ? true : undefined}
                          aria-describedby={err ? "lead-err" : undefined}
                        />
                      </div>
                    )}

                    {step === 2 && (
                      <div className="lead__cards lead__cards--2">
                        {PERFIS.map((p, i) => (
                          <button key={p} type="button" className={`lead__card ${vals.perfil === p ? "is-sel" : ""}`} aria-pressed={vals.perfil === p} onClick={() => choose("perfil", p)}>
                            <span className="lead__emoji" aria-hidden="true">
                              {PERFIL_EMOJI[i]}
                            </span>
                            <span>{p}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {step === 3 && (
                      <div className="lead__cards">
                        {INTERESSES.map((p, i) => (
                          <button key={p} type="button" className={`lead__card lead__card--row ${vals.interesse === p ? "is-sel" : ""}`} aria-pressed={vals.interesse === p} onClick={() => choose("interesse", p)}>
                            <span className="lead__emoji" aria-hidden="true">
                              {INTERESSE_EMOJI[i]}
                            </span>
                            <span>{p}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {step === 4 && (
                      <div className="lead__row">
                        <input
                          data-af
                          className="lead__input"
                          value={vals.cidade}
                          onChange={(e) => set("cidade", e.target.value)}
                          onKeyDown={onEnter}
                          placeholder="Sua cidade"
                          autoComplete="address-level2"
                          enterKeyHint="next"
                          aria-label="Cidade"
                          aria-invalid={err && vals.cidade.trim().length < 2 ? true : undefined}
                          aria-describedby={err ? "lead-err" : undefined}
                        />
                        <select
                          className="lead__input lead__uf"
                          value={vals.uf}
                          onChange={(e) => {
                            pickerAt.current = Date.now();
                            set("uf", e.target.value);
                          }}
                          onPointerDown={() => (pickerAt.current = Date.now())}
                          onBlur={() => (pickerAt.current = Date.now())}
                          onKeyDown={onEnter}
                          aria-label="Estado (UF)" aria-invalid={err && !vals.uf ? true : undefined}>
                          <option value="">UF</option>
                          {UFS.map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {step === 5 && (
                      <ul className="lead__chips">
                        {summary.map((s) => (
                          <li key={s.step + s.icon}>
                            <button type="button" onClick={() => go(s.step)} aria-label={`Editar: ${s.label}`}>
                              <span aria-hidden="true">{s.icon}</span> {s.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <p id="lead-err" className="lead__err" role="alert">
                      {err}
                    </p>

                    <div className="lead__actions">
                      {step > 0 && (
                        <button type="button" className="lead__back" onClick={() => go(step - 1)}>
                          <span aria-hidden="true">←</span> Voltar
                        </button>
                      )}
                      {(step === 0 || step === 1 || step === 4 || (step === 2 && !!vals.perfil) || (step === 3 && !!vals.interesse)) && (
                        <button type="button" className="lead__next" onClick={next}>
                          Continuar <span aria-hidden="true">→</span>
                        </button>
                      )}
                      {step === 5 && (
                        <button type="button" className="lead__go" onClick={finish} data-af>
                          <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
                            <path fill="currentColor" d="M16.04 4C9.4 4 4.02 9.37 4.02 16c0 2.12.55 4.18 1.6 6L4 28l6.16-1.6A12 12 0 0016.04 28C22.67 28 28 22.63 28 16S22.67 4 16.04 4zm0 21.9c-1.8 0-3.56-.49-5.1-1.4l-.37-.22-3.66.95.98-3.57-.24-.37A9.86 9.86 0 016.1 16c0-5.46 4.46-9.9 9.94-9.9 5.47 0 9.9 4.44 9.9 9.9s-4.43 9.9-9.9 9.9zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07a8.1 8.1 0 01-2.4-1.48 9 9 0 01-1.66-2.07c-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.57-.48-.5-.67-.5h-.57c-.2 0-.52.07-.8.37s-1.05 1.02-1.05 2.5 1.08 2.9 1.23 3.1c.15.2 2.1 3.2 5.08 4.5.7.3 1.26.48 1.7.62.72.23 1.37.2 1.88.12.57-.08 1.76-.72 2-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35z" />
                          </svg>
                          Receber catálogo no WhatsApp
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <footer className="lead__foot">
              <div className={`lead__unlock ${unlocked ? "is-on" : ""}`} style={{ ["--p" as string]: `${pct}%` }}>
                <span aria-hidden="true">{unlocked || step === 5 ? "🔓" : "🔒"}</span> Tabela de atacado + catálogo com fotos
              </div>
              <p className="lead__trust">Pedido mínimo 30 peças ou R$ 1.000 · Frete grátis acima de R$ 2.000 · Atendimento direto no WhatsApp</p>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
