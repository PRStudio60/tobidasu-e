import type { PropMotion, SceneProp } from "@/lib/dance/sceneProps";
import { createTemplateStory } from "@/lib/story/templates";
import type { PersonalityId, StoryPage } from "@/lib/types";
import type { WalkEffects, WalkPage } from "./walkStories";

/**
 * 「(名前)の おさんぽ」の文章に、絵と動きを付ける。
 * 用意してあるお話は、場面ごとに文章どおりの絵を決めてある。AIのお話は、絵文字と動きの指定から組み立てる。
 */
type Scene = Omit<WalkPage, "text">;

const CAKE_HOUSE: SceneProp = { art: { scenery: "cakeHouse" }, x: 1.05, scale: 1.25 };
const CHICK: SceneProp = { art: { friend: "chick" }, x: 0.95, scale: 0.8 };
const SLEEPING: SceneProp = { art: { emoji: "💤" }, motion: "rise", x: 0.62, y: 2.1, scale: 0.6 };
const TWINKLING_STARS: readonly SceneProp[] = [
  { art: { emoji: "⭐" }, motion: "twinkle", x: -1, y: 5.3, scale: 0.55 },
  { art: { emoji: "⭐" }, motion: "twinkle", x: -0.35, y: 5.75, scale: 0.4 },
  { art: { emoji: "⭐" }, motion: "twinkle", x: 0.3, y: 5.35, scale: 0.5 },
];
/** 天気の悪い場面で、太陽を隠すくも。 */
const STORM_CLOUDS: readonly SceneProp[] = [-1.05, -0.4, 0.35, 1, -0.35].map((x, index) => ({
  art: { scenery: "cloudGray" },
  x,
  y: [5, 5.3, 5, 5.3, 4.65][index],
  scale: 1.6,
  layer: "far",
}));
const GOOD_NIGHT: Scene = { animation: "sleep", bed: true, props: [SLEEPING] };

/** src/lib/story/templates.ts の4ページと、同じ順に並べる。 */
const SCENES: Record<PersonalityId, readonly [Scene, Scene, Scene, Scene]> = {
  hungry: [
    { animation: "walk" },
    { animation: "walk", props: [{ ...CAKE_HOUSE, motion: "shake", after: { art: { scenery: "cakeHouseBitten" } } }] },
    {
      animation: "grow",
      props: [
        { ...CAKE_HOUSE, art: { scenery: "cakeHouseBitten" }, before: { art: CAKE_HOUSE.art, motion: "shake" } },
      ],
    },
    GOOD_NIGHT,
  ],
  brave: [
    { animation: "walk", props: [{ art: { scenery: "mountain" }, x: -0.75, y: 0.2, layer: "far" }] },
    {
      animation: "walk",
      weather: "thunder",
      props: [
        ...STORM_CLOUDS,
        { ...CHICK, motion: "tremble" },
        { art: { emoji: "💧" }, motion: "drip", x: 0.84, y: 0.5, scale: 0.26 },
        { art: { emoji: "⚡" }, motion: "twinkle", x: -0.95, y: 5, scale: 0.95 },
        { art: { emoji: "⚡" }, motion: "twinkle", x: 0.9, y: 5.3, scale: 0.7 },
      ],
    },
    { animation: "grow", props: [{ ...CHICK, before: { motion: "tremble" } }] },
    { ...GOOD_NIGHT, props: [SLEEPING, ...TWINKLING_STARS] },
  ],
  relaxed: [
    { animation: "sway" },
    { animation: "sway" },
    { animation: "sway" },
    { ...GOOD_NIGHT, props: [SLEEPING, { art: { emoji: "🏠" }, x: -1.05, y: 0.45, scale: 1.5 }] },
  ],
  playful: [
    {
      animation: "walk",
      props: [
        { art: { scenery: "bush" }, x: 0, y: -0.2, scale: 2.2, layer: "front" },
        { art: { emoji: "🍃" }, motion: "float", x: 0.75, y: 1.2, scale: 0.5 },
      ],
    },
    {
      animation: "hop",
      props: [0, 1, 2].map((): SceneProp => ({ art: { emoji: "🍎" }, motion: "roll", x: 0.4, scale: 0.6, after: "hidden" })),
    },
    {
      animation: "hop",
      props: [
        { art: { friend: "rabbit" }, motion: "hop", x: -1.05 },
        { art: { friend: "mouse" }, motion: "hop", x: 1.1 },
        { art: { emoji: "🍎" }, x: 0.5, y: 0.22, scale: 0.36 },
        { art: { emoji: "🍎" }, x: 0.66, y: 0.24, scale: 0.36 },
        { art: { emoji: "🧺" }, x: 0.58, y: -0.2, scale: 0.75 },
      ],
    },
    GOOD_NIGHT,
  ],
};

/** くもに乗る場面(着いてから、次の場面に着くまで)。 */
const RIDE_EFFECTS: WalkEffects = { hover: [0, 0, 0, 0.1, 0, 0], cloudRide: true };

export function createPersonalScenes(
  name: string,
  personality: PersonalityId,
  pages: readonly StoryPage[],
): { pages: WalkPage[]; effects: WalkEffects } {
  const template = createTemplateStory(name, personality);
  if (pages.every(({ text }, index) => text === template[index]?.text)) {
    return {
      pages: pages.map(({ text }, index) => ({ text, ...SCENES[personality][index] })),
      effects: personality === "relaxed" ? RIDE_EFFECTS : {},
    };
  }
  return { pages: pages.map((page, index) => createGenericScene(page, index, name)), effects: {} };
}

/** 空にあるはずのもの。 */
const SKY_EMOJIS = ["☁️", "🌈", "⚡", "❄️", "⭐", "☀️", "🌙"];
/** 主人公のそばに浮かぶもの。 */
const FLOATING_EMOJIS = ["🎈", "🎵", "🦋", "🍃", "🌸"];
/** 主人公より大きいはずのもの。 */
const LARGE_EMOJIS = ["🌳", "⛰️", "🏠", "🌊"];
/** 背景に太陽・月がもう出ている場面。 */
const ALREADY_IN_SKY: readonly (string | undefined)[] = ["☀️", undefined, undefined, "🌙"];

function createGenericScene({ text, animation, bgTheme, emoji }: StoryPage, index: number, name: string): WalkPage {
  // 名前の出てこない「ぐらぐら」「ぶるぶる」は、主人公ではなく、その場面のものの動き
  const othersShake = animation === "shake" && !text.includes(name);
  const asleep = animation === "sleep";
  const props = ALREADY_IN_SKY[index] === emoji ? [] : [placeEmoji(emoji, othersShake ? "shake" : undefined)];
  if (bgTheme === "storm") props.unshift(...STORM_CLOUDS);
  return {
    text,
    animation: othersShake ? "walk" : animation,
    bed: asleep,
    weather: bgTheme !== "storm" ? undefined : emoji === "⚡" ? "thunder" : "cloudy",
    props: asleep ? [...props, SLEEPING] : props,
  };
}

function placeEmoji(emoji: string, motion: PropMotion | undefined): SceneProp {
  const art = { emoji };
  if (SKY_EMOJIS.includes(emoji)) return { art, motion: motion ?? "float", x: -0.9, y: 5, scale: 0.9 };
  if (FLOATING_EMOJIS.includes(emoji)) return { art, motion: motion ?? "float", x: 0.95, y: 1.3, scale: 0.7 };
  if (LARGE_EMOJIS.includes(emoji)) return { art, motion, x: 1.05, scale: 1.9 };
  return { art, motion, x: 1, scale: 0.85 };
}
