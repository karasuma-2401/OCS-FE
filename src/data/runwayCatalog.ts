export interface RunwayVariant {
  id: number;
  a: boolean;
  o: string[];
}

export interface RunwayCatalogItem {
  id: string;
  name: string;
  vendor: string;
  type: string;
  price: number;
  image: string;
  thumbWidth: number;
  thumbHeight: number;
  sheetWidth: number;
  sheetHeight: number;
  optionName: string;
  sizes: string[];
  variants: RunwayVariant[];
  url: string;
}

export interface RunwayPin {
  n: number;
  productId: string;
  left: number;
  top: number;
}

export interface RunwayLook {
  index: number;
  key: string;
  name: string;
  description: string;
  image640: string;
  image1080: string;
  products: string[];
  tagOnIndex?: number;
  tagText?: string;
  pins: RunwayPin[];
}

export const RUNWAY_ASSET_BASE = 'https://reel-ref-try-the-look.vercel.app/assets';

export const RUNWAY_ITEMS: RunwayCatalogItem[] = [
  {
    id: 'tatum-5-orbit-copy',
    name: 'Air Jordan 12 Retro',
    vendor: 'Nikey | Password: 1',
    type: 'From the original lookbook',
    price: 149,
    image: `${RUNWAY_ASSET_BASE}/source-tatum-5-orbit-copy.webp`,
    thumbWidth: 400,
    thumbHeight: 400,
    sheetWidth: 160,
    sheetHeight: 160,
    optionName: 'Shoe size',
    sizes: ['40', '41', '42', '43', '44', '45', '46'],
    variants: [
      { id: 57015167025457, a: true, o: ['40'] },
      { id: 57015167058225, a: true, o: ['41'] },
      { id: 57015167090993, a: true, o: ['42'] },
      { id: 57015167123761, a: true, o: ['43'] },
      { id: 57015167156529, a: true, o: ['44'] },
      { id: 57015167189297, a: true, o: ['45'] },
      { id: 57015167222065, a: true, o: ['46'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit-copy',
  },
  {
    id: 'tshirt',
    name: 'Tshirt',
    vendor: 'Nike',
    type: 'From the original lookbook',
    price: 199,
    image: `${RUNWAY_ASSET_BASE}/source-tshirt.webp`,
    thumbWidth: 400,
    thumbHeight: 563,
    sheetWidth: 160,
    sheetHeight: 225,
    optionName: 'Size',
    sizes: ['S', 'L', 'M', 'XL'],
    variants: [
      { id: 56835911582001, a: true, o: ['S'] },
      { id: 56835911614769, a: true, o: ['L'] },
      { id: 56835911647537, a: true, o: ['M'] },
      { id: 56835911680305, a: true, o: ['XL'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/tshirt',
  },
  {
    id: 'sweatshirt',
    name: 'Sweatshirt',
    vendor: 'Nike',
    type: 'From the original lookbook',
    price: 199,
    image: `${RUNWAY_ASSET_BASE}/source-sweatshirt.webp`,
    thumbWidth: 400,
    thumbHeight: 581,
    sheetWidth: 160,
    sheetHeight: 232,
    optionName: 'Size',
    sizes: ['S', 'L', 'M', 'XL'],
    variants: [
      { id: 56835806396721, a: true, o: ['S'] },
      { id: 56835806429489, a: true, o: ['L'] },
      { id: 56835806462257, a: true, o: ['M'] },
      { id: 56835806495025, a: true, o: ['XL'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt',
  },
  {
    id: 'tatum-5-orbit',
    name: 'Tatum 5 Orbit',
    vendor: 'Nikey | Password: 1',
    type: 'From the original lookbook',
    price: 149,
    image: `${RUNWAY_ASSET_BASE}/source-tatum-5-orbit.webp`,
    thumbWidth: 400,
    thumbHeight: 400,
    sheetWidth: 160,
    sheetHeight: 160,
    optionName: 'Shoe size',
    sizes: ['40', '41', '42', '43', '44', '45', '46'],
    variants: [
      { id: 57015166730545, a: true, o: ['40'] },
      { id: 57015166763313, a: true, o: ['41'] },
      { id: 57015166796081, a: true, o: ['42'] },
      { id: 57015166828849, a: true, o: ['43'] },
      { id: 57015166861617, a: true, o: ['44'] },
      { id: 57015166894385, a: true, o: ['45'] },
      { id: 57015166927153, a: true, o: ['46'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit',
  },
  {
    id: 'hoodie-black',
    name: 'Hoodie Black',
    vendor: 'Nike',
    type: 'From the original lookbook',
    price: 199,
    image: `${RUNWAY_ASSET_BASE}/source-hoodie-black.webp`,
    thumbWidth: 400,
    thumbHeight: 536,
    sheetWidth: 160,
    sheetHeight: 214,
    optionName: 'Size',
    sizes: ['S', 'L', 'M', 'XL'],
    variants: [
      { id: 56836251681073, a: true, o: ['S'] },
      { id: 56836251713841, a: true, o: ['L'] },
      { id: 56836251746609, a: true, o: ['M'] },
      { id: 56836251779377, a: true, o: ['XL'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/hoodie-black',
  },
  {
    id: 'sweatshirt-plus',
    name: 'Sweatshirt Plus',
    vendor: 'Nike',
    type: 'From the original lookbook',
    price: 199,
    image: `${RUNWAY_ASSET_BASE}/source-sweatshirt-plus.webp`,
    thumbWidth: 400,
    thumbHeight: 610,
    sheetWidth: 160,
    sheetHeight: 244,
    optionName: 'Size',
    sizes: ['S', 'L', 'M', 'XL'],
    variants: [
      { id: 56836143743281, a: true, o: ['S'] },
      { id: 56836143776049, a: true, o: ['L'] },
      { id: 56836143808817, a: true, o: ['M'] },
      { id: 56836143841585, a: true, o: ['XL'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt-plus',
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    vendor: 'Nike',
    type: 'From the original lookbook',
    price: 199,
    image: `${RUNWAY_ASSET_BASE}/source-hoodie.webp`,
    thumbWidth: 400,
    thumbHeight: 555,
    sheetWidth: 160,
    sheetHeight: 222,
    optionName: 'Size',
    sizes: ['S', 'L', 'M', 'XL'],
    variants: [
      { id: 56836002185521, a: true, o: ['S'] },
      { id: 56836002218289, a: true, o: ['L'] },
      { id: 56836002251057, a: true, o: ['M'] },
      { id: 56836002283825, a: true, o: ['XL'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/hoodie',
  },
  {
    id: 'air-jordan-12-retro-copy',
    name: 'Luka 5',
    vendor: 'Nikey | Password: 1',
    type: 'From the original lookbook',
    price: 149,
    image: `${RUNWAY_ASSET_BASE}/source-air-jordan-12-retro-copy.webp`,
    thumbWidth: 400,
    thumbHeight: 400,
    sheetWidth: 160,
    sheetHeight: 160,
    optionName: 'Shoe size',
    sizes: ['40', '41', '42', '43', '44', '45', '46'],
    variants: [
      { id: 57015176364337, a: true, o: ['40'] },
      { id: 57015176397105, a: true, o: ['41'] },
      { id: 57015176429873, a: true, o: ['42'] },
      { id: 57015176462641, a: true, o: ['43'] },
      { id: 57015176495409, a: true, o: ['44'] },
      { id: 57015176528177, a: true, o: ['45'] },
      { id: 57015176560945, a: true, o: ['46'] },
    ],
    url: 'https://nike-makknzjs.myshopify.com/products/air-jordan-12-retro-copy',
  },
];

export const RUNWAY_ITEMS_BY_ID = Object.fromEntries(
  RUNWAY_ITEMS.map((item) => [item.id, item])
) as Record<string, RunwayCatalogItem>;

export const RUNWAY_LOOKS: RunwayLook[] = [
  {
    index: 0,
    key: 'bndthK',
    name: 'The City Edit',
    description: 'A charcoal knit and easy denim.',
    image640: `${RUNWAY_ASSET_BASE}/model-1-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-1.webp`,
    products: ['tatum-5-orbit-copy', 'tshirt', 'sweatshirt'],
    pins: [
      { n: 1, productId: 'tatum-5-orbit-copy', left: 47, top: 27 },
      { n: 2, productId: 'tshirt', left: 48, top: 58 },
      { n: 3, productId: 'sweatshirt', left: 45, top: 96 },
    ],
  },
  {
    index: 1,
    key: 'XckgG6',
    name: 'Gallery Opening',
    description: 'A clean white tee and relaxed denim.',
    image640: `${RUNWAY_ASSET_BASE}/model-5-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-5.webp`,
    products: ['tatum-5-orbit', 'hoodie-black', 'tshirt'],
    tagOnIndex: 1,
    tagText: 'New',
    pins: [
      { n: 1, productId: 'tatum-5-orbit', left: 50, top: 28 },
      { n: 2, productId: 'hoodie-black', left: 48, top: 58 },
      { n: 3, productId: 'tshirt', left: 45, top: 88 },
    ],
  },
  {
    index: 2,
    key: 'rLfAhC',
    name: 'Gallery Opening',
    description: 'Olive knitwear. A grounded palette.',
    image640: `${RUNWAY_ASSET_BASE}/model-4-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-4.webp`,
    products: ['sweatshirt-plus', 'tatum-5-orbit', 'tshirt'],
    tagOnIndex: 1,
    tagText: 'New',
    pins: [
      { n: 1, productId: 'sweatshirt-plus', left: 50, top: 28 },
      { n: 2, productId: 'tatum-5-orbit', left: 48, top: 58 },
      { n: 3, productId: 'tshirt', left: 45, top: 88 },
    ],
  },
  {
    index: 3,
    key: 'FKg67q',
    name: 'Studio Day',
    description: 'Black, white and laid-back denim.',
    image640: `${RUNWAY_ASSET_BASE}/model-6-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-6.webp`,
    products: ['hoodie-black', 'tatum-5-orbit-copy', 'tshirt'],
    pins: [
      { n: 1, productId: 'hoodie-black', left: 50, top: 28 },
      { n: 2, productId: 'tatum-5-orbit-copy', left: 48, top: 58 },
      { n: 3, productId: 'tshirt', left: 45, top: 88 },
    ],
  },
  {
    index: 4,
    key: '8KREEE',
    name: 'Studio Day',
    description: 'Burgundy layers. A tailored perspective.',
    image640: `${RUNWAY_ASSET_BASE}/model-3-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-3.webp`,
    products: ['sweatshirt', 'tatum-5-orbit', 'tshirt'],
    pins: [
      { n: 1, productId: 'sweatshirt', left: 50, top: 28 },
      { n: 2, productId: 'tatum-5-orbit', left: 48, top: 58 },
      { n: 3, productId: 'tshirt', left: 45, top: 88 },
    ],
  },
  {
    index: 5,
    key: 'N3bfm9',
    name: 'Studio Day',
    description: 'A grey crew and your favourite denim.',
    image640: `${RUNWAY_ASSET_BASE}/model-2-640.webp`,
    image1080: `${RUNWAY_ASSET_BASE}/original-look-2.webp`,
    products: ['hoodie', 'air-jordan-12-retro-copy', 'tshirt'],
    pins: [
      { n: 1, productId: 'hoodie', left: 50, top: 28 },
      { n: 2, productId: 'air-jordan-12-retro-copy', left: 48, top: 58 },
      { n: 3, productId: 'tshirt', left: 45, top: 88 },
    ],
  },
];

export const RUNWAY_CATALOG_JSON = {
  source: 'https://nike-makknzjs.myshopify.com/pages/runway',
  looks: RUNWAY_LOOKS.map((look) => ({
    name: look.name,
    description: look.description,
    image: look.image640,
    products: look.products,
  })),
  items: RUNWAY_ITEMS.map((item) => ({
    id: item.id,
    name: item.name,
    type: item.type,
    price: item.price,
    image: item.image,
    sizes: item.sizes,
    variants: item.variants,
    url: item.url,
  })),
};
