import { createCanvas, getContext } from "@/lib/image/loadImage";
import { clamp } from "@/lib/image/pixelMath";

/** シェア用の動画(または画像)の大きさ。スマホの縦画面いっぱいに見える 9:16。 */
const WIDTH = 720;
const HEIGHT = 1280;
const PHOTO_SECONDS = 1.7;
const DANCE_SECONDS = 7.5;
const FLASH_SECONDS = 0.35;
const FRAMES_PER_SECOND = 30;
const VIDEO_BITS_PER_SECOND = 5_000_000;
/** 録画を終えたのに、データが届かない端末を待つ上限(ミリ秒)。 */
const FINISH_TIMEOUT = 6000;
/** 画像のときに、絵がとびだして落ち着くまで待つ時間(秒)。 */
const STILL_SECONDS = 1.6;

const TITLE = "ぼくのとびだす絵";
const PHOTO_CAPTION = "かみに かいた えが…";
const DANCE_CAPTION = "とびだした！";

export interface Clip {
  blob: Blob;
  kind: "video" | "image";
}

export interface ClipSource {
  /** ダンスの舞台の canvas。 */
  stage: HTMLCanvasElement;
  /** 最初に見せる、紙に描いた絵の写真。 */
  photo: HTMLImageElement | null;
  /** 音楽。鳴っていなければ null で、音のない動画になる。 */
  audio: MediaStream | null;
  /** 絵が本からとびだす動きを、最初からやり直す。 */
  replay: () => void;
}

/** 途中で画面を離れたり、とじたりしたときの例外。 */
export class ClipCancelled extends Error {}

interface Format {
  mimeType: string;
  withAudio: boolean;
}

/**
 * Xは webm を受け付けないので、MP4(H.264)で録れるときだけ動画にする。
 * どれも使えない端末では null を返し、画像に切り替える。
 */
function chooseFormat(): Format | null {
  if (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  const supports = (type: string) => MediaRecorder.isTypeSupported(type);
  if (supports("video/mp4;codecs=avc1.42E01F,mp4a.40.2")) {
    return { mimeType: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", withAudio: true };
  }
  // 古いSafariは細かい指定に答えないが、MP4なら必ず H.264 で録る
  if (supports("video/mp4") && !supports("video/webm") && !supports("video/mp4;codecs=vp9")) {
    return { mimeType: "video/mp4", withAudio: true };
  }
  if (supports("video/mp4;codecs=avc1.42E01F")) return { mimeType: "video/mp4;codecs=avc1.42E01F", withAudio: false };
  return null;
}

/** 踊っている絵を、シェア用の動画にする。動画にできない端末や、録画に失敗したときは画像にする。 */
export async function createClip(
  source: ClipSource,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<Clip> {
  await loadFonts();
  const format = chooseFormat();
  if (format) {
    try {
      return { blob: await recordVideo(source, format, onProgress, signal), kind: "video" };
    } catch (error) {
      if (error instanceof ClipCancelled) throw error;
      console.warn("[share] 動画にできないため、画像に切り替えます。", error);
    }
  }
  return { blob: await takePicture(source, onProgress, signal), kind: "image" };
}

async function recordVideo(
  source: ClipSource,
  { mimeType, withAudio }: Format,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const context = getContext(canvas);
  const photoSeconds = source.photo ? PHOTO_SECONDS : 0;
  drawFrame(context, source, 0, photoSeconds);

  const stream = canvas.captureStream(FRAMES_PER_SECOND);
  if (withAudio) for (const track of source.audio?.getAudioTracks() ?? []) stream.addTrack(track);
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: VIDEO_BITS_PER_SECOND });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const finished = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("recording failed"));
    });
    finished.catch(() => undefined);
    recorder.start();
    try {
      const total = photoSeconds + DANCE_SECONDS;
      let replayed = false;
      await animate(total, signal, (time) => {
        if (!replayed && time >= photoSeconds) {
          replayed = true;
          source.replay();
        }
        drawFrame(context, source, time, photoSeconds);
        onProgress(time / total);
      });
    } finally {
      if (recorder.state !== "inactive") recorder.stop();
    }
    await Promise.race([
      finished,
      new Promise((_, reject) => setTimeout(() => reject(new Error("recording did not finish")), FINISH_TIMEOUT)),
    ]);
    const blob = new Blob(chunks, { type: "video/mp4" });
    if (blob.size === 0) throw new Error("recording is empty");
    return blob;
  } finally {
    for (const track of stream.getVideoTracks()) track.stop();
  }
}

async function takePicture(
  source: ClipSource,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  source.replay();
  await animate(STILL_SECONDS, signal, (time) => onProgress(time / STILL_SECONDS));
  const canvas = createCanvas(WIDTH, HEIGHT);
  drawFrame(getContext(canvas), source, STILL_SECONDS, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("picture is empty"))), "image/jpeg", 0.92);
  });
}

/** seconds の間、毎フレーム draw を呼ぶ。画面を離れると絵が止まってしまうので、そこで中止する。 */
function animate(seconds: number, signal: AbortSignal, draw: (time: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now();
    let handle = 0;
    const cancel = () => finish(() => reject(new ClipCancelled()));
    const cancelWhenHidden = () => {
      if (document.hidden) cancel();
    };
    const finish = (settle: () => void) => {
      cancelAnimationFrame(handle);
      signal.removeEventListener("abort", cancel);
      document.removeEventListener("visibilitychange", cancelWhenHidden);
      settle();
    };
    const tick = () => {
      const time = (performance.now() - startedAt) / 1000;
      try {
        draw(Math.min(time, seconds));
      } catch (error) {
        finish(() => reject(error));
        return;
      }
      if (time >= seconds) finish(resolve);
      else handle = requestAnimationFrame(tick);
    };
    signal.addEventListener("abort", cancel);
    document.addEventListener("visibilitychange", cancelWhenHidden);
    if (signal.aborted) cancel();
    else handle = requestAnimationFrame(tick);
  });
}

/** 文字の形が届く前に描くと別の書体になるので、先に読み込む。届かなければ、そのまま進む。 */
async function loadFonts(): Promise<void> {
  const load = document.fonts.load('60px "Yusei Magic"', TITLE + PHOTO_CAPTION + DANCE_CAPTION);
  await Promise.race([load, new Promise((resolve) => setTimeout(resolve, 2000))]).catch(() => undefined);
}

function drawFrame(context: CanvasRenderingContext2D, source: ClipSource, time: number, photoSeconds: number): void {
  if (source.photo && time < photoSeconds) {
    drawPhoto(context, source.photo, time / photoSeconds);
    // 最初のコマは一覧に出る画像になりやすいので、文字も初めから見せる
    drawCaption(context, PHOTO_CAPTION, 1);
  } else {
    const danced = time - photoSeconds;
    drawStage(context, source.stage);
    drawCaption(context, DANCE_CAPTION, clamp((danced - 0.3) / 0.25, 0, 1) * clamp((2.8 - danced) / 0.4, 0, 1));
    if (source.photo && danced < FLASH_SECONDS) {
      context.fillStyle = `rgba(255, 250, 225, ${1 - danced / FLASH_SECONDS})`;
      context.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }
  drawTitle(context);
}

function drawStage(context: CanvasRenderingContext2D, stage: HTMLCanvasElement): void {
  if (!stage.width || !stage.height) return;
  // すき間ができない大きさに広げ、横は中央、縦は絵のある少し上寄りを残す
  const scale = Math.max(WIDTH / stage.width, HEIGHT / stage.height);
  const width = stage.width * scale;
  const height = stage.height * scale;
  context.drawImage(stage, (WIDTH - width) / 2, (HEIGHT - height) * 0.35, width, height);
}

function drawPhoto(context: CanvasRenderingContext2D, photo: HTMLImageElement, progress: number): void {
  context.fillStyle = "#123f45";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const zoom = Math.min((WIDTH * 0.8) / photo.naturalWidth, (HEIGHT * 0.6) / photo.naturalHeight);
  const width = photo.naturalWidth * zoom;
  const height = photo.naturalHeight * zoom;
  context.save();
  context.translate(WIDTH / 2, HEIGHT * 0.52);
  context.rotate(-0.035);
  context.scale(0.94 + 0.08 * progress, 0.94 + 0.08 * progress);
  context.shadowColor = "rgba(4, 20, 24, 0.5)";
  context.shadowBlur = 30;
  context.shadowOffsetY = 14;
  context.fillStyle = "#fffdf6";
  context.fillRect(-width / 2 - 16, -height / 2 - 16, width + 32, height + 32);
  context.shadowColor = "transparent";
  context.drawImage(photo, -width / 2, -height / 2, width, height);
  context.restore();
}

function drawCaption(context: CanvasRenderingContext2D, text: string, alpha: number): void {
  if (alpha <= 0) return;
  context.save();
  context.globalAlpha = alpha;
  drawText(context, text, HEIGHT * 0.095, 68, "#ffc93c");
  context.restore();
}

function drawTitle(context: CanvasRenderingContext2D): void {
  drawText(context, TITLE, HEIGHT * 0.89, 62, "#fff9ea");
  drawText(context, window.location.host, HEIGHT * 0.94, 36, "#fff9ea");
}

function drawText(context: CanvasRenderingContext2D, text: string, y: number, size: number, color: string): void {
  context.save();
  context.font = `${size}px "Yusei Magic", "Zen Maru Gothic", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = size * 0.22;
  context.strokeStyle = "#0c2a33";
  context.strokeText(text, WIDTH / 2, y, WIDTH * 0.94);
  context.fillStyle = color;
  context.fillText(text, WIDTH / 2, y, WIDTH * 0.94);
  context.restore();
}
