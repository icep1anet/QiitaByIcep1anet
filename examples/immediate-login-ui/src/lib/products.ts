export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  /** 商品画像の代わりに使うアイコンと背景色 */
  icon: "coffee" | "headphones" | "backpack" | "watch" | "lamp" | "book" | "shirt" | "keyboard";
  tone: string;
};

/** モック用の商品データ。実在の商品ではない */
export const products: Product[] = [
  {
    id: "drip-coffee-set",
    name: "ドリップコーヒーセット",
    price: 3480,
    category: "キッチン",
    description: "ドリッパー、サーバー、ペーパーフィルター40枚のセット。1〜2杯用。",
    icon: "coffee",
    tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  {
    id: "wireless-headphones",
    name: "ワイヤレスヘッドホン",
    price: 12800,
    category: "オーディオ",
    description: "ノイズキャンセリング対応。連続再生30時間、折りたたみ式。",
    icon: "headphones",
    tone: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  },
  {
    id: "daypack-20l",
    name: "デイパック 20L",
    price: 8900,
    category: "バッグ",
    description: "撥水生地の通勤用リュック。16インチまでのノートPCが入る。",
    icon: "backpack",
    tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  {
    id: "field-watch",
    name: "フィールドウォッチ",
    price: 19800,
    category: "時計",
    description: "38mmケースのクオーツ時計。10気圧防水、ナイロンベルト。",
    icon: "watch",
    tone: "bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200",
  },
  {
    id: "desk-lamp",
    name: "デスクライト",
    price: 5400,
    category: "インテリア",
    description: "調光5段階、色温度3段階。USB Type-C給電。",
    icon: "lamp",
    tone: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200",
  },
  {
    id: "grid-notebook",
    name: "方眼ノート 3冊セット",
    price: 1200,
    category: "文具",
    description: "A5サイズ、5mm方眼、80ページ。万年筆でも裏抜けしにくい紙。",
    icon: "book",
    tone: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  },
  {
    id: "heavy-tee",
    name: "ヘビーウェイトTシャツ",
    price: 3900,
    category: "ウェア",
    description: "7.1オンスの厚手コットン。洗濯しても首元がよれにくい。",
    icon: "shirt",
    tone: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
  },
  {
    id: "compact-keyboard",
    name: "コンパクトキーボード",
    price: 14300,
    category: "PC周辺機器",
    description: "65%レイアウトのメカニカルキーボード。Bluetoothで3台まで切り替え。",
    icon: "keyboard",
    tone: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  },
];

export function findProduct(id: string): Product | undefined {
  return products.find((product) => product.id === id);
}

const yen = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" });

export function formatPrice(value: number): string {
  return yen.format(value);
}
