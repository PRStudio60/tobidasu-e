import { BGM_PRESETS, DANCE_BGM } from "@/lib/audio/bgmPresets";
import { createCanvas, getContext } from "@/lib/image/loadImage";
import { clamp } from "@/lib/image/pixelMath";
import type { DancePresetId } from "@/lib/types";
import type { StepValues, WalkEffects, WalkPage, WalkStory } from "@/lib/walk/walkStories";
import { Chorus, type CompanionPicture } from "./companions";
import { createEmojiSprite, ParticleSystem } from "./particles";
import { getPreset, mixPose, REST_POSE, type DancePreset, type Pose } from "./presets";
import { createPuffyTexture } from "./sprite";
import { REACTIONS, type ReactionId } from "./reactions";
import { Bed, SceneProps, type PropLayer } from "./sceneProps";
import { paintScenery, type Sprite } from "./scenerySprites";
import { StageLayers } from "./stageLayers";
import { WalkFriends } from "./walkFriends";
import { finalePose, floatPose, partyPose, talkPose, walkPose } from "./walkPoses";
import { WALK_THEMES, type WalkThemeId } from "./walkThemes";
import { CHECKPOINT_COUNT, WalkWorld } from "./walkWorld";

export interface StageLayout {
  /** 絵が立つ床の高さ(画面の高さに対する比率)。 */
  floor: number;
  /** 絵の最大の高さ(同上)。 */
  spriteHeight: number;
  /** 電球かざりの位置(px)。 */
  lightsTop: number;
}

/** 踊りを合わせる音楽。 */
export interface MusicClock {
  beatsPerMinute: () => number;
  /** 現在位置(拍)。鳴っていないときは null で、内部の時計で踊る。 */
  currentBeat: () => number | null;
}

export interface DanceEngineOptions {
  layout: StageLayout;
  /** 省くと、いつもの曲の速さで踊る。 */
  music?: MusicClock;
  /** OSで「視差効果を減らす」が有効なとき、動きと粒子を控えめにする。 */
  reducedMotion: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** おさんぽ中の配置。頭上の吹き出しのために、床を下げて絵を小さくする。 */
export const WALK_LAYOUT = { floor: 0.72, spriteHeight: 0.28 } as const;

/**
 * 体の動かし方。
 * dance = いつものダンス / march = その場で足ぶみ(お話の準備中) / walk = 歩く
 * talk = 立ち止まって話す / finale = ゴールの決めポーズ
 */
type ActorMode = "dance" | "march" | "walk" | "talk" | "finale";

const SECONDS_PER_SCREEN = 3.2;
const LAYOUT_BLEND_SECONDS = 0.8;
const EXIT_SECONDS = 0.7;
/** 食べ物が口に入るまで。 */
const TAKE_SECONDS = 0.45;

const COLUMNS = 6;
const ROWS = 9;
const INTRO_SECONDS = 1.15;
const PRESET_BLEND_SECONDS = 0.35;
const EXTRUDE_STEPS = 5;
/** 描画解像度の段階。重い端末では自動で下げる。 */
const PIXEL_RATIOS = [2, 1.5, 1.1, 0.8];

/**
 * 1枚の絵を立体的に踊らせる描画エンジン。
 * 絵を格子状のメッシュに分け、各頂点を3Dで動かして透視投影し、三角形ごとに描く。
 * それを影・厚み・光彩として重ねることで、紙から飛び出したように見せる。
 */
export class DanceEngine {
  private readonly context: CanvasRenderingContext2D;
  private readonly body = createCanvas(1, 1);
  private readonly bodyContext = getContext(this.body);
  private readonly silhouette = createCanvas(1, 1);
  private readonly silhouetteContext = getContext(this.silhouette);
  private readonly soft = createCanvas(1, 1);
  private readonly softContext = getContext(this.soft);
  private readonly particles: ParticleSystem;
  private readonly chorus = new Chorus();

  private stage: StageLayers | null = null;
  private texture: HTMLCanvasElement | null = null;
  private width = 0;
  private height = 0;
  private quality = 0;
  private slowFrames = 0;

  private frameHandle = 0;
  private lastTime = 0;
  private beat = 0;
  private introTime = 0;
  private preset: DancePreset = getPreset("hop");
  private previousPose: Pose = REST_POSE;
  private lastPose: Pose = REST_POSE;
  private blendTime = PRESET_BLEND_SECONDS;

  private actor: ActorMode = "dance";
  private actorBeat = 0;
  private direction: 1 | -1 = 1;
  private world: WalkWorld | null = null;
  private theme: WalkThemeId = "classic";
  private storyPages: readonly WalkPage[] = [];
  private effects: WalkEffects = {};
  private friends: WalkFriends | null = null;
  private balloons: Sprite[] = [];
  private cloud: Sprite | null = null;
  private treats: readonly (HTMLCanvasElement | null)[] = [];
  private props: SceneProps | null = null;
  private readonly bed = new Bed();
  /** 着いた場面(0〜3)。まだどこにも着いていなければ -1。食べる・育つ・仲間が増える、はこの値で決まる。 */
  private reached = -1;
  /** 場面ごとの「食べられ具合」(0〜1)。 */
  private taken: number[] = [];
  private heroSize = 1;
  private hover = 0;
  /** 仲間が後ろに並べるよう、主人公を進む向きへ寄せる量(px)。 */
  private heroShift = 0;
  private reaction: { id: ReactionId; time: number } | null = null;
  /** 0 = ダンスの舞台、1〜4 = 各チェックポイント。 */
  private camera = 0;
  private journey: { from: number; to: number; time: number; duration: number; onArrive: () => void } | null = null;
  private paused = false;
  private finished = false;
  /** 0 = ダンスの配置、1 = おさんぽの配置。 */
  private layoutBlend = 0;
  /** ダンスへ戻るときの、舞台が浮かび上がる割合(0〜1)。戻っていないときは null。 */
  private returning: number | null = null;

  private tiltTarget: Point = { x: 0, y: 0 };
  private tilt: Point = { x: 0, y: 0 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: DanceEngineOptions,
  ) {
    this.context = getContext(canvas);
    this.particles = new ParticleSystem(options.reducedMotion ? 14 : 46);
  }

  setPicture(source: CanvasImageSource, width: number, height: number): void {
    this.texture = createPuffyTexture(source, width, height);
    this.introTime = 0;
  }

  /** 録画に使う、描画先の canvas。 */
  get view(): HTMLCanvasElement {
    return this.canvas;
  }

  /** 本からとびだす動きを、もう一度最初から見せる。 */
  replayIntro(): void {
    this.introTime = 0;
  }

  /** 主役の左右で一緒に踊る作品。空にすると主役だけになる。 */
  setCompanions(pictures: readonly CompanionPicture[]): void {
    this.chorus.setPictures(pictures);
  }

  setPreset(id: DancePresetId): void {
    if (id === this.preset.id) return;
    this.previousPose = this.lastPose;
    this.blendTime = 0;
    this.preset = getPreset(id);
  }

  /** お話の準備ができるまで、右を向いて足ぶみする。背景もここで用意する。 */
  prepareWalk(theme: WalkThemeId): void {
    this.returning = null;
    this.camera = 0;
    this.journey = null;
    this.paused = false;
    this.direction = 1;
    this.reached = -1;
    this.heroShift = 0;
    this.storyPages = [];
    this.treats = [];
    this.props = null;
    this.effects = {};
    this.friends = null;
    this.balloons = [];
    this.cloud = null;
    if (!this.world || theme !== this.theme) {
      this.theme = theme;
      this.world = this.createWorld();
    }
    this.setActor("march");
  }

  setStory({ pages, effects }: WalkStory): void {
    this.storyPages = pages;
    this.effects = effects;
    this.treats = pages.map(({ treat }) => (treat ? createEmojiSprite(treat.emoji, 160) : null));
    this.taken = pages.map(() => 0);
    this.heroSize = effects.sizes?.[0] ?? 1;
    this.hover = effects.hover?.[0] ?? 0;
    this.createSceneSprites();
  }

  /** タップへの反応。歩く・話すなどの動きに重ねるので、お話は止まらない。続けて押すと次の反応に替わる。 */
  react(id: ReactionId): void {
    if (!this.texture) return;
    // 前の反応の途中からでも、なめらかにつなぐ
    this.previousPose = this.lastPose;
    this.blendTime = 0;
    this.reaction = { id, time: 0 };
    this.friends?.hop();
    const { shape, count } = REACTIONS[id];
    const { x, y, radius } = this.heroCircle(this.texture);
    this.particles.burst(Math.round(count * (this.options.reducedMotion ? 0.5 : 1)), x, y, radius, shape);
  }

  /**
   * 着いた場面で吹き出しを出す位置(画面に対する割合)。
   * bottom は頭の少し上の高さ(下から)、x は主人公の左右の位置。
   */
  bubbleAnchor(): { x: number; bottom: number } {
    const step = this.reached + 1;
    const height = this.texture ? this.walkSize(this.texture, this.effects.sizes?.[step] ?? 1).height : 0;
    const hover = this.effects.hover?.[step] ?? 0;
    return {
      x: 0.5 + this.heroShiftTarget() / this.width,
      bottom: 1 - WALK_LAYOUT.floor + height / this.height + hover + 0.03,
    };
  }

  /** checkpoint(0〜3)まで歩き、着いたら onArrive を1回呼ぶ。途中で行き先を変えてもよい。 */
  walkTo(checkpoint: number, onArrive: () => void): void {
    const to = clamp(checkpoint, 0, CHECKPOINT_COUNT - 1) + 1;
    const distance = Math.abs(to - this.camera);
    this.direction = to >= this.camera ? 1 : -1;
    // 戻るときは、行き先とその先で食べたもの・増えた仲間を元に戻してから歩く
    this.reached = Math.min(this.reached, checkpoint - 1);
    this.finished = false;
    this.journey = {
      from: this.camera,
      to,
      time: 0,
      duration: SECONDS_PER_SCREEN * Math.min(1.25, Math.max(0.2, distance)),
      onArrive,
    };
    this.setActor("walk");
  }

  /** 歩いている途中なら立ち止まり、再開すると続きから歩く。 */
  setWalkPaused(paused: boolean): void {
    this.paused = paused;
    if (this.journey) this.setActor(paused ? "talk" : "walk");
  }

  /** ゴールの演出。まだ歩いている途中なら、着いてから始める。 */
  finishWalk(): void {
    if (this.journey) {
      this.journey.onArrive = () => this.finishWalk();
      return;
    }
    this.finished = true;
    this.setActor("finale");
  }

  returnToDance(): void {
    if (this.actor === "dance") return;
    this.journey = null;
    this.paused = false;
    this.returning = 0;
    this.finished = false;
    this.reaction = null;
    this.setActor("dance");
  }

  private setActor(mode: ActorMode): void {
    this.previousPose = this.lastPose;
    this.blendTime = 0;
    this.actor = mode;
    this.actorBeat = 0;
  }

  /** 傾き。x, y とも -1〜1。 */
  setTilt(x: number, y: number): void {
    this.tiltTarget = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    this.rebuild();
    if (this.world) {
      this.world = this.createWorld();
      this.createSceneSprites();
    }
  }

  start(): void {
    if (this.frameHandle) return;
    this.lastTime = 0;
    this.frameHandle = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frameHandle);
    this.frameHandle = 0;
  }

  private get pixelRatio(): number {
    return Math.min(window.devicePixelRatio || 1, PIXEL_RATIOS[this.quality]);
  }

  private get floorY(): number {
    return this.height * this.options.layout.floor;
  }

  /** 床の位置が下がった分(px)。舞台とマップをまとめて動かす。 */
  private get floorShift(): number {
    return this.height * (WALK_LAYOUT.floor - this.options.layout.floor) * ease(this.layoutBlend);
  }

  private createWorld(): WalkWorld {
    return new WalkWorld(this.width, this.height, this.height * WALK_LAYOUT.floor, WALK_THEMES[this.theme]);
  }

  /** 仲間・風船・場面に置くもの。画面の大きさに合わせて描くので、大きさが変わったら作り直す。 */
  private createSceneSprites(): void {
    const { friends, friendsHide = false, balloons, cloudRide } = this.effects;
    const unit = this.height * 0.1;
    this.friends = friends ? new WalkFriends(friends, friendsHide, unit) : null;
    this.balloons = balloons
      ? (["balloonRed", "balloonYellow", "balloonMint"] as const).map((name) => paintScenery(name, unit))
      : [];
    this.cloud = cloudRide ? paintScenery("cloud", unit * 1.5) : null;
    this.props = new SceneProps(this.storyPages, unit);
  }

  private rebuild(): void {
    const ratio = this.pixelRatio;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.stage = new StageLayers(this.width, this.height, this.floorY, ratio);
  }

  private readonly tick = (time: number): void => {
    this.frameHandle = requestAnimationFrame(this.tick);
    const elapsed = this.lastTime ? (time - this.lastTime) / 1000 : 1 / 60;
    this.lastTime = time;
    this.adaptQuality(elapsed);
    const delta = Math.min(elapsed, 0.05);
    this.advance(delta);
    this.render();
  };

  /** 30fpsを下回る状態が続いたら解像度を1段階下げる。 */
  private adaptQuality(elapsed: number): void {
    if (elapsed > 0.5) return; // タブ復帰直後などは対象外
    this.slowFrames = elapsed > 1 / 28 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames > 30 && this.quality < PIXEL_RATIOS.length - 1) {
      this.quality++;
      this.slowFrames = 0;
      this.rebuild();
    }
  }

  private advance(delta: number): void {
    const previousBeat = this.beat;
    const { music } = this.options;
    const beats = (delta * (music?.beatsPerMinute() ?? BGM_PRESETS[DANCE_BGM].beatsPerMinute)) / 60;
    this.beat += beats;
    const musicBeat = music?.currentBeat() ?? null;
    if (musicBeat !== null) {
      // 踊りは最長4拍で1周するので、4拍の中でのずれだけを少しずつ合わせる
      let gap = (((musicBeat - this.beat) % 4) + 4) % 4;
      if (gap > 2) gap -= 4;
      this.beat += gap * Math.min(1, delta * 6);
    }
    if (this.beat < 0) this.beat += 4;

    const follow = 1 - Math.exp(-9 * delta);
    this.tilt.x += (this.tiltTarget.x - this.tilt.x) * follow;
    this.tilt.y += (this.tiltTarget.y - this.tilt.y) * follow;
    this.blendTime += delta;

    this.actorBeat += beats;
    this.advanceWalk(delta);

    if (this.texture) {
      const before = this.introTime;
      this.introTime += delta;
      const { x: centerX, y: centerY, radius } = this.heroCircle(this.texture);
      const amount = this.options.reducedMotion ? 0.3 : 1;
      if (before < 0.42 && this.introTime >= 0.42) {
        this.particles.burst(Math.round(54 * amount), centerX, centerY, radius);
      }
      const beatIndex = Math.floor(this.beat);
      const beatChanged = beatIndex > Math.floor(previousBeat);
      if (beatChanged && this.actor === "finale" && !this.endsAsleep) {
        const jumped = Math.floor(this.actorBeat) % (this.effects.danceAtGoal ? 4 : Infinity) === 1;
        this.particles.burst(Math.round((jumped ? 60 : 7) * amount), centerX, centerY, radius);
      }
      if (beatChanged && this.actor === "dance" && this.introTime > INTRO_SECONDS) {
        const count = Math.round(this.preset.sparklesOnBeat(beatIndex) * amount);
        this.particles.burst(count, centerX, centerY, radius);
      }
    }
    this.chorus.update(delta);
    this.particles.update(delta);
  }

  private advanceWalk(delta: number): void {
    if (this.returning !== null) {
      this.returning += delta / EXIT_SECONDS;
      if (this.returning >= 1) {
        this.returning = null;
        this.camera = 0;
      }
    }
    this.advanceEffects(delta);
    const step = delta / LAYOUT_BLEND_SECONDS;
    const walking = this.actor !== "dance" && this.actor !== "march";
    this.layoutBlend = clamp(this.layoutBlend + (walking ? step : -step), 0, 1);

    const journey = this.journey;
    if (!journey || this.paused) return;
    journey.time += delta;
    const progress = clamp(journey.time / journey.duration, 0, 1);
    this.camera = journey.from + (journey.to - journey.from) * easeTravel(progress);
    if (progress >= 1) {
      this.journey = null;
      this.arrive(Math.round(journey.to) - 1);
      this.setActor("talk");
      journey.onArrive();
    }
  }

  /** 「おやすみなさい」で終わるお話は、ゴールでも眠ったままにする。 */
  private get endsAsleep(): boolean {
    return this.storyPages[this.storyPages.length - 1]?.bed ?? false;
  }

  private arrive(checkpoint: number): void {
    this.reached = checkpoint;
    if (!this.storyPages[checkpoint]?.treat || !this.texture) return;
    const { x, y, radius } = this.heroCircle(this.texture);
    this.particles.burst(this.options.reducedMotion ? 6 : 20, x, y, radius);
  }

  private stepValue(values: StepValues | undefined, fallback: number): number {
    return values?.[this.finished ? values.length - 1 : this.reached + 1] ?? fallback;
  }

  private heroShiftTarget(): number {
    const { friends } = this.effects;
    if (!friends || this.finished) return 0;
    const followers = Math.min(friends.length, this.reached + 1);
    return this.direction * Math.min(this.width * 0.15, 76) * (followers / friends.length);
  }

  private advanceEffects(delta: number): void {
    const follow = 1 - Math.exp(-4.5 * delta);
    this.heroSize += (this.stepValue(this.effects.sizes, 1) - this.heroSize) * follow;
    this.hover += (this.stepValue(this.effects.hover, 0) - this.hover) * follow;
    this.heroShift += ((this.actor === "dance" ? 0 : this.heroShiftTarget()) - this.heroShift) * follow;
    this.taken = this.taken.map((amount, index) => {
      return clamp(amount + (index <= this.reached ? delta : -delta) / TAKE_SECONDS, 0, 1);
    });
    this.friends?.update(delta, this.reached, this.finished);
    if (this.reaction) {
      this.reaction.time += delta;
      if (this.reaction.time >= REACTIONS[this.reaction.id].seconds) this.reaction = null;
    }
  }

  /** 主人公を囲む円。キラキラなどを散らす中心に使う。 */
  private heroCircle(texture: HTMLCanvasElement): { x: number; y: number; radius: number } {
    const size = this.spriteSize(texture);
    return {
      x: this.width / 2 + this.heroShift,
      y: this.floorY + this.floorShift - size.height * 0.5 - this.hoverHeight,
      radius: Math.max(size.width, size.height) * 0.5,
    };
  }

  private get hoverHeight(): number {
    return this.hover * this.height * ease(this.layoutBlend);
  }

  /** おさんぽ中の大きさ。scale は台本で決めた倍率で、画面の幅からは はみ出さない。 */
  private walkSize(texture: HTMLCanvasElement, scale: number): { width: number; height: number } {
    const aspect = texture.width / texture.height;
    const maxWidth = Math.min(0.92, 0.54 * scale) * this.width;
    const height = Math.min(this.height * WALK_LAYOUT.spriteHeight * scale, maxWidth / aspect);
    return { width: height * aspect, height };
  }

  private spriteSize(texture: HTMLCanvasElement): { width: number; height: number } {
    const aspect = texture.width / texture.height;
    const { spriteHeight } = this.options.layout;
    const danceHeight = Math.min(this.height * spriteHeight, (this.width * 0.74) / aspect);
    const walkHeight = this.walkSize(texture, this.heroSize).height;
    const height = danceHeight + (walkHeight - danceHeight) * ease(this.layoutBlend);
    return { width: height * aspect, height };
  }

  private actorPose(): Pose {
    switch (this.actor) {
      case "march":
      case "walk":
        return this.hover > 0.015 ? floatPose(this.beat, this.direction) : walkPose(this.beat, this.direction);
      case "talk": {
        const page = this.storyPages[Math.round(this.camera) - 1];
        return talkPose(this.paused || !page ? "walk" : page.animation, this.actorBeat);
      }
      case "finale":
        if (this.endsAsleep) return talkPose("sleep", this.actorBeat);
        return this.effects.danceAtGoal ? partyPose(this.actorBeat) : finalePose(this.actorBeat);
      case "dance":
        return this.preset.poseAt(this.beat);
    }
  }

  private currentPose(): Pose {
    let pose = this.actorPose();
    if (this.reaction) {
      const { seconds, apply } = REACTIONS[this.reaction.id];
      pose = apply(pose, this.reaction.time / seconds);
    }
    if (this.options.reducedMotion) pose = mixPose(REST_POSE, { ...pose, yaw: Math.sin(pose.yaw) }, 0.4);
    const blend = clamp(this.blendTime / PRESET_BLEND_SECONDS, 0, 1);
    if (blend < 1) pose = mixPose(this.previousPose, pose, blend);
    const awake = clamp((this.introTime - INTRO_SECONDS * 0.75) / 0.4, 0, 1);
    pose = mixPose(REST_POSE, pose, awake);
    this.lastPose = pose;
    return pose;
  }

  private render(): void {
    const { context, stage, width, height } = this;
    if (!stage) return;
    const ratio = this.canvas.width / width;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const shift = this.floorShift;
    const snow = this.returning ?? 1 - clamp(this.camera / 0.7, 0, 1);

    if (this.camera > 0 && this.world) this.renderWalk(this.world, stage);
    else this.renderStage(stage, shift);
    this.particles.draw(context, width, height, this.tilt.x, this.tilt.y, false, snow);
    if (this.texture && this.camera === 0) {
      const hero = this.spriteSize(this.texture);
      this.chorus.draw(context, {
        width,
        height,
        floorY: this.floorY + shift,
        beat: this.beat,
        tiltX: this.tilt.x,
        heroWidth: hero.width,
        heroHeight: hero.height,
        reducedMotion: this.options.reducedMotion,
      });
    }
    if (this.texture) this.renderPicture(this.texture, ratio);
    if (this.camera > 0 && this.world) {
      context.save();
      context.globalAlpha = 1 - (this.returning ?? 0);
      this.drawBed("blanket");
      this.drawProps("front");
      context.translate(0, shift - this.fullShift);
      this.world.drawForeground(context, this.camera, this.tilt.x, this.beat);
      context.restore();
    }
    this.particles.draw(context, width, height, this.tilt.x, this.tilt.y, true, snow);
  }

  private get fullShift(): number {
    return this.height * (WALK_LAYOUT.floor - this.options.layout.floor);
  }

  private renderStage(stage: StageLayers, shiftY: number): void {
    const { context, tilt } = this;
    stage.drawBackdrop(context, tilt.x, tilt.y, shiftY);
    stage.drawLights(context, this.beat, tilt.x, this.options.layout.lightsTop);
    context.save();
    context.translate(0, shiftY);
    stage.drawScenery(context, tilt.x, tilt.y);
    context.restore();
  }

  /** ダンスの舞台が左へ流れ、その続きとして横長マップが右から現れる。 */
  private renderWalk(world: WalkWorld, stage: StageLayers): void {
    const { context, camera, tilt } = this;
    const shift = this.floorShift;
    const worldShift = shift - this.fullShift;
    const leaving = clamp(1 - camera / 0.75, 0, 1);

    context.save();
    context.translate(0, worldShift);
    world.drawBackdrop(context, camera, tilt.x);
    context.restore();
    if (leaving > 0) {
      context.save();
      context.globalAlpha = leaving;
      stage.drawBackdrop(context, tilt.x, tilt.y, shift);
      context.restore();
    }
    this.drawProps("far");
    context.save();
    context.translate(0, worldShift);
    world.drawScenery(context, camera, tilt.x);
    context.restore();
    if (camera < 1.2) {
      context.save();
      context.translate(-camera * this.width, shift);
      stage.drawDeparting(context, camera, tilt.x, tilt.y);
      context.restore();
    }
    if (leaving > 0) {
      context.save();
      context.globalAlpha = leaving;
      stage.drawLights(context, this.beat, tilt.x + camera * 12, this.options.layout.lightsTop);
      context.restore();
    }
    context.save();
    context.translate(0, worldShift);
    this.drawWeather();
    world.drawEvening(context, camera);
    context.restore();
    this.drawProps("behind");
    this.drawBed("mattress");
    this.drawTreats();
    this.drawCompanions();

    if (this.returning !== null) {
      context.save();
      context.globalAlpha = ease(this.returning);
      this.renderStage(stage, shift);
      context.restore();
    }
  }

  /** 天気の悪い場面では、近づくほど空を曇らせる。 */
  private drawWeather(): void {
    const { context } = this;
    this.storyPages.forEach((page, index) => {
      if (!page.weather) return;
      const near = clamp(1.3 - Math.abs(this.camera - index - 1) * 2, 0, 1);
      if (near <= 0) return;
      context.fillStyle = `rgba(46, 66, 96, ${0.3 * near})`;
      context.fillRect(0, -60, this.width, this.height + 120);
      if (page.weather !== "thunder" || this.options.reducedMotion) return;
      // まぶしくないよう、4拍に1回だけ、うすく光らせる
      const flash = Math.max(0, 1 - (this.beat % 4) * 1.6);
      context.fillStyle = `rgba(255, 250, 214, ${0.3 * near * flash})`;
      context.fillRect(0, -60, this.width, this.height + 120);
    });
  }

  private drawProps(layer: PropLayer): void {
    this.props?.draw(this.context, layer, {
      width: this.width,
      height: this.height,
      floorY: this.floorY + this.floorShift,
      camera: this.camera,
      beat: this.beat,
      reached: this.reached,
      reducedMotion: this.options.reducedMotion,
    });
  }

  private drawBed(part: "mattress" | "blanket"): void {
    const { texture } = this;
    if (!texture) return;
    this.storyPages.forEach((page, index) => {
      const offset = (index + 1 - this.camera) * this.width;
      if (!page.bed || Math.abs(offset) > this.width * 1.2) return;
      const hero = this.walkSize(texture, this.effects.sizes?.[index + 1] ?? 1);
      this.bed.draw(this.context, part, this.width / 2 + offset, this.floorY + this.floorShift, hero);
    });
  }

  private drawTreats(): void {
    const floor = this.floorY + this.floorShift;
    const reach = Math.min(this.width * 0.37, this.height * 0.3);
    this.treats.forEach((sprite, index) => {
      const offset = (index + 1 - this.camera) * this.width;
      if (!sprite || Math.abs(offset) > this.width * 1.2) return;
      const bob = Math.sin(this.beat * Math.PI * 0.5) * 4;
      const lift = this.storyPages[index].treat?.inSky ? this.height * 0.36 : 0;
      this.drawTreat(sprite, this.taken[index], this.width / 2 + offset + reach, floor + 6 + bob - lift);
    });
  }

  /** 道に置いた食べ物など。着くと主人公へ飛んでいき、小さくなって消える。 */
  private drawTreat(sprite: HTMLCanvasElement, taken: number, x: number, bottom: number): void {
    if (taken >= 1 || !this.texture) return;
    const hero = this.heroCircle(this.texture);
    const t = ease(taken);
    const size = this.height * 0.125 * (1 - 0.75 * t);
    const centerX = x + (hero.x - x) * t;
    const centerY = bottom - this.height * 0.0625 + (hero.y - bottom) * t - Math.sin(Math.PI * t) * this.height * 0.08;
    this.context.drawImage(sprite, centerX - size / 2, centerY - size / 2, size, size);
  }

  private drawCompanions(): void {
    if (!this.texture) return;
    const { context } = this;
    const hero = this.heroCircle(this.texture);
    this.friends?.draw(context, {
      width: this.width,
      floorY: this.floorY + this.floorShift,
      camera: this.camera,
      beat: this.beat,
      walking: this.journey !== null && !this.paused,
      direction: this.direction,
      actorX: hero.x,
      actorHalf: this.spriteSize(this.texture).width * 0.36,
    });

    // 乗っているくも。浮き上がるときに足元へ現れ、おりると消える
    if (this.cloud && this.hoverHeight > 1) {
      const { canvas, width, height } = this.cloud;
      const cloudWidth = Math.max(width, this.spriteSize(this.texture).width * 1.25);
      const cloudHeight = height * (cloudWidth / width);
      context.save();
      context.globalAlpha *= clamp(this.hover / 0.05, 0, 1);
      const top = this.floorY + this.floorShift - this.hoverHeight - cloudHeight * 0.45;
      context.drawImage(canvas, hero.x - cloudWidth / 2, top, cloudWidth, cloudHeight);
      context.restore();
    }

    // 風船は、もらったあとに体のうしろから伸びる
    const held = ease(this.taken[0] ?? 0);
    if (held <= 0) return;
    const lift = this.lastPose.jump * hero.radius * 2;
    this.balloons.forEach((sprite, index) => {
      const lean = (index - 1) * 0.42 + Math.sin(this.beat * Math.PI * 0.5 + index) * 0.06;
      context.save();
      context.translate(hero.x, hero.y + hero.radius * 0.1 - lift);
      context.rotate(lean);
      const height = sprite.height * held * 1.15;
      const width = sprite.width * held;
      context.drawImage(sprite.canvas, -width / 2, -height, width, height);
      context.restore();
    });
  }

  private renderPicture(texture: HTMLCanvasElement, ratio: number): void {
    const { context } = this;
    const pose = this.currentPose();
    const size = this.spriteSize(texture);
    const points = this.projectMesh(size, pose);
    const bounds = measure(points);

    this.drawBody(texture, points, bounds, pose, ratio);
    this.drawSilhouettes(ratio);
    this.drawGlow(bounds);
    this.drawFloorShadow(bounds, size, pose);

    // 厚み: 影色の輪郭を奥から少しずつずらして重ねる
    const thickness = size.height * 0.011;
    const shiftX = clamp(0.55 + this.tilt.x * 1.6 + Math.sin(pose.yaw) * 0.9, -2, 2) * thickness;
    const shiftY = (0.6 - this.tilt.y * 0.9) * thickness;
    for (let step = EXTRUDE_STEPS; step >= 1; step--) {
      const amount = (step / EXTRUDE_STEPS) * 2;
      context.drawImage(
        this.silhouette,
        bounds.x + shiftX * amount,
        bounds.y + shiftY * amount,
        bounds.width,
        bounds.height,
      );
    }
    context.drawImage(this.body, bounds.x, bounds.y, bounds.width, bounds.height);
  }

  /** メッシュの全頂点を動かし、画面上の位置へ投影する。 */
  private projectMesh(size: { width: number; height: number }, pose: Pose): Point[] {
    const { width: w, height: h } = size;
    const focal = Math.max(700, h * 2.6);
    const centerX = this.width / 2 + this.heroShift;
    const eyeHeight = h * 0.5;
    // 大きく育っても、画面の外まで跳ばないようにする
    const jumpUnit = h / Math.max(1, this.heroSize ** 1.5);
    const floorY = this.floorY + this.floorShift;

    // 登場: 本の上に寝ている状態から、ばねのように起き上がる
    const t = this.introTime / INTRO_SECONDS;
    const lying = t >= 1.6 ? 0 : Math.cos(t * 7.2) * Math.exp(-3.4 * t) * 1.45;
    const pitch = lying - this.tilt.y * 0.32;
    const globalYaw = this.tilt.x * 0.62;

    const points: Point[] = [];
    for (let row = 0; row <= ROWS; row++) {
      const v = row / ROWS;
      const up = 1 - v;
      for (let column = 0; column <= COLUMNS; column++) {
        const u = column / COLUMNS;
        let x = (u - 0.5) * w * pose.scaleX;
        let y = up * h * pose.scaleY;
        let z = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * h * 0.1;

        x += Math.sin(pose.wavePhase + up * 2.4) * pose.wave * h * up;

        [x, z] = rotate(x, z, pose.yaw + pose.twist * (up - 0.35));
        [x, y] = rotate(x, y, -pose.roll);
        x += pose.shiftX * h;
        y += pose.jump * jumpUnit + this.hoverHeight;
        [x, z] = rotate(x, z, globalYaw);
        [z, y] = rotate(z, y, -pitch);

        const scale = focal / Math.max(focal * 0.3, focal - z);
        points.push({
          x: centerX + x * scale - this.tilt.x * 6,
          y: floorY - eyeHeight - (y - eyeHeight) * scale,
        });
      }
    }
    return points;
  }

  private drawBody(
    texture: HTMLCanvasElement,
    points: Point[],
    bounds: Bounds,
    pose: Pose,
    ratio: number,
  ): void {
    const { body, bodyContext: context } = this;
    fitCanvas(body, bounds.width * ratio, bounds.height * ratio);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, body.width, body.height);

    const scaleX = body.width / bounds.width;
    const scaleY = body.height / bounds.height;
    const local = points.map((p) => ({ x: (p.x - bounds.x) * scaleX, y: (p.y - bounds.y) * scaleY }));
    const at = (column: number, row: number) => row * (COLUMNS + 1) + column;
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const corners = [
          [column, row],
          [column + 1, row],
          [column + 1, row + 1],
          [column, row + 1],
        ] as const;
        const source = corners.map(([c, r]) => ({
          x: (c / COLUMNS) * texture.width,
          y: (r / ROWS) * texture.height,
        }));
        const target = corners.map(([c, r]) => local[at(c, r)]);
        drawTriangle(context, texture, [source[0], source[1], source[2]], [target[0], target[1], target[2]]);
        drawTriangle(context, texture, [source[0], source[2], source[3]], [target[0], target[2], target[3]]);
      }
    }

    // 向きに合わせて動く光と陰
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-atop";
    const turn = clamp(this.tilt.x * 0.8 + Math.sin(pose.yaw + pose.twist * 0.3), -1, 1);
    const light = context.createLinearGradient(0, 0, body.width, body.height * 0.35);
    light.addColorStop(0, `rgba(255, 246, 214, ${0.16 + Math.max(0, -turn) * 0.16})`);
    light.addColorStop(0.5, "rgba(255, 246, 214, 0)");
    light.addColorStop(0.51, "rgba(16, 44, 60, 0)");
    light.addColorStop(1, `rgba(16, 44, 60, ${0.14 + Math.max(0, turn) * 0.2})`);
    context.fillStyle = light;
    context.fillRect(0, 0, body.width, body.height);
  }

  /** 踊っている形のままの輪郭を、厚み用(くっきり)と影・光彩用(ぼかし)に用意する。 */
  private drawSilhouettes(ratio: number): void {
    const { body, silhouette, silhouetteContext, soft, softContext } = this;
    fitCanvas(silhouette, body.width, body.height);
    paintSilhouette(silhouetteContext, body, "#b98f5e");

    // 小さく描いて拡大するとぼける。ctx.filter 非対応のSafariでも同じ見た目になる
    const shrink = 14 * ratio;
    const margin = 2;
    fitCanvas(soft, body.width / shrink + margin * 2, body.height / shrink + margin * 2);
    softContext.setTransform(1, 0, 0, 1, 0, 0);
    softContext.globalCompositeOperation = "source-over";
    softContext.clearRect(0, 0, soft.width, soft.height);
    softContext.imageSmoothingQuality = "high";
    softContext.drawImage(silhouette, margin, margin, soft.width - margin * 2, soft.height - margin * 2);
  }

  private tintSoft(color: string): void {
    this.softContext.globalCompositeOperation = "source-in";
    this.softContext.fillStyle = color;
    this.softContext.fillRect(0, 0, this.soft.width, this.soft.height);
  }

  private drawGlow(bounds: Bounds): void {
    const { context } = this;
    this.tintSoft("#ffcf66");
    const pulse = 0.5 + 0.5 * Math.cos(this.beat * Math.PI * 2);
    const growth = 1.16 + pulse * 0.07;
    const width = bounds.width * growth;
    const height = bounds.height * growth;
    context.save();
    context.imageSmoothingQuality = "high";
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.3 + pulse * 0.22;
    context.drawImage(
      this.soft,
      bounds.x - (width - bounds.width) / 2,
      bounds.y - (height - bounds.height) / 2,
      width,
      height,
    );
    context.restore();
  }

  private drawFloorShadow(bounds: Bounds, size: { height: number }, pose: Pose): void {
    const { context } = this;
    const floorY = this.floorY + this.floorShift;
    this.tintSoft("#0b2b30");
    const lift = clamp(pose.jump / 0.42, 0, 1);
    const fade = 1 - lift * 0.55;
    const spread = 1 + lift * 0.16;
    const feet = bounds.x + bounds.width / 2;
    const skew = 0.5 + this.tilt.x * 0.7;
    context.save();
    context.imageSmoothingQuality = "high";
    context.globalAlpha = 0.5 * fade;
    // 足元を軸に寝かせて、手前の床へ落とす
    context.translate(feet, floorY + 3);
    context.transform(spread, 0, skew, -0.27, 0, 0);
    const height = Math.min(bounds.height, size.height * 1.15);
    context.drawImage(this.soft, -bounds.width / 2, -height, bounds.width, height);
    context.restore();
  }
}

function ease(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

/** 歩き始めと着地だけなめらかにし、途中は同じ速さで進む。 */
function easeTravel(t: number): number {
  const ramp = 0.14;
  const speed = 1 / (1 - ramp);
  if (t < ramp) return (speed * t * t) / (2 * ramp);
  if (t > 1 - ramp) return 1 - (speed * (1 - t) ** 2) / (2 * ramp);
  return speed * (t - ramp / 2);
}

function rotate(a: number, b: number, angle: number): [number, number] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [a * cos - b * sin, a * sin + b * cos];
}

function measure(points: Point[]): Bounds {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const padding = 2;
  return {
    x: left - padding,
    y: top - padding,
    width: right - left + padding * 2,
    height: bottom - top + padding * 2,
  };
}

/** 毎フレームの再確保を避けるため、サイズが変わるときだけ変更する。 */
function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number): void {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

function paintSilhouette(
  context: CanvasRenderingContext2D,
  shape: HTMLCanvasElement,
  color: string,
): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, shape.width, shape.height);
  context.drawImage(shape, 0, 0);
  context.globalCompositeOperation = "source-in";
  context.fillStyle = color;
  context.fillRect(0, 0, shape.width, shape.height);
}

type Triangle = readonly [Point, Point, Point];

/** テクスチャの三角形 source を、画面の三角形 target へアフィン変換で貼る。 */
function drawTriangle(
  context: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  source: Triangle,
  target: Triangle,
): void {
  const [s0, s1, s2] = source;
  const [t0, t1, t2] = target;
  const determinant = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  const area = (t1.x - t0.x) * (t2.y - t0.y) - (t2.x - t0.x) * (t1.y - t0.y);
  if (Math.abs(determinant) < 1e-6 || Math.abs(area) < 0.05) return;

  const a = ((t1.x - t0.x) * (s2.y - s0.y) - (t2.x - t0.x) * (s1.y - s0.y)) / determinant;
  const c = ((t2.x - t0.x) * (s1.x - s0.x) - (t1.x - t0.x) * (s2.x - s0.x)) / determinant;
  const b = ((t1.y - t0.y) * (s2.y - s0.y) - (t2.y - t0.y) * (s1.y - s0.y)) / determinant;
  const d = ((t2.y - t0.y) * (s1.x - s0.x) - (t1.y - t0.y) * (s2.x - s0.x)) / determinant;

  // 三角形の継ぎ目に線が出ないよう、わずかに広げて重ねる
  const centerX = (t0.x + t1.x + t2.x) / 3;
  const centerY = (t0.y + t1.y + t2.y) / 3;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.beginPath();
  for (const point of target) {
    const dx = point.x - centerX;
    const dy = point.y - centerY;
    const grow = 1 + 1.4 / Math.max(1, Math.hypot(dx, dy));
    context.lineTo(centerX + dx * grow, centerY + dy * grow);
  }
  context.closePath();
  context.clip();
  context.setTransform(a, b, c, d, t0.x - a * s0.x - c * s0.y, t0.y - b * s0.x - d * s0.y);
  context.drawImage(texture, 0, 0);
  context.restore();
}
