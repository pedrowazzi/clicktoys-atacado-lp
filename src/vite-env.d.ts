/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Endpoint do Sistema Bioma que recebe os leads. Vazio (ou sem VITE_LEADS_KEY) = integração desligada. */
  readonly VITE_LEADS_ENDPOINT?: string;
  /** Chave PÚBLICA de ingestão: header X-Lead-Key no fetch; campo "key" do corpo no fallback sendBeacon. */
  readonly VITE_LEADS_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
