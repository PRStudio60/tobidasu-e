import type { SceneryName } from "./scenerySprites";

/**
 * おさんぽの背景の設定。at・from・to は、画面中央に来るときの camera(画面いくつ分進んだか)で表し、
 * 0 = ダンスの舞台、1〜4 = 場面1〜4。
 */
export type Rgb = readonly [number, number, number];
/** 地面の絵の左端から数えた位置ごとの濃さ [位置, 0〜1]。場面 k の画面には k〜k+1 が映る。 */
export type Stops = readonly (readonly [number, number])[];
export interface SkyKey {
  top: Rgb;
  bottom: Rgb;
}

/** from〜to の間に、gap(px)くらいの間隔で items のどれかを並べる。 */
export interface Zone {
  from: number;
  to: number;
  items: readonly SceneryName[];
  gap: number;
  scale: readonly [number, number];
}

/** 決まった場所に1つだけ置くもの。height は床からの高さ(空のものは空の高さに対する割合)。 */
export interface Landmark {
  item: SceneryName;
  at: number;
  height: number;
  scale: number;
}

export interface WalkTheme {
  /** 場面1〜4の空。間は少しずつ混ざる。 */
  sky: readonly [SkyKey, SkyKey, SkyKey, SkyKey];
  /** 地面の色を、雪の上に順に重ねる。colors は上・中・下。 */
  fields: readonly { colors: readonly [string, string, string]; stops: Stops }[];
  /** 地面の上端のもこもこ(px)。雲の上を歩くときに使う。 */
  bumps?: number;
  path?: { color: string; speck: string; stops: Stops };
  /** 道が虹の橋になる範囲。 */
  rainbowPath?: Stops;
  lakeAt?: number;
  hills: readonly SceneryName[];
  /** 空に浮かぶもの(太陽・月・雲・虹)。 */
  skyItems: readonly Landmark[];
  back: readonly Zone[];
  middle: readonly Zone[];
  landmarks: readonly Landmark[];
  front: readonly Zone[];
  /** 夜の星・暗さ・街灯が始まる位置と、なりきる位置。 */
  night?: { from: number; to: number; dim: number };
  lamps?: readonly number[];
  /** ここまで本降りで、ここでやむ。 */
  rain?: { full: number; end: number };
}

export type WalkThemeId = "classic" | "sweets" | "party" | "sky" | "rainbow" | "sunset";

const MEADOW = ["#a9d68b", "#86c07a", "#3d7f5f"] as const;
const FOREST = ["#6fae72", "#559763", "#2c6350"] as const;
const DIRT = { color: "#f3dfb2", speck: "rgba(171, 134, 82, 0.35)", stops: [[1.02, 0], [1.3, 1], [5, 1]] } as const;
const FLOWERS = ["flowerRed", "flowerYellow", "flowerWhite"] as const;
const PINES = ["pine", "pineLight", "pineDark"] as const;
const ROUND_TREES = ["tree", "treeDark"] as const;
const CLOUDS: readonly Landmark[] = [
  { item: "cloud", at: 0.9, height: 0.62, scale: 1 },
  { item: "cloud", at: 2, height: 0.76, scale: 0.8 },
  { item: "cloud", at: 2.9, height: 0.6, scale: 1.15 },
  { item: "cloud", at: 3.6, height: 0.8, scale: 0.75 },
];
const SUN: Landmark = { item: "sun", at: 1.55, height: 0.7, scale: 1 };
const MOON: Landmark = { item: "moon", at: 4.75, height: 0.66, scale: 1 };

export const WALK_THEMES: Record<WalkThemeId, WalkTheme> = {
  /** 道 → 森 → 水辺 → 夜の広場。せいかく別・AIのお話で使う。 */
  classic: {
    sky: [
      { top: [138, 206, 230], bottom: [255, 240, 205] },
      { top: [150, 212, 214], bottom: [230, 244, 205] },
      { top: [104, 170, 214], bottom: [255, 212, 172] },
      { top: [16, 40, 66], bottom: [74, 112, 148] },
    ],
    fields: [
      { colors: MEADOW, stops: [[1.05, 0], [1.5, 1], [5, 1]] },
      { colors: FOREST, stops: [[1.9, 0], [2.3, 1], [2.9, 1], [3.3, 0]] },
      { colors: ["#e2cfa4", "#cdb88c", "#6f7f78"], stops: [[4.1, 0], [4.45, 1], [5, 1]] },
    ],
    path: DIRT,
    lakeAt: 3,
    hills: ["hillTeal", "hillGreen"],
    skyItems: [SUN, MOON, ...CLOUDS],
    back: [
      { from: 1.05, to: 1.55, items: ROUND_TREES, gap: 140, scale: [0.72, 1.07] },
      { from: 1.55, to: 2.5, items: PINES, gap: 74, scale: [1.1, 1.45] },
      { from: 3.45, to: 4.9, items: ROUND_TREES, gap: 130, scale: [0.72, 1.07] },
    ],
    middle: [
      { from: 1.1, to: 1.65, items: [...FLOWERS, ...FLOWERS, "bush"], gap: 66, scale: [0.8, 1.2] },
      { from: 1.65, to: 2.5, items: ["mushroom", "bush"], gap: 66, scale: [0.8, 1.2] },
      { from: 2.55, to: 2.7, items: ["reed"], gap: 24, scale: [0.8, 1.3] },
      { from: 3.32, to: 3.47, items: ["reed"], gap: 24, scale: [0.8, 1.3] },
    ],
    landmarks: [],
    front: [{ from: 0.95, to: 4.7, items: ["grass", "grass", ...FLOWERS], gap: 120, scale: [1.3, 1.8] }],
    night: { from: 3.15, to: 3.9, dim: 0.36 },
    lamps: [3.62, 4.38],
  },

  /** りんごの実る草原 → ドーナツの丘 → クリームの野原 → おかしの町の夕方 */
  sweets: {
    sky: [
      { top: [158, 216, 236], bottom: [255, 243, 214] },
      { top: [250, 200, 208], bottom: [255, 243, 220] },
      { top: [205, 190, 236], bottom: [255, 226, 220] },
      { top: [250, 176, 128], bottom: [255, 236, 186] },
    ],
    fields: [
      { colors: ["#b7dc86", "#94c873", "#5b9a5a"], stops: [[1.05, 0], [1.5, 1], [5, 1]] },
      { colors: ["#ffd3dc", "#f7b3c2", "#c46f86"], stops: [[1.55, 0], [2, 1], [5, 1]] },
      { colors: ["#fff4df", "#f8dfbd", "#c99a6c"], stops: [[2.55, 0], [3, 1], [5, 1]] },
      { colors: ["#c98a55", "#a9693d", "#6b3d25"], stops: [[3.5, 0], [4, 1], [5, 1]] },
    ],
    path: { color: "#e3b070", speck: "rgba(94, 52, 25, 0.75)", stops: [[1.02, 0], [1.3, 1], [5, 1]] },
    hills: ["hillPudding", "hillStrawberry", "hillMint"],
    skyItems: [
      SUN,
      { item: "cloudPink", at: 1.9, height: 0.64, scale: 1.1 },
      { item: "cloud", at: 0.9, height: 0.6, scale: 1 },
      { item: "cloudPink", at: 2.9, height: 0.74, scale: 0.9 },
      { item: "cloudPink", at: 3.8, height: 0.62, scale: 1.2 },
      { item: "sun", at: 4.8, height: 0.42, scale: 1.7 },
    ],
    back: [
      { from: 1.05, to: 1.6, items: ["appleTree"], gap: 125, scale: [0.95, 1.2] },
      { from: 1.65, to: 2.25, items: ["lollipopRed", "lollipopMint", "lollipopYellow"], gap: 96, scale: [0.8, 1.15] },
      // 場面3は「おかしの きより おおきいよ」なので、木を低くする
      { from: 2.3, to: 3.7, items: ["lollipopRed", "lollipopMint", "lollipopYellow"], gap: 70, scale: [0.45, 0.6] },
      { from: 3.78, to: 4.9, items: ["sweetHouse", "lollipopRed", "lollipopYellow"], gap: 135, scale: [0.85, 1.05] },
    ],
    middle: [
      { from: 1.1, to: 1.6, items: [...FLOWERS, "bush"], gap: 60, scale: [0.8, 1.2] },
      { from: 1.7, to: 4.9, items: ["cupcake", "candyCane", "cupcakeMint", "cookie"], gap: 95, scale: [0.75, 1.05] },
    ],
    landmarks: [],
    front: [
      { from: 0.95, to: 1.6, items: ["grass", ...FLOWERS], gap: 110, scale: [1.3, 1.7] },
      { from: 1.7, to: 4.7, items: ["candy", "cookie", "candyMint"], gap: 135, scale: [1.1, 1.5] },
    ],
  },

  /** 花畑 → 旗のさがる森 → 睡蓮の池 → ステージのある、暮れかけの広場 */
  party: {
    sky: [
      { top: [96, 190, 232], bottom: [226, 246, 226] },
      { top: [112, 204, 210], bottom: [250, 246, 196] },
      { top: [128, 160, 226], bottom: [255, 214, 214] },
      { top: [66, 48, 118], bottom: [236, 122, 134] },
    ],
    fields: [
      { colors: ["#b4e08a", "#8fcf74", "#3f8f5c"], stops: [[1.05, 0], [1.5, 1], [5, 1]] },
      { colors: ["#86c77c", "#66ad6c", "#2f7458"], stops: [[1.8, 0], [2.2, 1], [2.8, 1], [3.2, 0]] },
      { colors: ["#f3b9a0", "#dc8f86", "#7c4a78"], stops: [[3.75, 0], [4.15, 1], [5, 1]] },
    ],
    path: { color: "#ffe7ad", speck: "rgba(226, 120, 96, 0.5)", stops: [[1.02, 0], [1.3, 1], [5, 1]] },
    lakeAt: 3,
    hills: ["hillGreen", "hillLavender"],
    skyItems: [
      SUN,
      { item: "balloonRed", at: 1.95, height: 0.6, scale: 0.8 },
      { item: "balloonYellow", at: 2.55, height: 0.72, scale: 0.65 },
      { item: "balloonMint", at: 3.35, height: 0.58, scale: 0.8 },
      ...CLOUDS,
    ],
    back: [
      { from: 1.05, to: 1.6, items: ["treePink", "tree"], gap: 125, scale: [0.8, 1.05] },
      { from: 1.65, to: 2.6, items: ["pineLight", "treePink", "treeOrange", "tree"], gap: 78, scale: [0.95, 1.3] },
      { from: 3.4, to: 3.62, items: ["treePink", "treeOrange"], gap: 90, scale: [0.8, 1.05] },
      { from: 4.45, to: 4.95, items: ["treePink", "treeOrange"], gap: 90, scale: [0.8, 1.05] },
    ],
    middle: [
      { from: 1.08, to: 2.5, items: [...FLOWERS, "flowerPink", "tulip"], gap: 32, scale: [0.8, 1.3] },
      { from: 3.35, to: 3.6, items: ["tulip", "flowerPink"], gap: 32, scale: [0.9, 1.3] },
    ],
    landmarks: [
      { item: "bunting", at: 1.5, height: 178, scale: 1 },
      { item: "bunting", at: 2.5, height: 190, scale: 1 },
      { item: "stage", at: 4, height: 24, scale: 1 },
    ],
    front: [{ from: 0.95, to: 4.7, items: ["grass", "tulip", "flowerPink", ...FLOWERS], gap: 100, scale: [1.3, 1.8] }],
    night: { from: 3.3, to: 3.95, dim: 0.1 },
    lamps: [3.6, 4.4],
  },

  /** 丘 → 雲の上 → 夕焼けの雲 → 星空の雲 */
  sky: {
    sky: [
      { top: [92, 180, 236], bottom: [214, 242, 250] },
      { top: [70, 158, 232], bottom: [196, 232, 252] },
      { top: [122, 98, 178], bottom: [255, 176, 134] },
      { top: [14, 20, 62], bottom: [86, 82, 158] },
    ],
    fields: [
      { colors: MEADOW, stops: [[1.05, 0], [1.4, 1], [1.7, 1], [2, 0], [5, 0]] },
      { colors: ["#ffffff", "#e3f1fb", "#a9cdea"], stops: [[1.65, 0], [2, 1], [5, 1]] },
      { colors: ["#fff0e2", "#f9cdc2", "#b98bb4"], stops: [[2.55, 0], [3, 1], [5, 1]] },
      { colors: ["#cfd2f6", "#9ea3dc", "#4a4f96"], stops: [[3.5, 0], [4, 1], [5, 1]] },
    ],
    bumps: 26,
    path: { ...DIRT, stops: [[1.02, 0], [1.3, 1], [1.5, 1], [1.85, 0], [5, 0]] },
    hills: ["hillCloud"],
    skyItems: [
      SUN,
      { item: "rainbow", at: 1.5, height: 0.05, scale: 0.5 },
      { item: "balloonRed", at: 2.1, height: 0.72, scale: 0.6 },
      { item: "balloonYellow", at: 3.4, height: 0.74, scale: 0.7 },
      { item: "moon", at: 4.75, height: 0.6, scale: 1.7 },
      ...CLOUDS,
    ],
    back: [
      { from: 1.05, to: 1.5, items: ROUND_TREES, gap: 120, scale: [0.72, 1] },
      { from: 1.75, to: 4.9, items: ["cloud", "cloudSmall"], gap: 120, scale: [0.8, 1.5] },
    ],
    middle: [
      { from: 1.1, to: 1.5, items: FLOWERS, gap: 50, scale: [0.8, 1.2] },
      // 場面3で「いちばんぼし」をつかまえるまで、ほかの星は出さない
      { from: 2.1, to: 3.5, items: ["cloudSmall"], gap: 125, scale: [0.8, 1.15] },
      { from: 3.6, to: 4.9, items: ["starOnStick", "cloudSmall"], gap: 125, scale: [0.8, 1.15] },
    ],
    landmarks: [],
    front: [
      { from: 0.95, to: 1.5, items: ["grass", ...FLOWERS], gap: 110, scale: [1.3, 1.7] },
      { from: 1.7, to: 4.7, items: ["cloudSmall", "cloud"], gap: 190, scale: [1, 1.5] },
    ],
    night: { from: 3.2, to: 3.9, dim: 0 },
  },

  /** 雨の道 → あじさいの庭 → 虹の橋 → 花畑 */
  rainbow: {
    sky: [
      { top: [104, 130, 156], bottom: [186, 206, 212] },
      { top: [142, 192, 216], bottom: [240, 240, 214] },
      { top: [92, 184, 238], bottom: [222, 246, 250] },
      { top: [98, 196, 240], bottom: [255, 240, 214] },
    ],
    fields: [
      { colors: ["#8fbf96", "#6ba585", "#356c66"], stops: [[1.05, 0], [1.5, 1], [2.2, 1], [2.7, 0], [5, 0]] },
      { colors: ["#c2e594", "#98d27c", "#4b9a63"], stops: [[2.1, 0], [2.6, 1], [5, 1]] },
    ],
    path: DIRT,
    rainbowPath: [[2.7, 0], [3, 1], [3.95, 1], [4.25, 0]],
    lakeAt: 3,
    hills: ["hillTeal", "hillGreen"],
    skyItems: [
      { item: "cloudGray", at: 0.75, height: 0.66, scale: 1.3 },
      { item: "cloudGray", at: 1.45, height: 0.78, scale: 1.5 },
      { item: "cloudGray", at: 1.9, height: 0.62, scale: 1 },
      { item: "sun", at: 2.95, height: 0.76, scale: 1 },
      { item: "rainbow", at: 4, height: 0.14, scale: 0.8 },
      { item: "cloud", at: 3.9, height: 0.7, scale: 1 },
      { item: "cloud", at: 4.7, height: 0.6, scale: 1 },
    ],
    back: [
      { from: 1.05, to: 2.6, items: ROUND_TREES, gap: 120, scale: [0.72, 1.07] },
      { from: 3.45, to: 4.9, items: ["treePink", "tree"], gap: 110, scale: [0.75, 1.05] },
    ],
    middle: [
      { from: 1.35, to: 2.5, items: ["hydrangeaBlue", "hydrangeaPink", "bush"], gap: 62, scale: [0.85, 1.2] },
      { from: 3.45, to: 4.9, items: [...FLOWERS, "tulip", "flowerPink"], gap: 24, scale: [0.85, 1.4] },
    ],
    landmarks: [
      { item: "puddle", at: 0.95, height: -20, scale: 1 },
      { item: "puddle", at: 1.4, height: -4, scale: 0.7 },
      { item: "puddle", at: 1.85, height: -20, scale: 0.6 },
    ],
    front: [
      { from: 0.95, to: 2.5, items: ["grass", "grass", "hydrangeaBlue"], gap: 125, scale: [1.2, 1.6] },
      { from: 3.4, to: 4.7, items: ["tulip", "flowerPink", ...FLOWERS], gap: 62, scale: [1.3, 1.8] },
    ],
    rain: { full: 1.05, end: 1.75 },
  },

  /** 夕焼けの、もみじの森 → 月夜 */
  sunset: {
    sky: [
      { top: [255, 190, 120], bottom: [255, 240, 200] },
      { top: [244, 146, 104], bottom: [255, 222, 160] },
      { top: [168, 88, 122], bottom: [255, 170, 120] },
      { top: [30, 28, 74], bottom: [146, 96, 146] },
    ],
    fields: [
      { colors: ["#e6cf7c", "#c9ac5c", "#7f7145"], stops: [[1.05, 0], [1.5, 1], [5, 1]] },
      { colors: ["#dda060", "#bd7a4a", "#6f4638"], stops: [[1.7, 0], [2.2, 1], [5, 1]] },
      { colors: ["#8a7a9c", "#6b5c86", "#3a3560"], stops: [[3.4, 0], [4, 1], [5, 1]] },
    ],
    path: { color: "#f7dca6", speck: "rgba(190, 82, 44, 0.55)", stops: [[1.02, 0], [1.3, 1], [5, 1]] },
    hills: ["hillOrange", "hillPlum"],
    skyItems: [
      { item: "sun", at: 1.75, height: 0.44, scale: 1.8 },
      { item: "cloudPink", at: 0.95, height: 0.68, scale: 1 },
      { item: "cloudPink", at: 2.2, height: 0.74, scale: 1.1 },
      { item: "cloudPink", at: 3.1, height: 0.62, scale: 1 },
      // 場面4の「おつきさまが ばあ！」まで見えないよう、遠くに置く
      { item: "moonFace", at: 5.2, height: 0.58, scale: 1.5 },
    ],
    back: [
      { from: 1.05, to: 1.55, items: ["treeOrange", "treeYellow"], gap: 105, scale: [0.85, 1.1] },
      { from: 1.55, to: 4.9, items: ["treeOrange", "treeRed", "treeYellow", "pineDark"], gap: 84, scale: [0.95, 1.35] },
    ],
    middle: [{ from: 1.1, to: 4.9, items: ["mushroom", "bushOrange", "leaf", "leaf"], gap: 82, scale: [0.8, 1.15] }],
    landmarks: [],
    front: [{ from: 0.95, to: 4.7, items: ["grassGold", "leaf", "mushroom"], gap: 115, scale: [1.2, 1.7] }],
    night: { from: 3.2, to: 3.9, dim: 0.04 },
  },
};
