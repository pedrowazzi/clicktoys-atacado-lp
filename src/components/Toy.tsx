import { useEffect, useState } from "react";
import { findProductPhoto, genUrl, optUrl } from "../lib/assets";

const BLOBS = ["#3B8BFF", "#FFD23F", "#7FB2FF", "#0050C8"];

type Props = {
  id: string; // ex: "gear-sphere"
  alt?: string;
  className?: string;
  eager?: boolean;
  /** arquivo gen diferente de toy-<id>.png (ex: "box-burst.webp") */
  file?: string;
  /** o que mostrar caso tudo falhe: "blob" (padrão) ou "none" */
  fallback?: "blob" | "none";
};

/** Candidatos em ordem: WebP otimizado (assets/opt, ~60KB) -> PNG original (assets/gen, 1-2MB). */
function candidates(id: string, file?: string): string[] {
  const name = file ?? `toy-${id}.png`;
  if (/\.png$/i.test(name)) return [optUrl(name.replace(/\.png$/i, ".webp")), genUrl(name)];
  return [optUrl(name), genUrl(name)];
}

/** srcset 384w/640w só para os arquivos que têm a variante -384 (toy-*.png e box-burst); 640w é o fallback seguro. */
function srcSetFor(name: string): string | undefined {
  if (!/^(toy-.+\.png|box-burst\.webp)$/i.test(name)) return undefined;
  const base = optUrl(name.replace(/\.(png|webp)$/i, ""));
  return `${base}-384.webp 384w, ${base}.webp 640w`;
}

/** Imagem com cadeia de fallback: opt/*.webp -> gen/*.png -> foto real do produto -> forma CSS. */
export function Toy({ id, alt = "", className = "", eager, file, fallback }: Props) {
  const [srcs, setSrcs] = useState(() => candidates(id, file));
  const [i, setI] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrcs(candidates(id, file));
    setI(0);
    setPhoto(null);
    setFailed(false);
  }, [id, file]);

  const fileName = file ?? `toy-${id}.png`;
  const onError = async () => {
    if (photo) return setFailed(true);
    if (i + 1 < srcs.length) return setI(i + 1);
    // tenta a foto real do produto também quando o arquivo gen customizado (ex: box-burst.webp) não existe
    const p = await findProductPhoto(id);
    if (p) setPhoto(p);
    else setFailed(true);
  };

  if (failed) {
    if ((fallback ?? (file ? "none" : "blob")) === "none") return null;
    const b = Math.abs([...id].reduce((s, c) => s + c.charCodeAt(0), 0)) % BLOBS.length;
    return (
      <span
        className={`toy toy--blob ${className}`}
        style={{ background: `radial-gradient(circle at 30% 30%, #fff8, ${BLOBS[b]} 60%)` }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      className={`toy ${photo ? "toy--photo" : ""} ${className}`}
      src={photo ?? srcs[i]}
      srcSet={!photo && i === 0 ? srcSetFor(fileName) : undefined}
      sizes={!photo && i === 0 ? "(max-width: 720px) 150px, 640px" : undefined}
      width={photo ? undefined : 640}
      height={photo ? undefined : 640}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      onError={onError}
    />
  );
}
