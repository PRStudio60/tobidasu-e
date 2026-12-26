import type { BgmPresetId } from "@/lib/audio/bgmPresets";
import { createShuffleBag } from "@/lib/client/shuffleBag";
import type { CompanionPicture } from "@/lib/dance/companions";
import type { FriendKind } from "@/lib/dance/scenerySprites";
import type { SceneProp } from "@/lib/dance/sceneProps";
import type { WalkFriend } from "@/lib/dance/walkFriends";
import type { WalkThemeId } from "@/lib/dance/walkThemes";
import type { PersonalityId, StoryAnimation, StoryPage } from "@/lib/types";
import { hasOwnName } from "@/lib/workName";
import { createPersonalScenes } from "./personalScenes";

/** おさんぽの1場面。文章に出てくるものと動きは、必ず props などの絵と合わせる。 */
export interface WalkPage {
  text: string;
  /** 主人公の動き。文章でゆれる・ふるえるのが別のものなら、ここではなく props の motion に書く。 */
  animation: StoryAnimation;
  /** 着いたときに食べる(手に入れる)絵文字。 */
  treat?: { emoji: string; inSky?: boolean };
  props?: readonly SceneProp[];
  /** cloudy = 空が曇る / thunder = 曇って、ときどき光る */
  weather?: "cloudy" | "thunder";
  /** ふとんで眠る。最後の場面なら、ゴールでも眠ったままにする。 */
  bed?: boolean;
}

/** 出発前、場面1〜4に着いたとき、ゴール の順に並べた値。 */
export type StepValues = readonly [number, number, number, number, number, number];

/** 台本に合わせた、画面の仕掛け。 */
export interface WalkEffects {
  /** キャラの大きさ(1 = ふつう)。 */
  sizes?: StepValues;
  /** 地面から浮く高さ(画面の高さに対する割合)。 */
  hover?: StepValues;
  /** 場面1〜4で出会い、うしろをついてくる仲間。 */
  friends?: readonly WalkFriend[];
  /** 仲間が、会うまでしげみに隠れている。 */
  friendsHide?: boolean;
  /** 場面1から風船を持つ。 */
  balloons?: boolean;
  /** 浮いている間、くもに乗っている。 */
  cloudRide?: boolean;
  /** ゴールで決めポーズをとらず、踊り続ける。 */
  danceAtGoal?: boolean;
}

/** 1本のお話。文章・背景・仕掛け・音楽をまとめて持つので、お話を替えるとすべて同時に替わる。 */
export interface WalkStory {
  id: WalkStoryId;
  title: string;
  bgm: BgmPresetId;
  theme: WalkThemeId;
  pages: readonly WalkPage[];
  effects: WalkEffects;
}

interface Script {
  title: string;
  /** お話を選ぶ画面の目印。 */
  emoji: string;
  bgm: BgmPresetId;
  theme: WalkThemeId;
  effects: WalkEffects;
  /** friends は「みんなで おどろう」で合流する仲間。 */
  pages: (name: string, friends: readonly WalkFriend[]) => readonly WalkPage[];
}

/**
 * 「みんなで おどろう」で場面1〜4に待っている仲間。
 * 保存済みの作品があれば場面1から順に入れ替わり、足りない場面はここの動物が出る。
 */
const PARTY_STOPS: readonly {
  animal: FriendKind;
  animalName: string;
  animation: StoryAnimation;
  /** isAnimal は、動物の鳴き声などを作品には使わないための区別。 */
  text: (friend: string, isAnimal: boolean) => string;
}[] = [
  {
    animal: "rabbit",
    animalName: "うさぎさん",
    animation: "hop",
    text: (friend) => `ぴょこん！ ${friend}が 「いっしょに いく！」だって。`,
  },
  {
    animal: "bear",
    animalName: "くまさん",
    animation: "walk",
    text: (friend) => `もりから ${friend}も やってきた。 みんなで てくてく てくてく。`,
  },
  {
    animal: "frog",
    animalName: "かえるさん",
    animation: "hop",
    text: (friend, isAnimal) => `いけの そばから ${isAnimal ? "けろけろ" : "やっほー"}！ ${friend}も なかまいり。`,
  },
  {
    animal: "chick",
    animalName: "ひよこさん",
    animation: "sway",
    text: (friend) => `ひろばで ${friend}が まってたよ。 さあ、みんなで おどろう！`,
  },
];
export const MAX_WALK_FRIENDS = PARTY_STOPS.length;

/** 端末の中だけで完結するお話。通信もAPIキーも使わない。文章は4歳児向けに、ひらがな・カタカナだけで書く。 */
const SCRIPTS = {
  eat: {
    title: "もぐもぐ おおきくなーれ",
    emoji: "🍩",
    bgm: "excited",
    theme: "sweets",
    effects: { sizes: [0.62, 0.8, 1.02, 1.26, 1.5, 2] },
    pages: (name) => [
      { text: "あ、りんごだ！ ぱくっ。 あれれ？ ちょっと おおきく なったよ。", animation: "hop", treat: { emoji: "🍎" } },
      { text: "こんどは ドーナツ！ もぐもぐ もぐもぐ… むくむくっ！", animation: "grow", treat: { emoji: "🍩" } },
      { text: `ケーキも ぱくり！ ${name}は もう、おかしの きより おおきいよ！`, animation: "grow", treat: { emoji: "🍰" } },
      { text: "さいごは すいか！ ずん ずん ずーん！", animation: "grow", treat: { emoji: "🍉" } },
    ],
  },
  friends: {
    title: "みんなで おどろう",
    emoji: "🐻",
    bgm: "christmas",
    theme: "party",
    effects: { danceAtGoal: true },
    pages: (_name, friends) =>
      PARTY_STOPS.map(({ animalName, animation, text }, index) => {
        const friend = friends[index];
        const isAnimal = typeof friend === "string";
        return { text: text(isAnimal ? animalName : friendName(friend.title), isAnimal), animation };
      }),
  },
  sky: {
    title: "ふわふわ そらの たび",
    emoji: "🎈",
    bgm: "wonder",
    theme: "sky",
    effects: { hover: [0, 0.05, 0.06, 0.07, 0.05, 0.05], balloons: true },
    pages: (name) => [
      { text: `ふうせん みーつけた！ ぎゅっと もったら、${name}が ふわり！`, animation: "sway", treat: { emoji: "🎈" } },
      {
        text: "くもの うえは ふわふわ。 ことりさん、こんにちは！",
        animation: "sway",
        props: [{ art: { emoji: "🐦" }, motion: "float", x: 1, y: 1.5, scale: 0.75 }],
      },
      { text: "ゆうやけ ぴかぴか。 いちばんぼしを つかまえた！", animation: "hop", treat: { emoji: "⭐", inSky: true } },
      {
        text: "よぞらの くにに とうちゃく。 おほしさまが きらきらだね。",
        animation: "sway",
        props: [
          { art: { emoji: "⭐" }, motion: "twinkle", x: -1, y: 5.3, scale: 0.6 },
          { art: { emoji: "⭐" }, motion: "twinkle", x: -0.4, y: 5.7, scale: 0.45 },
          { art: { emoji: "⭐" }, motion: "twinkle", x: 0.25, y: 5.3, scale: 0.5 },
          { art: { emoji: "⭐" }, motion: "twinkle", x: -1.05, y: 2.2, scale: 0.45 },
          { art: { emoji: "⭐" }, motion: "twinkle", x: 1.1, y: 2, scale: 0.5 },
        ],
      },
    ],
  },
  rainbow: {
    title: "にじの はしを わたろう",
    emoji: "🌈",
    bgm: "adventure",
    theme: "rainbow",
    effects: {},
    pages: (name) => [
      { text: "ぽつぽつ あめ。 みずたまりを ぴちゃん、ぱしゃん！", animation: "hop" },
      {
        text: "あめが やんだよ。 かたつむりさんが つのを にょきっ！",
        animation: "walk",
        props: [{ art: { emoji: "🐌" }, motion: "stretch", x: 1, scale: 0.85 }],
      },
      { text: `わあ、にじの はしだ！ ${name}が そーっと わたるよ。`, animation: "walk" },
      {
        text: "はしの むこうは おはなばたけ。 ふわーっと いい におい！",
        animation: "sway",
        props: [{ art: { emoji: "🦋" }, motion: "float", x: 1, y: 1.4, scale: 0.65 }],
      },
    ],
  },
  hide: {
    title: "もりの かくれんぼ",
    emoji: "🦊",
    bgm: "adventure",
    theme: "sunset",
    effects: { friends: ["fox", "mouse", "rabbit"], friendsHide: true },
    pages: () => [
      { text: "もういいかい？ しげみの なかに… きつねさん、みーつけた！", animation: "hop" },
      { text: "まあるい おみみで わかったよ。 ねずみさん、みーつけた！", animation: "hop" },
      { text: "ながい おみみが ぴょこぴょこ。 うさぎさん、みーつけた！", animation: "hop" },
      { text: "さいごは だあれ？ おそらから… おつきさまが ばあ！", animation: "sway" },
    ],
  },
} as const satisfies Record<string, Script>;

type ScriptId = keyof typeof SCRIPTS;
/** personal = せいかくに合わせた、その作品だけのお話(AIまたはテンプレート)。 */
export type WalkStoryId = ScriptId | "personal";

/** 「せいかく」に合わせたお話の設定。文章は準備ができてから入る。 */
export const PERSONAL_STORY = {
  title: (workTitle: string) => `${workTitle}の おさんぽ`,
  emoji: "🌙",
  bgm: "bedtime",
  theme: "classic",
} as const satisfies { title: (workTitle: string) => string; emoji: string; bgm: BgmPresetId; theme: WalkThemeId };

/** お話を選ぶ画面に並べる順。 */
export const STORY_CHOICES: readonly { id: WalkStoryId; emoji: string; title: (workTitle: string) => string }[] = [
  ...(["eat", "friends", "sky", "rainbow", "hide"] as const).map((id) => ({
    id,
    emoji: SCRIPTS[id].emoji,
    title: () => SCRIPTS[id].title,
  })),
  { id: "personal", emoji: PERSONAL_STORY.emoji, title: PERSONAL_STORY.title },
];

/** 「おまかせ」のくじ。6本を1回ずつ見終えるまで同じお話は出ず、自分で選んだ直後のお話も続けて出さない。 */
export const storyBag = createShuffleBag(
  STORY_CHOICES.map(({ id }) => id),
  "tobidasu-e:walk-stories",
);

/** 名前を付けていない作品は、仲間としては「おえかきの おともだち」と呼ぶ。 */
function friendName(title: string): string {
  return hasOwnName(title) ? title : "おえかきの おともだち";
}

/** 主役の名前(workTitle)は、おでかけの前に必ず決めてもらう。companions は、主役以外の保存済みの作品。「みんなで おどろう」だけで使う。 */
export function createScriptedStory(
  id: ScriptId,
  workTitle: string,
  companions: readonly CompanionPicture[],
): WalkStory {
  const { title, bgm, theme, effects, pages } = SCRIPTS[id];
  const party = PARTY_STOPS.map(({ animal }, index) => companions[index] ?? animal);
  return {
    id,
    title,
    bgm,
    theme,
    effects: id === "friends" ? { ...effects, friends: party } : effects,
    pages: pages(workTitle, party),
  };
}

export function createPersonalStory(
  workTitle: string,
  personality: PersonalityId,
  pages: readonly StoryPage[],
): WalkStory {
  const { title, bgm, theme } = PERSONAL_STORY;
  return { id: "personal", title: title(workTitle), bgm, theme, ...createPersonalScenes(workTitle, personality, pages) };
}
