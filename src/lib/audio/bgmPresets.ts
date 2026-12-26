/** MIDIの音の高さ(C5 = 72)と、長さ(拍)。 */
export type Note = readonly [midi: number, beats: number];

export type BgmPresetId = "christmas" | "adventure" | "wonder" | "bedtime" | "excited";

/** 1曲分の楽譜と演奏のしかた。音は端末の中で作るので、音源ファイルも通信もいらない。 */
export interface BgmPreset {
  label: string;
  /** 踊りと足どりも、この速さに合わせる。 */
  beatsPerMinute: number;
  /** 1行 = 1小節(4拍)。半拍より細かい音は使えない。最後まで来たら先頭に戻る。 */
  melody: readonly (readonly Note[])[];
  /** 小節ごとの和音(先頭が根音)。 */
  chords: readonly (readonly number[])[];
  /** メロディの音色。bell = オルゴール、flute = 笛、pluck = 木琴。 */
  lead: "bell" | "flute" | "pluck";
  /** 伴奏。bounce = ずんちゃ、arpeggio = 和音を1音ずつ、pad = 長くのばす。 */
  backing: "bounce" | "arpeggio" | "pad";
  /** 打楽器。sleigh = 鈴、march = 小太鼓、clap = 手拍子。 */
  percussion: "sleigh" | "march" | "clap" | null;
}

const A4 = 69;
const B4 = 71;
const C5 = 72;
const D5 = 74;
const E5 = 76;
const F5 = 77;
const F5_SHARP = 78;
const G5 = 79;
const A5 = 81;
const B5 = 83;
const C6 = 84;
const D6 = 86;

const CHORD_C = [48, 60, 64, 67];
const CHORD_D = [50, 60, 62, 66];
const CHORD_F = [41, 60, 65, 69];
const CHORD_G = [43, 59, 62, 65];

/**
 * 5曲とも、明るいハ長調・8分音符の刻み・「1.5拍 + 1.5拍 + 1拍」のように裏へずらしたリズムでそろえ、
 * 速さ・音色・打楽器で個性を分けている。
 */
export const BGM_PRESETS: Record<BgmPresetId, BgmPreset> = {
  /**
   * 「ジングルベル」(1857年・J.L.ピアポント作曲、著作権保護期間満了)を、のばす音に合いの手を入れて弾ませた編曲。
   * ほかの4曲は、このアプリのために作ったもの。
   */
  christmas: {
    label: "クリスマス",
    beatsPerMinute: 132,
    lead: "bell",
    backing: "bounce",
    percussion: "clap",
    melody: [
      [[E5, 1], [E5, 1], [E5, 2]],
      [[E5, 1], [E5, 1], [E5, 1], [G5, 0.5], [E5, 0.5]],
      [[E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5]],
      [[E5, 1.5], [G5, 0.5], [C6, 1], [G5, 1]],
      [[F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5]],
      [[F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5]],
      [[E5, 1], [D5, 1], [D5, 1], [E5, 1]],
      [[D5, 1.5], [G5, 1.5], [G5, 1]],
      [[E5, 1], [E5, 1], [E5, 2]],
      [[E5, 1], [E5, 1], [E5, 1], [G5, 0.5], [E5, 0.5]],
      [[E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5]],
      [[E5, 1.5], [G5, 1.5], [C6, 1]],
      [[F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5]],
      [[F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5]],
      [[G5, 1], [G5, 1], [F5, 1], [D5, 1]],
      [[C5, 1.5], [G5, 1.5], [C6, 1]],
    ],
    chords: [
      CHORD_C, CHORD_C, CHORD_C, CHORD_C, CHORD_F, CHORD_C, CHORD_D, CHORD_G,
      CHORD_C, CHORD_C, CHORD_C, CHORD_C, CHORD_F, CHORD_C, CHORD_G, CHORD_C,
    ],
  },
  adventure: {
    label: "ぼうけん・もり",
    beatsPerMinute: 124,
    lead: "flute",
    backing: "bounce",
    percussion: "march",
    melody: [
      [[C5, 0.5], [E5, 1], [G5, 0.5], [C6, 1], [G5, 1]],
      [[A5, 1.5], [C6, 1.5], [A5, 1]],
      [[B5, 0.5], [A5, 1], [G5, 0.5], [D5, 1], [G5, 1]],
      [[E5, 1.5], [G5, 1.5], [C6, 1]],
      [[C5, 0.5], [E5, 1], [G5, 0.5], [C6, 1], [G5, 1]],
      [[A5, 1.5], [F5, 1.5], [A5, 1]],
      [[B5, 1], [B5, 0.5], [A5, 0.5], [G5, 1], [D5, 1]],
      [[C6, 1.5], [G5, 0.5], [C6, 2]],
      [[A5, 1], [A5, 0.5], [C6, 0.5], [A5, 1], [F5, 1]],
      [[G5, 1], [G5, 0.5], [C6, 0.5], [G5, 1], [E5, 1]],
      [[F5, 0.5], [A5, 1], [C6, 0.5], [A5, 1], [F5, 1]],
      [[G5, 1.5], [B5, 1.5], [D5, 1]],
      [[C5, 0.5], [E5, 1], [G5, 0.5], [C6, 1], [G5, 1]],
      [[A5, 1.5], [C6, 1.5], [A5, 1]],
      [[B5, 1], [B5, 0.5], [A5, 0.5], [G5, 1], [D5, 1]],
      [[C6, 1.5], [G5, 0.5], [C6, 2]],
    ],
    chords: [
      CHORD_C, CHORD_F, CHORD_G, CHORD_C, CHORD_C, CHORD_F, CHORD_G, CHORD_C,
      CHORD_F, CHORD_C, CHORD_F, CHORD_G, CHORD_C, CHORD_F, CHORD_G, CHORD_C,
    ],
  },
  /** ところどころのDの和音が、宙に浮いたような響きになる。 */
  wonder: {
    label: "うちゅう・ふしぎ",
    beatsPerMinute: 116,
    lead: "bell",
    backing: "arpeggio",
    percussion: "clap",
    melody: [
      [[G5, 1.5], [E5, 1.5], [G5, 1]],
      [[A5, 1.5], [F5_SHARP, 1.5], [A5, 1]],
      [[C6, 1.5], [A5, 1.5], [F5, 1]],
      [[B5, 1], [A5, 0.5], [G5, 1.5], [D5, 1]],
      [[E5, 0.5], [G5, 1], [C6, 1.5], [G5, 1]],
      [[F5_SHARP, 0.5], [A5, 1], [D6, 1.5], [A5, 1]],
      [[C6, 1], [A5, 0.5], [F5, 1.5], [A5, 1]],
      [[G5, 1.5], [B5, 1.5], [G5, 1]],
      [[A5, 0.5], [C6, 1], [A5, 0.5], [F5, 2]],
      [[B5, 0.5], [D6, 1], [B5, 0.5], [G5, 2]],
      [[C6, 1.5], [G5, 1.5], [E5, 1]],
      [[G5, 1], [E5, 0.5], [G5, 0.5], [C6, 2]],
      [[G5, 1.5], [E5, 1.5], [G5, 1]],
      [[A5, 1.5], [F5_SHARP, 1.5], [A5, 1]],
      [[C6, 1], [A5, 0.5], [C6, 0.5], [F5, 1], [A5, 1]],
      [[G5, 1.5], [E5, 0.5], [C6, 2]],
    ],
    chords: [
      CHORD_C, CHORD_D, CHORD_F, CHORD_G, CHORD_C, CHORD_D, CHORD_F, CHORD_G,
      CHORD_F, CHORD_G, CHORD_C, CHORD_C, CHORD_C, CHORD_D, CHORD_F, CHORD_C,
    ],
  },
  /** 5曲の中ではいちばんゆっくり。低めの音でやさしく、鈴と8分音符で軽く弾ませる。 */
  bedtime: {
    label: "おやすみ・えほん",
    beatsPerMinute: 108,
    lead: "bell",
    backing: "arpeggio",
    percussion: "sleigh",
    melody: [
      [[E5, 1], [G5, 0.5], [E5, 1.5], [C5, 1]],
      [[A4, 1], [C5, 0.5], [F5, 1.5], [C5, 1]],
      [[E5, 0.5], [G5, 1], [C6, 0.5], [G5, 2]],
      [[D5, 1.5], [G5, 1.5], [D5, 1]],
      [[E5, 1], [G5, 0.5], [E5, 1.5], [C5, 1]],
      [[F5, 1], [A5, 0.5], [F5, 1.5], [C5, 1]],
      [[D5, 1], [F5, 0.5], [D5, 1.5], [B4, 1]],
      [[C5, 1.5], [E5, 1.5], [C5, 1]],
      [[A5, 1.5], [F5, 1.5], [C5, 1]],
      [[G5, 1.5], [E5, 1.5], [C5, 1]],
      [[A5, 0.5], [F5, 1], [A5, 0.5], [C6, 2]],
      [[B5, 1.5], [G5, 1.5], [D5, 1]],
      [[E5, 1], [G5, 0.5], [E5, 1.5], [C5, 1]],
      [[F5, 1], [A5, 0.5], [F5, 1.5], [C5, 1]],
      [[D5, 1], [F5, 0.5], [D5, 1.5], [B4, 1]],
      [[C5, 1.5], [E5, 1.5], [C5, 1]],
    ],
    chords: [
      CHORD_C, CHORD_F, CHORD_C, CHORD_G, CHORD_C, CHORD_F, CHORD_G, CHORD_C,
      CHORD_F, CHORD_C, CHORD_F, CHORD_G, CHORD_C, CHORD_F, CHORD_G, CHORD_C,
    ],
  },
  excited: {
    label: "わくわく",
    beatsPerMinute: 144,
    lead: "bell",
    backing: "bounce",
    percussion: "clap",
    melody: [
      [[G5, 0.5], [G5, 0.5], [E5, 0.5], [G5, 1], [C6, 0.5], [G5, 1]],
      [[E5, 0.5], [E5, 0.5], [C5, 0.5], [E5, 1], [G5, 1.5]],
      [[A5, 0.5], [A5, 0.5], [F5, 0.5], [A5, 1], [C6, 0.5], [A5, 1]],
      [[G5, 0.5], [F5, 0.5], [D5, 0.5], [G5, 1], [B5, 1.5]],
      [[G5, 0.5], [G5, 0.5], [E5, 0.5], [G5, 1], [C6, 0.5], [G5, 1]],
      [[E5, 0.5], [E5, 0.5], [C5, 0.5], [E5, 1], [G5, 1.5]],
      [[B5, 1], [G5, 0.5], [F5, 1], [D5, 0.5], [G5, 1]],
      [[E5, 0.5], [G5, 0.5], [E5, 0.5], [C6, 1.5], [C6, 1]],
      [[C6, 1.5], [A5, 1.5], [F5, 1]],
      [[G5, 0.5], [G5, 0.5], [C6, 0.5], [G5, 1], [E5, 1.5]],
      [[A5, 0.5], [C6, 1], [A5, 0.5], [F5, 1], [A5, 1]],
      [[B5, 0.5], [D6, 1], [B5, 0.5], [G5, 2]],
      [[G5, 0.5], [G5, 0.5], [E5, 0.5], [G5, 1], [C6, 0.5], [G5, 1]],
      [[A5, 0.5], [A5, 0.5], [F5, 0.5], [A5, 1], [C6, 0.5], [A5, 1]],
      [[B5, 1], [G5, 0.5], [F5, 1], [D5, 0.5], [G5, 1]],
      [[C6, 0.5], [G5, 0.5], [E5, 0.5], [C6, 2.5]],
    ],
    chords: [
      CHORD_C, CHORD_C, CHORD_F, CHORD_G, CHORD_C, CHORD_C, CHORD_G, CHORD_C,
      CHORD_F, CHORD_C, CHORD_F, CHORD_G, CHORD_C, CHORD_F, CHORD_G, CHORD_C,
    ],
  },
};

export const DANCE_BGM: BgmPresetId = "christmas";
