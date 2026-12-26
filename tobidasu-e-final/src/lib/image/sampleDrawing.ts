import { createCanvas, getContext } from "./loadImage";
import { processDrawing } from "./processDrawing";

type Point = readonly [number, number];

/** ホーム画面で踊る見本の絵。クレヨン風の線でトナカイを描き、本番と同じ処理で切り抜く。 */
export function createSampleSprite(): HTMLCanvasElement {
  return processDrawing(drawReindeer(), {
    crop: { x: 0, y: 0, width: 1, height: 1 },
    brightness: 1,
    cutout: 35,
    maxSize: 640,
  }).canvas;
}

function drawReindeer(): HTMLCanvasElement {
  const canvas = createCanvas(560, 720);
  const context = getContext(canvas);
  context.fillStyle = "#fbf8f0";
  context.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const crayon = (points: readonly Point[], color: string, size: number, closed = false) => {
    context.strokeStyle = color;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (let layer = 0; layer < 3; layer++) {
      const wobble = size * 0.22;
      const jittered = points.map(
        ([x, y]) => [x + (random() - 0.5) * wobble, y + (random() - 0.5) * wobble] as const,
      );
      context.globalAlpha = layer === 0 ? 0.95 : 0.5;
      context.lineWidth = size * (layer === 0 ? 0.8 : 0.45);
      smoothPath(context, jittered, closed);
      context.stroke();
    }
    context.globalAlpha = 1;
  };

  const ellipse = (cx: number, cy: number, rx: number, ry: number): Point[] =>
    Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2;
      return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry] as const;
    });

  /** 子供の塗り方のように、斜めの線を往復させて塗る。 */
  const scribble = (shape: readonly Point[], color: string, spacing: number) => {
    context.save();
    smoothPath(context, shape, true);
    context.clip();
    context.fillStyle = color;
    context.globalAlpha = 0.5;
    context.fill();
    context.globalAlpha = 0.72;
    context.strokeStyle = color;
    context.lineWidth = spacing * 0.95;
    context.lineCap = "round";
    const xs = shape.map(([x]) => x);
    const ys = shape.map(([, y]) => y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const slope = (bottom - top) * 0.45;
    context.beginPath();
    for (let x = Math.min(...xs) - slope; x < Math.max(...xs) + spacing; x += spacing) {
      context.moveTo(x + (random() - 0.5) * 8, bottom + 6);
      context.lineTo(x + slope + (random() - 0.5) * 8, top - 6);
    }
    context.stroke();
    context.restore();
  };

  const brown = "#a8622f";
  const darkBrown = "#5f3417";
  const red = "#e23a2b";
  const green = "#2f9152";
  const yellow = "#f7b916";

  // つの
  crayon([[210, 190], [190, 140], [168, 92], [160, 48]], darkBrown, 17);
  crayon([[182, 122], [142, 112], [118, 78]], darkBrown, 15);
  crayon([[172, 90], [202, 66], [208, 40]], darkBrown, 14);
  crayon([[346, 190], [368, 142], [390, 96], [402, 46]], darkBrown, 17);
  crayon([[374, 124], [414, 116], [440, 84]], darkBrown, 15);
  crayon([[386, 92], [356, 66], [350, 40]], darkBrown, 14);

  // あし
  for (const x of [222, 334]) {
    const leg: Point[] = [[x - 26, 570], [x + 26, 570], [x + 28, 664], [x - 28, 664]];
    scribble(leg, brown, 11);
    crayon(leg, darkBrown, 11, true);
    crayon([[x - 26, 660], [x + 28, 662]], darkBrown, 24);
  }

  // うで
  const leftArm: Point[] = [[176, 442], [112, 396], [70, 352], [92, 326], [142, 362], [204, 402]];
  const rightArm: Point[] = [[384, 440], [440, 404], [494, 360], [474, 330], [420, 360], [356, 400]];
  for (const arm of [leftArm, rightArm]) {
    scribble(arm, brown, 11);
    crayon(arm, darkBrown, 11, true);
  }

  // からだ(セーター)
  const body = ellipse(280, 488, 122, 108);
  scribble(body, green, 13);
  crayon([[172, 474], [208, 500], [244, 470], [280, 502], [316, 470], [352, 500], [390, 472]], yellow, 15);
  crayon([[184, 536], [376, 536]], red, 15);
  crayon(body, darkBrown, 12, true);

  // みみ
  for (const [ear, inner] of [
    [ellipse(142, 236, 48, 24), ellipse(142, 236, 24, 9)],
    [ellipse(418, 236, 48, 24), ellipse(418, 236, 24, 9)],
  ]) {
    scribble(ear, brown, 10);
    crayon(inner, "#f3a6a0", 9, true);
    crayon(ear, darkBrown, 11, true);
  }

  // かお
  const head = ellipse(280, 276, 122, 114);
  context.fillStyle = "#fbf8f0";
  smoothPath(context, head, true);
  context.fill();
  scribble(head, brown, 13);
  crayon(head, darkBrown, 12, true);
  const muzzle = ellipse(282, 326, 72, 50);
  context.fillStyle = "#fbeed3";
  smoothPath(context, muzzle, true);
  context.fill();
  crayon(muzzle, darkBrown, 8, true);
  for (const x of [232, 330]) {
    context.fillStyle = "#ffffff";
    smoothPath(context, ellipse(x, 248, 22, 27), true);
    context.fill();
    crayon(ellipse(x, 248, 22, 27), darkBrown, 7, true);
    context.fillStyle = "#2a1a12";
    smoothPath(context, ellipse(x + 3, 252, 10, 14), true);
    context.fill();
  }
  const nose = ellipse(282, 304, 33, 28);
  scribble(nose, red, 7);
  crayon(nose, "#b3231a", 9, true);
  crayon([[242, 344], [262, 360], [284, 364], [306, 358], [324, 342]], darkBrown, 8);

  // マフラー
  crayon([[182, 386], [230, 404], [282, 408], [334, 402], [380, 384]], red, 32);
  crayon([[338, 404], [356, 444], [352, 488]], red, 28);
  return canvas;
}

function smoothPath(
  context: CanvasRenderingContext2D,
  points: readonly Point[],
  closed: boolean,
): void {
  const count = points.length;
  const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  context.beginPath();
  if (closed) {
    context.moveTo(...middle(points[count - 1], points[0]));
    for (let i = 0; i < count; i++) {
      context.quadraticCurveTo(...points[i], ...middle(points[i], points[(i + 1) % count]));
    }
    context.closePath();
    return;
  }
  context.moveTo(...points[0]);
  for (let i = 1; i < count - 1; i++) {
    context.quadraticCurveTo(...points[i], ...middle(points[i], points[i + 1]));
  }
  context.lineTo(...points[count - 1]);
}
