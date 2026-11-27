// Todo o copy e dados da LP. Fonte: brief + LP atual (atacado.clicktoysoficial.com).

// Número oficial (também lido de /assets/brand/brand.json -> whatsapp.number em runtime).
export const WHATSAPP_NUMBER = "5542988667812";
export const WA_TEMPLATE =
  "Olá! Quero receber o catálogo de atacado da Clicktoys.\n\nNome: {nome}\nCidade: {cidade}/{uf}\nPerfil: {perfil}\nInteresse: {interesse}\nWhatsApp: {whats}";

export const INSTAGRAM_URL = "https://www.instagram.com/clicktoys.oficial/";
export const INSTAGRAM_HANDLE = "@clicktoys.oficial";

export const MIN_PECAS = 30;
export const MIN_VALOR = 1000;
export const FRETE_GRATIS = 2000;

export type Product = {
  id: string; // chave do recorte: /assets/gen/toy-<id>.png
  name: string;
  keywords: string[]; // para achar a foto real em products.json
  atacado: number;
  revenda: number;
  margem: number; // %
  kit?: boolean;
};

const AV = 22.9;
const m = (rev: number, cost = AV) => Math.round(((rev - cost) / rev) * 100);

export const PRODUCTS: Product[] = [
  { id: "kit", name: "Kit Top 4", keywords: ["kit top 4"], atacado: 74.9, revenda: 159.9, margem: m(159.9, 74.9), kit: true },
  { id: "gear-sphere", name: "Esfera de engrenagem", keywords: ["engrenagem"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "star10", name: "Estrela 10 pontas", keywords: ["10 pontas", "estrela 10"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "star-sensory", name: "Estrela sensorial", keywords: ["estrela feliz", "estrela sensorial"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "dragon-egg", name: "Ovo do dragão articulado", keywords: ["ovo"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "octopus", name: "Polvo articulado", keywords: ["polvo"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "trex", name: "T-Rex articulado", keywords: ["rex"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "infinity-cube", name: "Cubo infinito", keywords: ["cubo infinito"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "origami-cube", name: "Cubo origami", keywords: ["origami"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "crazy-cube", name: "Cubo maluco", keywords: ["maluco"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "spinner-ball", name: "Spinner ball", keywords: ["spinner"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "magic-wand", name: "Varinha mágica giratória", keywords: ["varinha"], atacado: AV, revenda: 39.9, margem: m(39.9) },
  { id: "dragon", name: "Dragão articulado", keywords: ["dragão", "dragao"], atacado: 49.9, revenda: 109.9, margem: 55 },
];

export const LOOSE = PRODUCTS.filter((p) => !p.kit);
export const AVG_COST = LOOSE.reduce((s, p) => s + p.atacado, 0) / LOOSE.length;
export const AVG_REV = LOOSE.reduce((s, p) => s + p.revenda, 0) / LOOSE.length;
export const AVG_MARGIN = (AVG_REV - AVG_COST) / AVG_REV;

export const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const COPY = {
  brand: "ClickToys Atacado",
  headerCta: "Catálogo no WhatsApp",
  hero: {
    eyebrow: "Atacado de fidgets para lojistas",
    title: "Brinquedo que se vende sozinho.",
    titleAccent: "Até 55% de margem na sua prateleira.",
    sub: "Feitos em 3D pela própria ClickToys, direto da nossa fábrica: preço de atacado sem intermediário. Brinquedos que viralizam em vídeo e saem do balcão por impulso.",
    cta: "Quero o catálogo de atacado no WhatsApp",
    micro: "Sem compromisso. Você recebe a tabela completa no WhatsApp.",
    chips: ["Mínimo R$ 1.000", "Frete grátis acima de R$ 2.000", "Margem 43–55%"],
    scroll: "Role para ver a mágica",
  },
  price: {
    title: "Compre por R$ 22,90, venda por R$ 39,90",
    sub: "A conta fecha no primeiro giro de prateleira.",
    buy: "Você compra por",
    sell: "Você vende por",
    profit: "Lucro por peça",
    cta: "Quero esses preços de atacado",
  },
  kit: {
    title: "Kit Top 4: os 4 campeões numa caixa só",
    sub: "Esfera de engrenagem, estrela 10 pontas, estrela sensorial e ovo do dragão. Entra no seu pedido mínimo de R$ 1.000.",
    buy: "Você paga",
    sell: "Revende por",
    margin: "53% de margem",
    cta: "Quero o Kit Top 4",
  },
  calc: {
    title: "Quanto sua loja pode lucrar?",
    sub: "Mova o controle e veja uma estimativa com a margem média da nossa tabela.",
    label: "Investimento inicial",
    pieces: "Peças (aprox.)",
    revenue: "Faturamento estimado",
    profit: "Lucro estimado",
    disclaimer:
      "Estimativa ilustrativa, calculada com os preços médios de atacado e revenda sugerida da tabela. O resultado real depende do preço praticado e do giro da sua loja.",
    cta: "Quero começar com esse valor",
  },
  gallery: {
    title: "13 produtos. Todos com margem de verdade.",
    sub: "Role para escolher o que combina com a sua vitrine.",
    atacado: "Atacado",
    revenda: "Revenda",
    margem: "Margem",
    cta: "Quero este item",
  },
  store: {
    title: "Na sua loja, ele trabalha por você",
    sub: "Fidget é produto de olhar, pegar e levar. A prateleira vende enquanto você atende.",
    benefits: [
      { icon: "🚀", t: "Giro rápido", d: "Produto que o cliente quer testar na hora e leva junto." },
      { icon: "💸", t: "Ticket baixo", d: "Preço de impulso: decisão de compra sem pensar muito." },
      { icon: "🛒", t: "Impulso no caixa", d: "Perfeito para expor no balcão e puxar a venda extra." },
      { icon: "📱", t: "Viraliza em vídeo", d: "Movimento hipnotizante que rende conteúdo nas redes." },
    ],
    cta: "Quero abastecer minha loja",
  },
  social: {
    title: "Veja em vídeo. De verdade.",
    sub: "Estes são vídeos reais publicados no nosso Instagram. Toque para assistir.",
    placeholderTitle: "Veja os vídeos no nosso Instagram",
    placeholderSub: "Demonstrações reais dos brinquedos em movimento.",
    cta: "Ver no Instagram",
  },
  founder: {
    title: "Quem está por trás",
    tag: "Do sonho à fábrica",
    p1: "Um dos responsáveis pela ClickToys: marca com fábrica própria em 3D, time de marketing e criadores parceiros.",
    p2: "Nossos brinquedos são feitos em 3D pela própria ClickToys, com mais de 50 impressoras 3D em União da Vitória (PR). Fábrica própria significa preço de atacado direto da fábrica.",
    p3: "Feito por quem é pai: qualidade que aguenta o dia a dia e momentos satisfatórios de girar, clicar e encaixar. Atendimento direto no WhatsApp.",
    points: ["Fábrica própria em 3D", "Mais de 50 impressoras 3D", "União da Vitória (PR)", "Brinque, invente, crie."],
    cta: "Falar com o time no WhatsApp",
  },
  steps: {
    title: "Como funciona",
    items: [
      { t: "Faça o cadastro", d: "Preencha o formulário em menos de 1 minuto." },
      { t: "Receba o catálogo", d: "Você é direcionado ao WhatsApp e recebe a tabela completa de preços." },
      { t: "Faça seu pedido", d: "Pedido mínimo de R$ 1.000. Frete grátis acima de R$ 2.000." },
    ],
    cta: "Começar agora",
  },
  form: {
    title: "Receba o catálogo de atacado",
    sub: "Preencha em menos de 1 minuto e a gente abre o WhatsApp com tudo pronto para você.",
    urgency: "Lotes limitados: a produção é própria, feita em 3D no Paraná.",
    submit: "Enviar e chamar no WhatsApp",
    direct: "Prefiro falar direto no WhatsApp",
    privacy: "Usamos seus dados apenas para te atender sobre o atacado.",
  },
  faq: {
    title: "Perguntas frequentes",
    items: [
      { q: "Qual é o pedido mínimo?", a: "R$ 1.000 em compras, combinando os itens como quiser (Kit Top 4 e peças avulsas)." },
      { q: "Quanto custa o atacado?", a: "Kit Top 4 a R$ 74,90 por kit fechado e peças avulsas a partir de R$ 22,90 por unidade. Os preços de cada item estão na seção de produtos desta página, e o catálogo completo chega no seu WhatsApp." },
      { q: "Como funciona o frete?", a: "Frete grátis em pedidos acima de R$ 2.000. Abaixo disso, o valor do frete é informado no atendimento pelo WhatsApp." },
      { q: "Como recebo o catálogo?", a: "Depois do cadastro, você é direcionado ao nosso WhatsApp e recebe o catálogo com a tabela de preços completa." },
      { q: "Qual o prazo de envio?", a: "O prazo depende do seu endereço e do volume do pedido. Confirme com nosso time no WhatsApp." },
      { q: "Quais as formas de pagamento?", a: "As formas de pagamento disponíveis são passadas no atendimento. Confirme com nosso time no WhatsApp." },
      { q: "Vocês emitem nota fiscal?", a: "Confirme com nosso time no WhatsApp as condições de emissão de nota fiscal para o seu tipo de compra." },
      { q: "E se vier com defeito, como funciona a troca?", a: "Se algo chegar com problema, fale com a gente no WhatsApp. Confirme com nosso time as condições de troca." },
    ],
  },
  final: {
    title: "Sua prateleira está esperando.",
    sub: "Receba o catálogo de atacado agora e comece a vender o brinquedo que se vende sozinho.",
    cta: "Quero o catálogo de atacado no WhatsApp",
  },
  footer: "Venda exclusiva para revenda. © ClickToys Atacado.",
  footerNote: "Não indicado para menores de 3 anos (contém peças pequenas).",
  slogan: "Brinque, invente, crie.",
};

export const PERFIS = ["Lojista (loja física)", "Loja online / marketplace", "Revendedor(a)", "Outro"];
export const INTERESSES = ["Kit Top 4", "Itens soltos", "Os dois"];
export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export const MARQUEE_FALLBACK = ["Brinquedos sensoriais", "Fidgets que viralizam", "Atacado para lojistas", "Margem de 43% a 55%", "Kit Top 4"];
