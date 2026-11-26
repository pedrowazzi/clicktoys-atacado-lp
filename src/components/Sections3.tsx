import { useMemo, useRef, useState } from "react";
import { AnimatePresence, m as motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import { COPY, INSTAGRAM_HANDLE, INTERESSES, PERFIS, UFS } from "../data/content";
import { useInstagram } from "../lib/assets";
import { submitLead } from "../lib/lead";
import { Button, CtaBtn, Fly, Reveal, Scene, WaDirect } from "./kit";
import { useNarrow } from "./useNarrow";
import "./hero-m.css";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/* ================= 10. CADASTRO ================= */
const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

type F = { nome: string; whats: string; cidade: string; uf: string; perfil: string; interesse: string };
const EMPTY: F = { nome: "", whats: "", cidade: "", uf: "", perfil: "", interesse: "" };

export function Signup() {
  const [f, setF] = useState<F>(EMPTY);
  const [err, setErr] = useState<Partial<Record<keyof F, string>>>({});
  const [sent, setSent] = useState<string | null>(null);
  const hpRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof F, v: string) => {
    setF((o) => ({ ...o, [k]: v }));
    if (err[k]) setErr((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: Partial<Record<keyof F, string>> = {};
    if (f.nome.trim().length < 2) e.nome = "Informe seu nome.";
    const dig = f.whats.replace(/\D/g, "");
    if (dig.length < 10 || dig.length > 11) e.whats = "Informe um WhatsApp com DDD.";
    if (f.cidade.trim().length < 2) e.cidade = "Informe sua cidade.";
    if (!f.uf) e.uf = "Escolha o estado.";
    if (!f.perfil) e.perfil = "Selecione uma opção.";
    if (!f.interesse) e.interesse = "Selecione uma opção.";
    setErr(e);
    return e;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    // foca o 1º campo inválido pela ordem do form (aria-invalid ainda não foi renderizado neste tick)
    const firstBad = (Object.keys(EMPTY) as (keyof F)[]).find((k) => e[k]);
    if (firstBad) {
      document.getElementById(`f-${firstBad}`)?.focus();
      return;
    }
    // mensagem, Pixel (Lead + eventID), envio ao Sistema Bioma e redirecionamento: tudo em submitLead
    setSent(submitLead(f, 400, { source: "form", honeypot: hpRef.current?.value }));
  };

  const field = (k: keyof F, label: string, node: React.ReactNode) => (
    <div className={`field ${err[k] ? "field--err" : ""}`}>
      <label htmlFor={`f-${k}`}>{label}</label>
      {node}
      <AnimatePresence>
        {err[k] && (
          <motion.small initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" id={`e-${k}`}>
            {err[k]}
          </motion.small>
        )}
      </AnimatePresence>
    </div>
  );
  const inv = (k: keyof F) => ({
    id: `f-${k}`,
    "aria-invalid": err[k] ? (true as const) : undefined,
    "aria-describedby": err[k] ? `e-${k}` : undefined,
    required: true,
  });

  return (
    <section className="section signup" id="cadastro">
      <div className="wrap signup__grid">
        <Reveal className="signup__copy">
          <h2 className="h2">{COPY.form.title}</h2>
          <p className="sub">{COPY.form.sub}</p>
          <p className="signup__urgency">{COPY.form.urgency}</p>
          <ul className="facts facts--col">
            {COPY.hero.chips.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1}>
          <form className="form" onSubmit={submit} noValidate>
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
            {field("nome", "Nome", <input {...inv("nome")} autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={f.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Seu nome" />)}
            {field(
              "whats",
              "WhatsApp",
              <input {...inv("whats")} inputMode="tel" autoComplete="tel" value={f.whats} onChange={(e) => set("whats", maskPhone(e.target.value))} placeholder="(00) 00000-0000" />,
            )}
            <div className="row">
              {field("cidade", "Cidade", <input {...inv("cidade")} autoComplete="address-level2" value={f.cidade} onChange={(e) => set("cidade", e.target.value)} placeholder="Sua cidade" />)}
              {field(
                "uf",
                "UF",
                <select {...inv("uf")} value={f.uf} onChange={(e) => set("uf", e.target.value)}>
                  <option value="">UF</option>
                  {UFS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>,
              )}
            </div>
            {field(
              "perfil",
              "Você é",
              <select {...inv("perfil")} value={f.perfil} onChange={(e) => set("perfil", e.target.value)}>
                <option value="">Selecione</option>
                {PERFIS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>,
            )}
            {field(
              "interesse",
              "Interesse",
              <select {...inv("interesse")} value={f.interesse} onChange={(e) => set("interesse", e.target.value)}>
                <option value="">Selecione</option>
                {INTERESSES.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>,
            )}
            <Button type="submit" wa big className="form__submit">
              {sent ? "Abrindo seu WhatsApp..." : COPY.form.submit}
            </Button>
            {sent && (
              <p className="fine" role="status">
                Se o WhatsApp não abrir, <a href={sent}>toque aqui</a>.
              </p>
            )}
            <p className="fine">{COPY.form.privacy}</p>
            <WaDirect text="Olá! Quero receber o catálogo de atacado da Clicktoys." className="form__direct">
              {COPY.form.direct}
            </WaDirect>
          </form>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= 11. FAQ ================= */
function Item({ q, a, open, onToggle, i }: { q: string; a: string; open: boolean; onToggle: () => void; i: number }) {
  return (
    <div className={`faq__item ${open ? "is-open" : ""}`}>
      <h3>
        <button aria-expanded={open} aria-controls={`faq-${i}`} id={`faq-b-${i}`} onClick={onToggle}>
          <span>{q}</span>
          <motion.i animate={{ rotate: open ? 45 : 0 }} aria-hidden="true">+</motion.i>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`faq-${i}`}
            role="region"
            aria-labelledby={`faq-b-${i}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ overflow: "hidden" }}
          >
            <p>{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="section faq" id="faq">
      <div className="wrap wrap--narrow">
        <Reveal>
          <h2 className="h2 center">{COPY.faq.title}</h2>
        </Reveal>
        <div className="faq__list">
          {COPY.faq.items.map((it, i) => (
            <Item key={it.q} i={i} q={it.q} a={it.a} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
          ))}
        </div>
        <div className="center" style={{ marginTop: 28 }}>
          <WaDirect text="Olá! Tenho uma dúvida sobre o atacado da Clicktoys.">Ainda com dúvida? Fale no WhatsApp</WaDirect>
        </div>
      </div>
    </section>
  );
}

/* ================= 12. CTA FINAL + FOOTER ================= */
const COLORS = ["#FFD23F", "#FFFFFF", "#3B8BFF", "#1FAA59", "#CFE0FF"];

function Confetti({ run }: { run: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 97) % 100,
        delay: ((i * 53) % 20) / 10,
        dur: 3 + ((i * 31) % 20) / 10,
        c: COLORS[i % COLORS.length],
        rot: (i * 47) % 360,
        w: 6 + (i % 4) * 3,
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {run &&
        pieces.map((p, i) => (
          <motion.span
            key={i}
            style={{ left: `${p.left}%`, background: p.c, width: p.w, height: p.w * 1.6 }}
            initial={{ y: "-10vh", rotate: p.rot, opacity: 1 }}
            animate={{ y: "70vh", rotate: p.rot + 540, opacity: [1, 1, 0] }}
            transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeIn" }}
          />
        ))}
    </div>
  );
}

function FinalInner() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduced = useReducedMotion();
  const narrow = useNarrow();
  return (
    <div className="final__in" ref={ref}>
      <Confetti run={inView && !reduced} />
      {narrow ? (
        /* mobile: brinquedos grandes nas faixas livres (topo/rodapé), entrando pelas bordas */
        <>
          <Fly id="gear-sphere" from={{ x: -52, y: -46, r: -50, s: 0.9, o: 0.9 }} to={{ x: -38, y: -36, r: -25, s: 1, o: 0.95 }} range={[0, 0.5]} size={27} float />
          <Fly id="star10" from={{ x: 54, y: -50, r: 50, s: 0.9, o: 0.9 }} to={{ x: 40, y: -39, r: 18, s: 1, o: 0.95 }} range={[0, 0.5]} size={33} float />
          <Fly id="trex" from={{ x: -52, y: 56, r: 40, s: 0.9, o: 0.9 }} to={{ x: -36, y: 43, r: 8, s: 1, o: 0.95 }} range={[0, 0.5]} size={33} float />
          <Fly id="spinner-ball" from={{ x: 54, y: 58, r: -40, s: 0.9, o: 0.9 }} to={{ x: 40, y: 44, r: -15, s: 1, o: 0.95 }} range={[0, 0.5]} size={30} float />
        </>
      ) : (
        <>
          <Fly id="gear-sphere" from={{ x: -41, y: -22, r: -30, o: 0.9 }} to={{ x: -41, y: -22, r: -30, o: 0.9 }} size={18} float />
          <Fly id="star10" from={{ x: 42, y: -20, r: 20, o: 0.9 }} to={{ x: 42, y: -20, r: 20, o: 0.9 }} size={16} float />
          <Fly id="trex" from={{ x: -34, y: 24, r: 10, o: 0.9 }} to={{ x: -34, y: 24, r: 10, o: 0.9 }} size={16} float />
          <Fly id="spinner-ball" from={{ x: 36, y: 26, r: -15, o: 0.9 }} to={{ x: 36, y: 26, r: -15, o: 0.9 }} size={15} float />
        </>
      )}
      <div className="final__copy">
        <h2>{COPY.final.title}</h2>
        <p>{COPY.final.sub}</p>
        <CtaBtn>{COPY.final.cta}</CtaBtn>
        <small className="micro">{COPY.slogan}</small>
      </div>
    </div>
  );
}

export function Final() {
  return (
    <Scene id="final" height="130vh" staticAt={1} className="scene--blue final">
      <FinalInner />
    </Scene>
  );
}

export function Footer() {
  const { profile } = useInstagram();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const y = useTransform(scrollYProgress, [0, 1], [30, 0]);
  return (
    <footer className="footer" ref={ref}>
      <motion.div className="wrap footer__in" style={{ y }}>
        <img className="footer__logo" src="/assets/brand/logo-white-sm.webp" alt="ClickToys" width="480" height="150" loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.display = "none")} />
        <p>{COPY.footer}</p>
        <p>
          <a href={profile} target="_blank" rel="noopener noreferrer">
            Instagram {INSTAGRAM_HANDLE}
          </a>
        </p>
        <p className="footer__note">{COPY.footerNote}</p>
      </motion.div>
    </footer>
  );
}
