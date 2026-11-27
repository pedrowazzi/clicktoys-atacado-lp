# Como editar e publicar a LP do Atacado

Site no ar: https://atacado.clicktoysoficial.com
Repositório: https://github.com/pedrowazzi/clicktoys-atacado-lp

**Regra de ouro:** tudo que entra na branch `main` vai para o ar sozinho na Vercel em ~1–2 minutos. Teste antes de enviar.

## 1. Primeira vez (no seu computador)

Precisa de [Node.js 20+](https://nodejs.org) e [Git](https://git-scm.com).

```bash
git config --global core.longpaths true   # só no Windows (um arquivo tem nome longo)
git clone https://github.com/pedrowazzi/clicktoys-atacado-lp.git
cd clicktoys-atacado-lp
npm install
```

## 2. Editar e ver na hora

```bash
npm run dev        # abre em http://localhost:5173
```

Onde mexer:

| O que | Arquivo |
|---|---|
| Textos, preços, tabela de produtos, FAQ, mensagem do WhatsApp | `src/data/content.ts` |
| Seções (topo, preço, Kit, galeria, vídeos, formulário…) | `src/components/` |
| Pop-up de cadastro (passos, envio para o WhatsApp) | `src/components/LeadModal.tsx`, `src/lib/lead.ts` |
| Imagens, vídeo, logos | `public/assets/` (prefira `.webp` leve, até ~200 KB) |

Não mude o formato da mensagem do WhatsApp nem o número `5542988667812` sem combinar com o time.

## 3. Conferir antes de publicar

```bash
npm run build      # precisa terminar sem erro
```

Abra também no celular (ou no modo celular do navegador, F12 → ícone de celular) e confira: topo, pop-up, formulário e que nada fica cortado em telas pequenas.

## 4. Publicar

```bash
git add -A
git commit -m "Descreva o que mudou"
git push
```

Pronto — a Vercel publica sozinha. Acompanhe em https://vercel.com/clicktoys/clicktoys-atacado/deployments (pedir acesso ao dono da conta, se precisar).

Quer revisar antes de ir para o ar? Trabalhe numa branch (`git checkout -b minha-mudanca`, `git push -u origin minha-mudanca`): a Vercel gera um link de prévia só para ela, e depois você junta na `main` pelo GitHub (Pull Request).

## 5. Deu errado?

Na Vercel, em **Deployments**, escolha a última versão boa → **⋯ → Promote to Production** (ou peça para quem tem acesso). Ou desfaça no Git: `git revert HEAD && git push`.

## Integração com o Sistema Bioma

Os leads também podem ir para o Sistema Bioma: veja `docs/SISTEMA-BIOMA-ABA-ATACADO.md`. Ela só liga quando as variáveis `VITE_LEADS_ENDPOINT` e `VITE_LEADS_KEY` forem configuradas na Vercel (Settings → Environment Variables).
