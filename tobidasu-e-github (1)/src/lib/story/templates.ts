import type { PersonalityId, StoryPage } from "@/lib/types";

/** 通信やAIがなくても必ず読めるお話。順番は おでかけ → ハプニング → かいけつ → おやすみ。 */
const TEMPLATES: Record<PersonalityId, (name: string) => StoryPage[]> = {
  hungry: (name) => [
    { text: `${name}は おなかが ぺこぺこ。おやつを さがして、てくてく おでかけ！`, animation: "walk", bgTheme: "morning", emoji: "🍙" },
    { text: "あれれ？ ケーキの おうちが、ぐらぐら ゆれてるよ！", animation: "shake", bgTheme: "storm", emoji: "🍰" },
    { text: `ぱくぱく もぐもぐ！ ${name}が たべたら、ぴたっと とまったよ。`, animation: "grow", bgTheme: "party", emoji: "🎂" },
    { text: `おなか いっぱい、しあわせ いっぱい。${name}は すやすや、おやすみなさい。`, animation: "sleep", bgTheme: "night", emoji: "🌙" },
  ],
  brave: (name) => [
    { text: `${name}は げんきに しゅっぱつ！ たかい おやまへ、ずんずん すすむよ。`, animation: "walk", bgTheme: "morning", emoji: "⛰️" },
    { text: "ごろごろ ぴかっ！ ちいさな ことりが、ふるえて ないてるよ。", animation: "shake", bgTheme: "storm", emoji: "⚡" },
    { text: `「だいじょうぶ！」 ${name}が どーんと たって、ことりを まもったよ。`, animation: "grow", bgTheme: "party", emoji: "🐤" },
    { text: `おほしさまも ぱちぱち はくしゅ。${name}は にっこり、おやすみなさい。`, animation: "sleep", bgTheme: "night", emoji: "⭐" },
  ],
  relaxed: (name) => [
    { text: `ぽかぽか おひさま、いい きもち。${name}は ゆっくり おさんぽ。`, animation: "sway", bgTheme: "morning", emoji: "☀️" },
    { text: "あれれ？ ここは どこかな。ゆらゆら してたら、まいごに なっちゃった。", animation: "walk", bgTheme: "forest", emoji: "🌳" },
    { text: `ふわふわ くもさん、こんにちは。${name}を のせて、おうちまで ひとっとび！`, animation: "hop", bgTheme: "party", emoji: "☁️" },
    { text: `ゆらゆら おふとん、くもみたい。${name}は とろとろ、おやすみなさい。`, animation: "sleep", bgTheme: "night", emoji: "🌙" },
  ],
  playful: (name) => [
    { text: `にしし！ ${name}は はっぱに かくれて、こっそり おでかけ。`, animation: "walk", bgTheme: "forest", emoji: "🍃" },
    { text: "わっ！と とびだしたら、あらら。りんごが ころころ にげちゃった！", animation: "shake", bgTheme: "storm", emoji: "🍎" },
    { text: `ぴょんぴょん ころころ、みんなで ひろったよ。${name}は「ごめんね」って いえたよ。`, animation: "hop", bgTheme: "party", emoji: "🧺" },
    { text: `いっぱい わらって、おめめが とろん。${name}は すやすや、おやすみなさい。`, animation: "sleep", bgTheme: "night", emoji: "🌙" },
  ],
};

export function createTemplateStory(name: string, personality: PersonalityId): StoryPage[] {
  return TEMPLATES[personality](name);
}
