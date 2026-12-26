import { createCanvas, getContext } from "@/lib/image/loadImage";

export interface Sprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

/** 切り絵ふうの小物。原点は下端の中央で、u は大きさの基準(画面の高さの1/10)。 */
interface Drawing {
  /** 幅と高さ(u 単位)。 */
  size: readonly [number, number];
  draw: (c: CanvasRenderingContext2D, u: number) => void;
}

export const RAINBOW_COLORS = ["#ff7b6b", "#ffb24d", "#ffe169", "#7fd08a", "#66bfe8", "#a58be0"] as const;

const SCENERY = {
  pine: pine("#2f7d5c"),
  pineLight: pine("#3b8f66"),
  pineDark: pine("#256b52"),
  tree: roundTree("#63b06a"),
  treeDark: roundTree("#4b9a63"),
  treePink: roundTree("#f59fb4"),
  treeOrange: roundTree("#ec8a43"),
  treeRed: roundTree("#d95c41"),
  treeYellow: roundTree("#f0b840"),
  appleTree: roundTree("#5fae62", "#e2453a"),
  bush: bush("#4f9d5d"),
  bushOrange: bush("#c9713c"),
  hydrangeaBlue: bush("#4f9d70", "#7fa4ea"),
  hydrangeaPink: bush("#4f9d70", "#dc94d0"),
  flowerRed: flower("#ff8d72"),
  flowerYellow: flower("#ffd45e"),
  flowerWhite: flower("#fff9ea"),
  flowerPink: flower("#ff9fc4"),
  tulip: {
    size: [0.5, 0.75],
    draw: (c, u) => {
      fillRect(c, "#3f8a55", -0.025 * u, -0.45 * u, 0.05 * u, 0.45 * u);
      c.fillStyle = "#f0566a";
      c.beginPath();
      c.moveTo(-0.15 * u, -0.7 * u);
      c.lineTo(-0.06 * u, -0.6 * u);
      c.lineTo(0, -0.73 * u);
      c.lineTo(0.06 * u, -0.6 * u);
      c.lineTo(0.15 * u, -0.7 * u);
      c.quadraticCurveTo(0.18 * u, -0.4 * u, 0, -0.4 * u);
      c.quadraticCurveTo(-0.18 * u, -0.4 * u, -0.15 * u, -0.7 * u);
      c.fill();
    },
  },
  mushroom: {
    size: [0.7, 0.65],
    draw: (c, u) => {
      fillRect(c, "#fff3dc", -0.09 * u, -0.32 * u, 0.18 * u, 0.32 * u);
      c.fillStyle = "#d8402f";
      c.beginPath();
      c.arc(0, -0.28 * u, 0.3 * u, Math.PI, 0);
      c.closePath();
      c.fill();
      fillCircles(c, "#fff9ea", u, [[-0.13, 0.38, 0.05], [0.1, 0.45, 0.06]]);
    },
  },
  leaf: {
    size: [0.5, 0.3],
    draw: (c, u) => {
      for (const [x, color, angle] of [[-0.1, "#d9552f", -0.4], [0.12, "#f0a63c", 0.5]] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x * u, -0.12 * u, 0.13 * u, 0.065 * u, angle, 0, Math.PI * 2);
        c.fill();
      }
    },
  },
  reed: {
    size: [0.6, 1.1],
    draw: (c, u) => {
      for (const [x, height] of [[-0.18, 0.8], [0, 1], [0.17, 0.7]]) {
        fillRect(c, "#4c9465", (x - 0.02) * u, -height * u, 0.045 * u, height * u);
        c.fillStyle = "#8a5d39";
        c.beginPath();
        c.ellipse(x * u, -(height - 0.12) * u, 0.055 * u, 0.15 * u, 0, 0, Math.PI * 2);
        c.fill();
      }
    },
  },
  lamp: {
    size: [0.7, 2.7],
    draw: (c, u) => {
      fillRect(c, "#24454c", -0.05 * u, -2.1 * u, 0.1 * u, 2.1 * u);
      fillRect(c, "#24454c", -0.2 * u, -0.12 * u, 0.4 * u, 0.12 * u);
      fillCircles(c, "#ffe9a8", u, [[0, 2.32, 0.23]]);
      fillRect(c, "#24454c", -0.2 * u, -2.6 * u, 0.4 * u, 0.08 * u);
    },
  },
  grass: grass("#3c8a5a"),
  grassGold: grass("#b98a35"),
  puddle: {
    size: [1.7, 0.36],
    draw: (c, u) => {
      c.shadowColor = "transparent";
      for (const [color, x, y, rx, ry] of [
        ["#5f9db8", 0, 0.17, 0.8, 0.16],
        ["#9fd0de", -0.12, 0.2, 0.5, 0.08],
      ] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x * u, -y * u, rx * u, ry * u, 0, 0, Math.PI * 2);
        c.fill();
      }
    },
  },

  lollipopRed: lollipop("#ff7d8c"),
  lollipopMint: lollipop("#6fd0b5"),
  lollipopYellow: lollipop("#ffc34d"),
  cupcake: cupcake("#ff9fb6"),
  cupcakeMint: cupcake("#a5e3cd"),
  candy: candy("#ff6f7f"),
  candyMint: candy("#54c0a4"),
  cookie: {
    size: [0.7, 0.68],
    draw: (c, u) => {
      fillCircles(c, "#d9974f", u, [[0, 0.32, 0.31]]);
      fillCircles(c, "#69391d", u, [[-0.12, 0.42, 0.055], [0.1, 0.46, 0.045], [0.02, 0.26, 0.055], [-0.17, 0.2, 0.04], [0.18, 0.22, 0.045]]);
    },
  },
  candyCane: {
    size: [0.7, 1.35],
    draw: (c, u) => {
      const hook = () => {
        c.beginPath();
        c.moveTo(-0.15 * u, 0);
        c.lineTo(-0.15 * u, -0.95 * u);
        c.arc(0.05 * u, -0.95 * u, 0.2 * u, Math.PI, 0);
        c.stroke();
      };
      c.lineWidth = 0.15 * u;
      c.strokeStyle = "#fffaf0";
      hook();
      c.shadowColor = "transparent";
      c.strokeStyle = "#ec4b54";
      c.setLineDash([0.12 * u, 0.12 * u]);
      hook();
    },
  },
  sweetHouse: {
    size: [2, 2.1],
    draw: (c, u) => {
      fillRect(c, "#d9995c", -0.7 * u, -1.15 * u, 1.4 * u, 1.15 * u);
      c.fillStyle = "#6f3f28";
      c.beginPath();
      c.arc(0, 0, 0.24 * u, 0, Math.PI * 2);
      c.rect(-0.22 * u, -0.45 * u, 0.44 * u, 0.45 * u);
      c.fill();
      fillCircles(c, "#ffe9a8", u, [[-0.42, 0.7, 0.14], [0.42, 0.7, 0.14]]);
      c.fillStyle = "#fff6ea";
      c.beginPath();
      c.moveTo(-0.95 * u, -1.05 * u);
      c.lineTo(0, -2 * u);
      c.lineTo(0.95 * u, -1.05 * u);
      for (let i = 0; i < 6; i++) c.arc((0.79 - i * 0.316) * u, -1.05 * u, 0.158 * u, 0, Math.PI);
      c.fill();
      fillCircles(c, "#ff7d8c", u, [[-0.4, 1.35, 0.08], [0.35, 1.3, 0.08], [0, 1.65, 0.08]]);
    },
  },

  cakeHouse: { size: [1.8, 2.1], draw: drawCakeHouse },
  /** 右上をかじったあと。 */
  cakeHouseBitten: {
    size: [1.8, 2.1],
    draw: (c, u) => {
      drawCakeHouse(c, u);
      c.globalCompositeOperation = "destination-out";
      fillCircles(c, "#000", u, [[0.72, 1.42, 0.3], [0.42, 1.68, 0.27], [0.84, 1.02, 0.2]]);
    },
  },
  mountain: {
    size: [5.4, 3.5],
    draw: (c, u) => {
      const peak = (color: string, points: readonly (readonly [number, number])[]) => {
        c.fillStyle = color;
        c.beginPath();
        for (const [x, y] of points) c.lineTo(x * u, -y * u);
        c.closePath();
        c.fill();
      };
      peak("#7f9aa8", [[-0.4, 0], [1.35, 2.4], [2.6, 0]]);
      peak("#5f8296", [[-2.6, 0], [-0.3, 3.4], [1.9, 0]]);
      peak("#fffdf6", [[-1.0, 2.36], [-0.3, 3.4], [0.37, 2.36], [0.1, 2.55], [-0.15, 2.25], [-0.42, 2.58], [-0.7, 2.28]]);
    },
  },

  bunting: {
    size: [4.4, 0.8],
    draw: (c, u) => {
      const y = (x: number) => -(0.4 + 0.3 * (x / 2.1) ** 2) * u;
      c.strokeStyle = "#fffaf0";
      c.lineWidth = 0.035 * u;
      c.beginPath();
      for (let x = -2.1; x <= 2.1; x += 0.1) c.lineTo(x * u, y(x));
      c.stroke();
      [...RAINBOW_COLORS, ...RAINBOW_COLORS.slice(0, 5)].forEach((color, i) => {
        const x = -1.9 + i * 0.38;
        c.fillStyle = color;
        c.beginPath();
        c.moveTo((x - 0.14) * u, y(x - 0.14));
        c.lineTo((x + 0.14) * u, y(x + 0.14));
        c.lineTo(x * u, y(x) + 0.32 * u);
        c.fill();
      });
    },
  },
  stage: {
    size: [4.3, 4],
    draw: (c, u) => {
      // 奥の壁と、左右に開いた幕
      fillRect(c, "#f7c96b", -1.9 * u, -3.3 * u, 3.8 * u, 3.3 * u);
      fillRect(c, "#8b3a62", -1.7 * u, -3 * u, 3.4 * u, 2.8 * u);
      for (const side of [-1, 1]) {
        c.fillStyle = "#e2504a";
        c.beginPath();
        c.moveTo(side * 1.75 * u, -3 * u);
        c.lineTo(side * 0.75 * u, -3 * u);
        c.quadraticCurveTo(side * 0.95 * u, -1.6 * u, side * 1.5 * u, -1.2 * u);
        c.lineTo(side * 1.4 * u, -0.2 * u);
        c.lineTo(side * 1.75 * u, -0.2 * u);
        c.fill();
      }
      c.fillStyle = "#e2504a";
      c.beginPath();
      c.moveTo(-1.9 * u, -3.35 * u);
      c.lineTo(1.9 * u, -3.35 * u);
      for (let i = 0; i < 6; i++) c.arc((1.583 - i * 0.633) * u, -2.95 * u, 0.317 * u, 0, Math.PI);
      c.fill();
      fillRect(c, "#fff1c9", -2.05 * u, -3.55 * u, 4.1 * u, 0.28 * u);
      fillCircles(c, "#ff8d72", u, Array.from({ length: 11 }, (_, i) => [-1.85 + i * 0.37, 3.41, 0.07]));
      fillRect(c, "#b5713f", -2.05 * u, -0.25 * u, 4.1 * u, 0.25 * u);
    },
  },
  starOnStick: {
    size: [0.8, 1.2],
    draw: (c, u) => {
      fillRect(c, "#fff6df", -0.025 * u, -0.7 * u, 0.05 * u, 0.7 * u);
      c.fillStyle = "#ffd75e";
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = (i % 2 ? 0.15 : 0.32) * u;
        c.lineTo(Math.cos(angle) * radius, -0.82 * u + Math.sin(angle) * radius);
      }
      c.fill();
    },
  },

  balloonRed: balloon("#ff6f69"),
  balloonYellow: balloon("#ffce4f"),
  balloonMint: balloon("#63cfae"),
  cloud: cloud("#fffdf6"),
  cloudPink: cloud("#ffe6e4"),
  cloudGray: cloud("#a9b8c4"),
  cloudSmall: {
    size: [1.2, 0.55],
    draw: (c, u) => fillCircles(c, "#fffdf6", u, [[-0.3, 0.2, 0.18], [0.32, 0.2, 0.17], [0, 0.27, 0.25]]),
  },
  sun: { size: [1.2, 1.2], draw: (c, u) => fillCircles(c, "#ffc93c", u, [[0, 0.6, 0.48]]) },
  moon: {
    size: [1.2, 1.2],
    draw: (c, u) => {
      c.fillStyle = "#ffeeb5";
      c.beginPath();
      c.arc(0, -0.6 * u, 0.46 * u, -Math.PI * 0.62, Math.PI * 0.62);
      c.quadraticCurveTo(0.22 * u, -0.6 * u, Math.cos(-Math.PI * 0.62) * 0.46 * u, (-0.6 - 0.43) * u);
      c.fill();
    },
  },
  moonFace: {
    size: [1.2, 1.2],
    draw: (c, u) => {
      fillCircles(c, "#ffeeb5", u, [[0, 0.6, 0.48]]);
      c.shadowColor = "transparent";
      fillCircles(c, "#ffc9a8", u, [[-0.24, 0.52, 0.07], [0.24, 0.52, 0.07]]);
      drawFace(c, u, 0.62, 0.15);
    },
  },
  rainbow: {
    size: [6.4, 3.3],
    draw: (c, u) => {
      c.shadowColor = "transparent";
      c.lineWidth = 0.17 * u;
      c.globalAlpha = 0.9;
      RAINBOW_COLORS.forEach((color, i) => {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(0, 0, (3 - i * 0.165) * u, Math.PI, 0);
        c.stroke();
      });
    },
  },

  hillTeal: hill("#7fb7b0", 2.9),
  hillGreen: hill("#93c4b4", 2.4),
  hillLavender: hill("#a9b6dc", 3),
  hillOrange: hill("#dd9365", 2.8),
  hillPlum: hill("#b87a83", 3.3),
  hillCloud: hill("#f4f8ff", 1.7),
  hillPudding: hill("#ffd978", 2.8, "#a8622f"),
  hillStrawberry: hill("#ff9fb0", 3.3, "#fff6ee"),
  hillMint: hill("#a9dfc9", 2.5, "#fff6ee"),
} as const satisfies Record<string, Drawing>;

export type SceneryName = keyof typeof SCENERY;

export function paintScenery(name: SceneryName, unit: number): Sprite {
  return paint(SCENERY[name], unit);
}

export type FriendKind = "rabbit" | "bear" | "frog" | "chick" | "fox" | "mouse";

const FRIENDS: Record<FriendKind, { body: string; belly: string; ears: (c: CanvasRenderingContext2D, u: number) => void }> = {
  rabbit: {
    body: "#fff4ee",
    belly: "#ffd9dc",
    ears: (c, u) => {
      for (const side of [-1, 1]) {
        for (const [color, rx, ry] of [["#fff4ee", 0.09, 0.27], ["#ffb3bf", 0.045, 0.18]] as const) {
          c.fillStyle = color;
          c.beginPath();
          c.ellipse(side * 0.14 * u, -1.28 * u, rx * u, ry * u, side * 0.14, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
  },
  bear: {
    body: "#b57a4a",
    belly: "#e9c79c",
    ears: (c, u) => {
      fillCircles(c, "#b57a4a", u, [[-0.25, 1.13, 0.12], [0.25, 1.13, 0.12]]);
      fillCircles(c, "#e9c79c", u, [[-0.25, 1.13, 0.06], [0.25, 1.13, 0.06]]);
    },
  },
  frog: {
    body: "#6cc069",
    belly: "#e3f3b4",
    ears: (c, u) => {
      fillCircles(c, "#6cc069", u, [[-0.17, 1.15, 0.13], [0.17, 1.15, 0.13]]);
      fillCircles(c, "#ffffff", u, [[-0.17, 1.17, 0.085], [0.17, 1.17, 0.085]]);
      fillCircles(c, "#2b2a33", u, [[-0.16, 1.17, 0.045], [0.18, 1.17, 0.045]]);
    },
  },
  chick: {
    body: "#ffd94f",
    belly: "#fff0a8",
    ears: (c, u) => {
      c.strokeStyle = "#f0a632";
      c.lineWidth = 0.05 * u;
      c.beginPath();
      for (const lean of [-0.12, 0, 0.12]) {
        c.moveTo(0, -1.12 * u);
        c.lineTo(lean * u, -1.27 * u);
      }
      c.stroke();
    },
  },
  fox: {
    body: "#ef8b3e",
    belly: "#fff2de",
    ears: (c, u) => {
      for (const side of [-1, 1]) {
        c.fillStyle = "#ef8b3e";
        c.beginPath();
        c.moveTo(side * 0.32 * u, -0.95 * u);
        c.lineTo(side * 0.29 * u, -1.38 * u);
        c.lineTo(side * 0.05 * u, -1.12 * u);
        c.fill();
      }
    },
  },
  mouse: {
    body: "#a9b2c0",
    belly: "#eef0f4",
    ears: (c, u) => {
      fillCircles(c, "#a9b2c0", u, [[-0.29, 1.18, 0.2], [0.29, 1.18, 0.2]]);
      fillCircles(c, "#ffc2cb", u, [[-0.29, 1.18, 0.12], [0.29, 1.18, 0.12]]);
    },
  },
};

export function paintFriend(kind: FriendKind, unit: number): Sprite {
  const { body, belly, ears } = FRIENDS[kind];
  return paint(
    {
      size: [1.1, 1.65],
      draw: (c, u) => {
        ears(c, u);
        c.fillStyle = body;
        c.beginPath();
        c.ellipse(-0.14 * u, -0.05 * u, 0.12 * u, 0.06 * u, 0, 0, Math.PI * 2);
        c.ellipse(0.14 * u, -0.05 * u, 0.12 * u, 0.06 * u, 0, 0, Math.PI * 2);
        c.ellipse(-0.33 * u, -0.42 * u, 0.13 * u, 0.065 * u, -0.6, 0, Math.PI * 2);
        c.ellipse(0.33 * u, -0.42 * u, 0.13 * u, 0.065 * u, 0.6, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.ellipse(0, -0.34 * u, 0.28 * u, 0.32 * u, 0, 0, Math.PI * 2);
        c.fill();
        c.shadowColor = "transparent";
        c.fillStyle = belly;
        c.beginPath();
        c.ellipse(0, -0.3 * u, 0.17 * u, 0.2 * u, 0, 0, Math.PI * 2);
        c.fill();
        fillCircles(c, body, u, [[0, 0.86, 0.34]]);
        fillCircles(c, "#ff9d92", u, [[-0.22, 0.79, 0.055], [0.22, 0.79, 0.055]]);
        if (kind === "fox") fillCircles(c, belly, u, [[0, 0.74, 0.15]]);
        if (kind === "chick") {
          drawFace(c, u, 0.9, 0.14, false);
          c.fillStyle = "#f08a2c";
          c.beginPath();
          c.moveTo(-0.08 * u, -0.82 * u);
          c.lineTo(0.08 * u, -0.82 * u);
          c.lineTo(0, -0.72 * u);
          c.fill();
        } else if (kind === "frog") {
          drawSmile(c, u, 0.86, 0.15);
        } else {
          drawFace(c, u, 0.9, 0.13);
        }
      },
    },
    unit,
  );
}

function paint({ size, draw }: Drawing, unit: number): Sprite {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const margin = 6;
  const width = size[0] * unit + margin * 2;
  const height = size[1] * unit + margin;
  const canvas = createCanvas(width * ratio, height * ratio);
  const context = getContext(canvas);
  context.scale(ratio, ratio);
  context.translate(width / 2, height);
  context.shadowColor = "rgba(20, 50, 50, 0.28)";
  context.shadowBlur = 4 * ratio;
  context.shadowOffsetY = 1.5 * ratio;
  draw(context, unit);
  return { canvas, width, height };
}

function drawFace(c: CanvasRenderingContext2D, u: number, y: number, eyes: number, smile = true): void {
  fillCircles(c, "#2b2a33", u, [[-eyes, y, 0.04], [eyes, y, 0.04]]);
  if (smile) drawSmile(c, u, y - 0.06, 0.07);
}

function drawSmile(c: CanvasRenderingContext2D, u: number, y: number, radius: number): void {
  c.strokeStyle = "#2b2a33";
  c.lineWidth = 0.032 * u;
  c.lineCap = "round";
  c.beginPath();
  c.arc(0, -y * u, radius * u, Math.PI * 0.15, Math.PI * 0.85);
  c.stroke();
}

/** スポンジとクリームを重ねた、いちごのケーキの家。 */
function drawCakeHouse(c: CanvasRenderingContext2D, u: number): void {
  for (const [half, bottom, height] of [[0.82, 0, 0.95], [0.62, 0.95, 0.65]]) {
    fillRect(c, "#f3c77f", -half * u, -(bottom + height) * u, half * 2 * u, height * u);
    c.save();
    c.shadowColor = "transparent";
    fillRect(c, "#ff9fb0", -half * u, -(bottom + height * 0.42) * u, half * 2 * u, 0.09 * u);
    c.restore();
    // 上からたれたクリーム
    c.fillStyle = "#fffaf0";
    c.beginPath();
    c.rect(-(half + 0.04) * u, -(bottom + height + 0.06) * u, (half + 0.04) * 2 * u, 0.2 * u);
    const drops = 6;
    const radius = (half + 0.04) / drops;
    for (let i = 0; i < drops; i++) {
      const x = -(half + 0.04) + radius * (2 * i + 1);
      c.moveTo((x + radius) * u, -(bottom + height - 0.14) * u);
      c.arc(x * u, -(bottom + height - 0.14) * u, radius * u, 0, Math.PI);
    }
    c.fill();
  }
  fillCircles(c, "#e2453a", u, [[-0.4, 1.74, 0.13], [0, 1.78, 0.16], [0.4, 1.74, 0.13]]);
  c.fillStyle = "#7a4630";
  c.beginPath();
  c.arc(0, -0.42 * u, 0.2 * u, Math.PI, 0);
  c.lineTo(0.2 * u, 0);
  c.lineTo(-0.2 * u, 0);
  c.fill();
  fillCircles(c, "#ffe9a8", u, [[-0.53, 0.52, 0.13], [0.53, 0.52, 0.13], [0, 1.24, 0.13]]);
}

function pine(color: string): Drawing {
  return {
    size: [1.7, 3],
    draw: (c, u) => {
      fillRect(c, "#7a5233", -0.1 * u, -0.5 * u, 0.2 * u, 0.5 * u);
      for (const [bottom, half, height] of [[0.35, 0.82, 1.15], [0.95, 0.64, 1.05], [1.6, 0.46, 1.3]]) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(-half * u, -bottom * u);
        c.lineTo(0, -(bottom + height) * u);
        c.lineTo(half * u, -bottom * u);
        c.closePath();
        c.fill();
      }
    },
  };
}

function roundTree(color: string, fruit?: string): Drawing {
  return {
    size: [1.9, 2.5],
    draw: (c, u) => {
      fillRect(c, "#8a5d39", -0.1 * u, -1.1 * u, 0.2 * u, 1.1 * u);
      fillCircles(c, color, u, [[-0.42, 1.25, 0.46], [0.42, 1.25, 0.46], [0, 1.7, 0.68]]);
      if (fruit) fillCircles(c, fruit, u, [[-0.5, 1.3, 0.1], [0.45, 1.2, 0.1], [-0.05, 1.45, 0.1], [0.3, 1.8, 0.1], [-0.3, 1.95, 0.1]]);
    },
  };
}

function bush(color: string, blossom?: string): Drawing {
  return {
    size: [1.3, 0.65],
    draw: (c, u) => {
      c.beginPath();
      c.rect(-u, -u, 2 * u, u);
      c.clip();
      fillCircles(c, color, u, [[-0.34, 0.1, 0.28], [0.34, 0.1, 0.28], [0, 0.2, 0.38]]);
      if (blossom) fillCircles(c, blossom, u, [[-0.32, 0.2, 0.15], [0.33, 0.2, 0.15], [0.02, 0.38, 0.17]]);
    },
  };
}

function flower(color: string): Drawing {
  return {
    size: [0.5, 0.62],
    draw: (c, u) => {
      fillRect(c, "#3f8a55", -0.025 * u, -0.38 * u, 0.05 * u, 0.38 * u);
      const petals = Array.from({ length: 5 }, (_, i) => {
        const angle = (i / 5) * Math.PI * 2;
        return [Math.cos(angle) * 0.1, 0.42 + Math.sin(angle) * 0.1, 0.085] as const;
      });
      fillCircles(c, color, u, petals);
      fillCircles(c, "#f0a91c", u, [[0, 0.42, 0.065]]);
    },
  };
}

function grass(color: string): Drawing {
  return {
    size: [0.9, 0.55],
    draw: (c, u) => {
      c.fillStyle = color;
      for (const [x, lean, height] of [[-0.28, -0.1, 0.34], [-0.12, -0.04, 0.48], [0.04, 0.05, 0.52], [0.2, 0.12, 0.36]]) {
        c.beginPath();
        c.moveTo((x - 0.07) * u, 0);
        c.quadraticCurveTo(x * u, -height * 0.6 * u, (x + lean) * u, -height * u);
        c.quadraticCurveTo((x + 0.08) * u, -height * 0.5 * u, (x + 0.08) * u, 0);
        c.fill();
      }
    },
  };
}

function lollipop(color: string): Drawing {
  return {
    size: [1.4, 2.6],
    draw: (c, u) => {
      fillRect(c, "#fffaf0", -0.05 * u, -1.5 * u, 0.1 * u, 1.5 * u);
      fillCircles(c, color, u, [[0, 1.9, 0.6]]);
      c.shadowColor = "transparent";
      c.strokeStyle = "#fffaf0";
      c.lineWidth = 0.11 * u;
      c.lineCap = "round";
      c.beginPath();
      for (let angle = 0; angle < Math.PI * 4.4; angle += 0.2) {
        const radius = angle * 0.036 * u;
        c.lineTo(Math.cos(angle) * radius, -1.9 * u + Math.sin(angle) * radius);
      }
      c.stroke();
    },
  };
}

function cupcake(cream: string): Drawing {
  return {
    size: [0.9, 0.95],
    draw: (c, u) => {
      c.fillStyle = "#c97f4a";
      c.beginPath();
      c.moveTo(-0.3 * u, -0.38 * u);
      c.lineTo(0.3 * u, -0.38 * u);
      c.lineTo(0.22 * u, 0);
      c.lineTo(-0.22 * u, 0);
      c.fill();
      fillCircles(c, cream, u, [[-0.18, 0.46, 0.17], [0.18, 0.46, 0.17], [0, 0.6, 0.2]]);
      fillCircles(c, "#e2453a", u, [[0, 0.82, 0.075]]);
    },
  };
}

function candy(color: string): Drawing {
  return {
    size: [0.9, 0.5],
    draw: (c, u) => {
      c.fillStyle = color;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(side * 0.12 * u, -0.22 * u);
        c.lineTo(side * 0.4 * u, -0.38 * u);
        c.lineTo(side * 0.4 * u, -0.06 * u);
        c.fill();
      }
      fillCircles(c, color, u, [[0, 0.22, 0.2]]);
      fillCircles(c, "#fff6ea", u, [[-0.05, 0.27, 0.06]]);
    },
  };
}

function balloon(color: string): Drawing {
  return {
    size: [0.9, 1.9],
    draw: (c, u) => {
      c.strokeStyle = "rgba(255, 253, 246, 0.9)";
      c.lineWidth = 0.025 * u;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(0.08 * u, -0.5 * u, 0, -0.95 * u);
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, -1.4 * u, 0.36 * u, 0.43 * u, 0, 0, Math.PI * 2);
      c.moveTo(0, -1.02 * u);
      c.lineTo(-0.08 * u, -0.92 * u);
      c.lineTo(0.08 * u, -0.92 * u);
      c.fill();
      c.shadowColor = "transparent";
      c.fillStyle = "rgba(255, 255, 255, 0.55)";
      c.beginPath();
      c.ellipse(-0.14 * u, -1.55 * u, 0.06 * u, 0.12 * u, 0.4, 0, Math.PI * 2);
      c.fill();
    },
  };
}

function cloud(color: string): Drawing {
  return {
    size: [2, 0.8],
    draw: (c, u) => fillCircles(c, color, u, [[-0.55, 0.3, 0.25], [0.55, 0.3, 0.27], [-0.15, 0.42, 0.34], [0.25, 0.38, 0.3]]),
  };
}

/** topping を渡すと、頂上からとろりとかかったソースやクリームを重ねる。 */
function hill(color: string, height: number, topping?: string): Drawing {
  return {
    size: [6.4, height],
    draw: (c, u) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-3.2 * u, 0);
      c.quadraticCurveTo(-1.4 * u, -0.2 * u, -0.7 * u, -height * 0.75 * u);
      c.quadraticCurveTo(0, -height * 1.2 * u, 0.7 * u, -height * 0.75 * u);
      c.quadraticCurveTo(1.4 * u, -0.2 * u, 3.2 * u, 0);
      c.closePath();
      c.fill();
      if (!topping) return;
      c.clip();
      c.shadowColor = "transparent";
      c.fillStyle = topping;
      c.beginPath();
      c.moveTo(-1.2 * u, -height * u);
      c.lineTo(1.2 * u, -height * u);
      for (let i = 0; i < 6; i++) c.arc((1 - i * 0.4) * u, -height * (i % 2 ? 0.7 : 0.6) * u, 0.2 * u, 0, Math.PI);
      c.fill();
    },
  };
}

function fillRect(c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

/** circles は [x, 下からの高さ, 半径] を u 単位で並べたもの。 */
function fillCircles(
  c: CanvasRenderingContext2D,
  color: string,
  u: number,
  circles: readonly (readonly number[])[],
): void {
  c.fillStyle = color;
  c.beginPath();
  for (const [x, y, radius] of circles) {
    c.moveTo((x + radius) * u, -y * u);
    c.arc(x * u, -y * u, radius * u, 0, Math.PI * 2);
  }
  c.fill();
}
