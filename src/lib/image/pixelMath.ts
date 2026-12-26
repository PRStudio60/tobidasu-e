export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** mask が 1 の画素からの距離(px)。2回の走査で求めるチャンファ距離変換。 */
export function distanceFrom(mask: Uint8Array, width: number, height: number): Float32Array {
  const far = width + height;
  const diagonal = Math.SQRT2;
  const distance = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) distance[i] = mask[i] ? 0 : far;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let d = distance[i];
      if (x > 0) d = Math.min(d, distance[i - 1] + 1);
      if (y > 0) {
        d = Math.min(d, distance[i - width] + 1);
        if (x > 0) d = Math.min(d, distance[i - width - 1] + diagonal);
        if (x < width - 1) d = Math.min(d, distance[i - width + 1] + diagonal);
      }
      distance[i] = d;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      let d = distance[i];
      if (x < width - 1) d = Math.min(d, distance[i + 1] + 1);
      if (y < height - 1) {
        d = Math.min(d, distance[i + width] + 1);
        if (x < width - 1) d = Math.min(d, distance[i + width + 1] + diagonal);
        if (x > 0) d = Math.min(d, distance[i + width - 1] + diagonal);
      }
      distance[i] = d;
    }
  }
  return distance;
}

/**
 * 画像の四隅から、passable が 1 の画素だけを伝って届く範囲を返す。
 * 外周全体から始めると、絵が端で切れたときに顔の内側まで「外」になってしまう。
 * 四隅がすべてふさがっているときだけ、外周全体から始める。
 */
export function floodFromCorners(passable: Uint8Array, width: number, height: number): Uint8Array {
  const reached = new Uint8Array(passable.length);
  const stack: number[] = [];
  const visit = (i: number) => {
    if (passable[i] && !reached[i]) {
      reached[i] = 1;
      stack.push(i);
    }
  };
  for (const corner of [0, width - 1, (height - 1) * width, height * width - 1]) visit(corner);
  if (stack.length === 0) {
    for (let x = 0; x < width; x++) {
      visit(x);
      visit((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      visit(y * width);
      visit(y * width + width - 1);
    }
  }
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < passable.length - width) visit(i + width);
  }
  return reached;
}

/** 最大のかたまりに対して minRatio 未満の小さなかたまり(紙のしみ等)を消す。 */
export function removeSmallIslands(
  mask: Uint8Array,
  width: number,
  height: number,
  minRatio: number,
): void {
  const labels = new Int32Array(mask.length);
  const areas = [0];
  const stack: number[] = [];
  let label = 0;
  const visit = (i: number) => {
    if (mask[i] && !labels[i]) {
      labels[i] = label;
      stack.push(i);
    }
  };
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    label = areas.length;
    let area = 0;
    visit(start);
    while (stack.length > 0) {
      const i = stack.pop() as number;
      area++;
      const x = i % width;
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < mask.length - width) visit(i + width);
    }
    areas.push(area);
  }
  const minArea = areas.reduce((max, area) => Math.max(max, area), 0) * minRatio;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && areas[labels[i]] < minArea) mask[i] = 0;
  }
}

/** 縦横のボックスぼかしを2回かける(ほぼガウスぼかし)。 */
export function blur(
  source: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  let current = source;
  for (let pass = 0; pass < 2; pass++) {
    current = boxBlurLines(current, width, height, radius, 1, width);
    current = boxBlurLines(current, height, width, radius, width, 1);
  }
  return current;
}

function boxBlurLines(
  source: Float32Array,
  length: number,
  lines: number,
  radius: number,
  step: number,
  lineStep: number,
): Float32Array {
  const result = new Float32Array(source.length);
  const size = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const offset = line * lineStep;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += source[offset + clamp(k, 0, length - 1) * step];
    }
    for (let k = 0; k < length; k++) {
      result[offset + k * step] = sum / size;
      sum +=
        source[offset + Math.min(length - 1, k + radius + 1) * step] -
        source[offset + Math.max(0, k - radius) * step];
    }
  }
  return result;
}

/** 連立一次方程式 A x = b を解く(部分ピボット付きガウス消去)。解けなければ null。 */
export function solveLinear(matrix: number[][], vector: number[]): number[] | null {
  const n = vector.length;
  const rows = matrix.map((row, i) => [...row, vector[i]]);
  for (let column = 0; column < n; column++) {
    let pivot = column;
    for (let r = column + 1; r < n; r++) {
      if (Math.abs(rows[r][column]) > Math.abs(rows[pivot][column])) pivot = r;
    }
    if (Math.abs(rows[pivot][column]) < 1e-9) return null;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    for (let r = 0; r < n; r++) {
      if (r === column) continue;
      const factor = rows[r][column] / rows[column][column];
      for (let c = column; c <= n; c++) rows[r][c] -= factor * rows[column][c];
    }
  }
  return rows.map((row, i) => row[n] / row[i]);
}
