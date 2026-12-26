/** これより早い「読み終わり」は、声が用意されていない端末の空振りとみなす。 */
const MINIMUM_SPEECH_MILLISECONDS = 900;

// 読み上げ中に破棄されると onend が届かないブラウザがあるため、参照を残しておく
let currentUtterance: SpeechSynthesisUtterance | null = null;

export function canNarrate(): boolean {
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** iOSでは、タップの処理中に一度呼んでおかないと、あとから自動で声を出せない。 */
export function unlockNarration(): void {
  if (!canNarrate()) return;
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

/** 声がなくても読み終えられる、文字数から見積もった表示時間。 */
export function readingMilliseconds(text: string): number {
  return Math.max(3500, text.length * 140);
}

/**
 * 1ページ分を読み、終わったら onDone を1回だけ呼ぶ。返り値を呼ぶと中止する。
 * - 声あり: onend で進む。声がまだ続いていれば待つが、見積もりの2倍で必ず打ち切る
 * - 声なし・onend が来ない端末: 見積もった時間で進む
 */
export function narrate(text: string, voice: boolean, onDone: () => void): () => void {
  const duration = readingMilliseconds(text);
  let finished = false;
  let speaking = false;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    finished = true;
    clearTimeout(timer);
    clearTimeout(deadline);
    if (voice && canNarrate()) window.speechSynthesis.cancel();
  };
  const finish = () => {
    if (finished) return;
    stop();
    onDone();
  };
  const timer = setTimeout(() => {
    if (speaking) deadline = setTimeout(finish, duration);
    else finish();
  }, duration);

  if (voice && canNarrate()) {
    const startedAt = performance.now();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = 0.9;
    utterance.onstart = () => {
      speaking = true;
    };
    utterance.onend = () => {
      speaking = false;
      if (performance.now() - startedAt >= MINIMUM_SPEECH_MILLISECONDS) finish();
    };
    utterance.onerror = () => {
      speaking = false; // タイマーに任せる
    };
    currentUtterance = utterance;
    window.speechSynthesis.speak(currentUtterance);
  }
  return stop;
}
