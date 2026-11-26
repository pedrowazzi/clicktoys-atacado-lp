# ClickToys Atacado — Landing page imersiva

Landing page de captação de lojistas para o atacado da ClickToys (brinquedos sensoriais feitos em 3D em União da Vitória - PR).

- React 19 + TypeScript + Vite
- Animações com scroll: `motion` (framer-motion) + `lenis`
- Pop-up gamificado de captura de lead → WhatsApp com mensagem pré-preenchida + Meta Pixel (`Lead`)

## Rodar localmente

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
```

## Estrutura

- `src/components/` — seções (Hero, Scenes, Sections1-3, LeadModal…) e CSS por seção
- `src/data/content.ts` — textos, tabela de produtos e preços
- `src/lib/` — carregamento de assets e lógica do lead
- `public/assets/` — logos, fotos de produto, imagens geradas, vídeo e thumbs do Instagram
