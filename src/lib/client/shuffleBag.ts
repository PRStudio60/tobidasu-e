export interface ShuffleBag<T> {
  /** 1つ引く。 */
  next: () => T;
  /** くじを使わずに選んだものを、引いたことにする。次に引いたとき、同じものが続かない。 */
  take: (item: T) => void;
}

/**
 * くじ引きの袋。全部を1回ずつ引き終えるまで同じものは出ない。
 * 袋を詰め直した直後も、直前に出たものは続けて出さない。
 * storageKey を渡すと残りを端末に覚え、アプリを開き直しても続きから引く。
 */
export function createShuffleBag<T extends string>(items: readonly T[], storageKey?: string): ShuffleBag<T> {
  let state: { rest: T[]; last: T | null } | null = null;

  const load = () => {
    const empty = { rest: [], last: null };
    if (!storageKey) return empty;
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null") as unknown;
      if (typeof saved !== "object" || saved === null || !("rest" in saved) || !Array.isArray(saved.rest)) return empty;
      // お話を入れ替えたあとの古い記録は、今あるものだけ使う
      const known = (value: unknown): value is T => items.some((item) => item === value);
      const last = "last" in saved && known(saved.last) ? saved.last : null;
      return { rest: [...new Set(saved.rest.filter(known))], last };
    } catch {
      return empty; // 保存領域が使えなければ、この起動中だけ覚える
    }
  };

  const take = (item: T) => {
    state ??= load();
    state = { rest: state.rest.filter((other) => other !== item), last: item };
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // 覚えられなくても遊べる
    }
  };

  const next = () => {
    state ??= load();
    if (state.rest.length === 0) {
      state.rest = shuffle(items);
      // 末尾から引くので、直前と同じものが末尾なら先頭へ回す
      if (state.rest.length > 1 && state.rest.at(-1) === state.last) state.rest.unshift(...state.rest.splice(-1));
    }
    const item = state.rest.at(-1) ?? items[0];
    take(item);
    return item;
  };

  return { next, take };
}

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
