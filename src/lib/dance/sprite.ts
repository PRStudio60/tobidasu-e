import { createCanvas, getContext } from "@/lib/image/loadImage";
import { blur, clamp } from "@/lib/image/pixelMath";

const MAX_TEXTURE_SIZE = 560;

/** 絵のふちに光と影を焼き込み、ぷっくりふくらんだ質感のテクスチャを作る。 */
export function createPuffyTexture(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSize = MAX_TEXTURE_SIZE,
): HTMLCanvasElement {
  const scale = Math.min(1, maxSize / Math.max(width, height));
  const canvas = createCanvas(width * scale, height * scale);
  const context = getContext(canvas, { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const w = canvas.width;
  const h = canvas.height;
  const alpha = new Float32Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3] / 255;

  const radius = Math.max(2, Math.round(Math.max(w, h) * 0.018));
  const heightMap = blur(alpha, w, h, radius);
  const strength = radius * 95;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] === 0) continue;
      const slopeX = heightMap[y * w + Math.min(w - 1, x + 1)] - heightMap[y * w + Math.max(0, x - 1)];
      const slopeY = heightMap[Math.min(h - 1, y + 1) * w + x] - heightMap[Math.max(0, y - 1) * w + x];
      // 左上から光が当たる
      const shade = clamp((slopeX * 0.55 + slopeY * 0.85) * strength, -95, 70);
      for (let channel = 0; channel < 3; channel++) data[i * 4 + channel] += shade;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
