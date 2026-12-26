import { createCanvas, getContext } from "./loadImage";
import { clamp, distanceFrom, floodFromCorners, removeSmallIslands, solveLinear } from "./pixelMath";

/** 0〜1 の比率で表した切り抜き範囲。 */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProcessOptions {
  crop: CropRect;
  /** 1 が元のまま。 */
  brightness: number;
  /** 0 = 紙ごと残す、100 = 背景をいちばん強く消す。 */
  cutout: number;
  /** 出力の長辺の上限(px)。 */
  maxSize: number;
}

export interface ProcessResult {
  canvas: HTMLCanvasElement;
  /** "paper" は、紙ごと切り抜いた(絵が見つからない場合も含む)。 */
  mode: "cutout" | "paper";
}

type Rgb = [number, number, number];
/** 位置(0〜1)から、その場所の紙の色を返す。 */
type PaperModel = (x: number, y: number) => Rgb;

const WHITE_LEVEL = 250;

export function cropToCanvas(
  source: HTMLCanvasElement,
  crop: CropRect,
  maxSize: number,
): HTMLCanvasElement {
  const width = crop.width * source.width;
  const height = crop.height * source.height;
  const scale = Math.min(1, maxSize / Math.max(width, height));
  const canvas = createCanvas(width * scale, height * scale);
  const context = getContext(canvas, { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(
    source,
    crop.x * source.width,
    crop.y * source.height,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}

export function processDrawing(source: HTMLCanvasElement, options: ProcessOptions): ProcessResult {
  const canvas = cropToCanvas(source, options.crop, options.maxSize);
  const { width, height } = canvas;
  const context = getContext(canvas);
  const image = context.getImageData(0, 0, width, height);
  const difference = normalizePaper(image, estimatePaper(canvas));
  applyBrightness(image, options.brightness);

  const alpha = options.cutout > 0 ? cutOutDrawing(difference, width, height, options.cutout) : null;
  const finalAlpha = alpha ?? roundedPaperAlpha(width, height);
  for (let i = 0; i < finalAlpha.length; i++) {
    image.data[i * 4 + 3] = Math.round(finalAlpha[i] * 255);
  }
  context.putImageData(image, 0, 0);
  return { canvas: trimTransparent(canvas, finalAlpha), mode: alpha ? "cutout" : "paper" };
}

/**
 * 写真の紙には照明のムラや手の影があるので、紙の色を「なめらかに変化する面」として推定する。
 * 外周の色を手がかりに、絵の部分を外れ値として除きながら2次曲面を当てはめる。
 */
function estimatePaper(canvas: HTMLCanvasElement): PaperModel {
  const size = 48;
  const small = createCanvas(size, size);
  const context = getContext(small, { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);

  const edge: Rgb[] = [];
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = Math.floor(i / size);
    if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
      edge.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
    }
  }
  const median = [0, 1, 2].map((channel) => {
    const values = edge.map((color) => color[channel]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  }) as Rgb;

  let model: PaperModel = () => median;
  for (const threshold of [45, 36, 26, 18]) {
    const next = fitSurface(data, size, model, threshold);
    if (!next) break;
    model = next;
  }
  return model;
}

function fitSurface(
  data: Uint8ClampedArray,
  size: number,
  previous: PaperModel,
  threshold: number,
): PaperModel | null {
  const terms = 6;
  const matrix = Array.from({ length: terms }, () => new Array<number>(terms).fill(0));
  const vectors = [0, 1, 2].map(() => new Array<number>(terms).fill(0));
  let samples = 0;

  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size;
    const y = (Math.floor(i / size) + 0.5) / size;
    const paper = previous(x, y);
    const color = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    if (color.some((value, channel) => Math.abs(value - paper[channel]) > threshold)) continue;
    samples++;
    const basis = surfaceBasis(x, y);
    for (let r = 0; r < terms; r++) {
      for (let c = 0; c < terms; c++) matrix[r][c] += basis[r] * basis[c];
      for (let channel = 0; channel < 3; channel++) vectors[channel][r] += basis[r] * color[channel];
    }
  }
  if (samples < size * 2) return null;

  const solutions = vectors.map((vector) => solveLinear(matrix, vector));
  if (solutions.some((solution) => solution === null)) return null;
  const coefficients = solutions as number[][];
  return (x, y) => {
    const basis = surfaceBasis(x, y);
    return coefficients.map((c) =>
      clamp(c.reduce((sum, value, k) => sum + value * basis[k], 0), 12, 255),
    ) as Rgb;
  };
}

function surfaceBasis(x: number, y: number): number[] {
  return [1, x, y, x * x, x * y, y * y];
}

/** 明るい紙なら紙が白くなるよう色を整え、各画素の「紙との色の差」を返す。 */
function normalizePaper(image: ImageData, paperAt: PaperModel): Float32Array {
  const { data, width, height } = image;
  const difference = new Float32Array(width * height);
  const center = paperAt(0.5, 0.5);
  const isLightPaper = (center[0] + center[1] + center[2]) / 3 > 105;
  const cell = 8; // 紙の色はなめらかなので、8px単位で計算すれば十分
  for (let cellY = 0; cellY < height; cellY += cell) {
    for (let cellX = 0; cellX < width; cellX += cell) {
      const paper = paperAt((cellX + cell / 2) / width, (cellY + cell / 2) / height);
      for (let y = cellY; y < Math.min(height, cellY + cell); y++) {
        for (let x = cellX; x < Math.min(width, cellX + cell); x++) {
          const i = y * width + x;
          let largest = 0;
          let total = 0;
          for (let channel = 0; channel < 3; channel++) {
            const index = i * 4 + channel;
            const reference = isLightPaper ? WHITE_LEVEL : paper[channel];
            const value = isLightPaper
              ? Math.min(255, (data[index] / paper[channel]) * WHITE_LEVEL)
              : data[index];
            data[index] = value;
            const delta = Math.abs(value - reference);
            largest = Math.max(largest, delta);
            total += delta;
          }
          difference[i] = largest * 0.6 + (total / 3) * 0.4;
        }
      }
    }
  }
  return difference;
}

function applyBrightness(image: ImageData, brightness: number): void {
  const { data } = image;
  const saturation = 1.12; // クレヨンの色を少しだけ鮮やかに
  for (let i = 0; i < data.length; i += 4) {
    const luminance = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    for (let channel = 0; channel < 3; channel++) {
      const vivid = luminance + (data[i + channel] - luminance) * saturation;
      data[i + channel] = vivid * brightness;
    }
  }
}

/**
 * 線の外側だけを透明にする。線のすき間を閉じてから外周を塗りつぶすので、
 * 白い顔など「線で囲まれた内側の紙」は残る。絵が見つからなければ null。
 */
function cutOutDrawing(
  difference: Float32Array,
  width: number,
  height: number,
  cutout: number,
): Float32Array | null {
  const threshold = 8 + cutout * 0.6;
  const ink = new Uint8Array(difference.length);
  let inkCount = 0;
  for (let i = 0; i < ink.length; i++) {
    if (difference[i] >= threshold) {
      ink[i] = 1;
      inkCount++;
    }
  }
  if (inkCount < ink.length * 0.002) return null;

  const longSide = Math.max(width, height);
  const gap = Math.max(2, longSide * 0.014);
  const margin = Math.max(1.5, longSide * 0.007); // 切り絵のような白いふち
  const distanceToInk = distanceFrom(ink, width, height);

  const passable = new Uint8Array(ink.length);
  for (let i = 0; i < passable.length; i++) passable[i] = distanceToInk[i] > gap ? 1 : 0;
  const outside = floodFromCorners(passable, width, height);

  const solid = new Uint8Array(ink.length);
  for (let i = 0; i < solid.length; i++) solid[i] = outside[i] ? 0 : 1;
  removeSmallIslands(solid, width, height, 0.012);

  const cleared = new Uint8Array(ink.length);
  let hasOutside = false;
  for (let i = 0; i < cleared.length; i++) {
    cleared[i] = solid[i] ? 0 : 1;
    if (cleared[i]) hasOutside = true;
  }
  if (!hasOutside) return null;

  const depth = distanceFrom(cleared, width, height);
  const alpha = new Float32Array(ink.length);
  for (let i = 0; i < alpha.length; i++) alpha[i] = clamp((depth[i] - (gap - margin)) / 1.6, 0, 1);
  return alpha;
}

function roundedPaperAlpha(width: number, height: number): Float32Array {
  const alpha = new Float32Array(width * height);
  const radius = Math.min(width, height) * 0.05;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = Math.max(radius - x - 0.5, x + 0.5 - (width - radius), 0);
      const dy = Math.max(radius - y - 0.5, y + 0.5 - (height - radius), 0);
      alpha[y * width + x] = clamp(radius - Math.hypot(dx, dy) + 0.5, 0, 1);
    }
  }
  return alpha;
}

function trimTransparent(canvas: HTMLCanvasElement, alpha: Float32Array): HTMLCanvasElement {
  const { width, height } = canvas;
  let left = width;
  let right = 0;
  let top = height;
  let bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] <= 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const padding = 3;
  const contentWidth = right - left + 1;
  const contentHeight = bottom - top + 1;
  const result = createCanvas(contentWidth + padding * 2, contentHeight + padding * 2);
  getContext(result).drawImage(
    canvas,
    left,
    top,
    contentWidth,
    contentHeight,
    padding,
    padding,
    contentWidth,
    contentHeight,
  );
  return result;
}
