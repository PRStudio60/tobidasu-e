import { BGM_PRESETS, DANCE_BGM, type BgmPresetId } from "./bgmPresets";
import { BgmTrack } from "./bgmTrack";

const MASTER_VOLUME = 0.5;
/** 音量のつまみ(0〜1)の、はじめの位置。ここで MASTER_VOLUME の大きさになる。 */
export const DEFAULT_BGM_VOLUME = 0.6;
/** 読み上げの声が聞こえるよう、話している間は音楽を小さくする割合。 */
const QUIET_RATIO = 0.28;

/** ブラウザは、画面にさわるまで音を出させない。これらの操作のたびに、止まっていれば鳴らし直す。 */
const UNLOCK_EVENTS = ["click", "keydown"] as const;

class BgmPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  /** スピーカーへ送る直前の音。録画にも同じ音を使う。 */
  private output: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private presetId: BgmPresetId = DANCE_BGM;
  private track: BgmTrack | null = null;
  /** フェードアウト中の、前の曲。 */
  private fading: BgmTrack[] = [];
  private muted = false;
  private quiet = false;
  private volume = DEFAULT_BGM_VOLUME;

  /**
   * AudioContext を用意する。iOSではタップの処理中に直接呼ばないと音が出ない。
   * 音が使えない環境では何もせず、アプリは無音のまま動く。
   */
  readonly unlock = (): void => {
    try {
      if (!this.context) this.createGraph();
      if (this.context && this.context.state !== "running" && !document.hidden) {
        this.context.resume().catch(() => undefined);
      }
    } catch (error) {
      console.warn("[bgm] 音を準備できないため、無音で続けます。", error);
    }
  };

  /** 曲を流す。別の曲が流れていれば、フェードで切り替える。同じ曲なら、そのまま続ける。 */
  play(id: BgmPresetId): void {
    this.unlock();
    const isPlaying = this.timer !== null;
    if (isPlaying && id === this.presetId) return;
    this.presetId = id;
    if (!this.context || !this.master || !this.noise) return;

    if (!isPlaying) this.releaseTracks();
    if (this.track) {
      this.track.fadeOut();
      this.fading.push(this.track);
    }
    this.track = new BgmTrack(this.context, this.master, this.noise, BGM_PRESETS[id], isPlaying);
    if (!isPlaying) {
      this.applyVolume();
      this.timer = setInterval(this.schedule, 80);
      document.addEventListener("visibilitychange", this.handleVisibility);
      for (const name of UNLOCK_EVENTS) document.addEventListener(name, this.unlock);
    }
    this.schedule();
  }

  stop(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    this.presetId = DANCE_BGM;
    document.removeEventListener("visibilitychange", this.handleVisibility);
    for (const name of UNLOCK_EVENTS) document.removeEventListener(name, this.unlock);
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.05);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) this.unlock();
    if (this.timer) this.applyVolume();
  }

  /** volume は 0〜1。 */
  setVolume(volume: number): void {
    this.volume = volume;
    if (this.timer) this.applyVolume();
  }

  setQuiet(quiet: boolean): void {
    this.quiet = quiet;
    if (this.timer) this.applyVolume(0.2);
  }

  /** 選ばれている曲の速さ。音が出ていないときも、踊りはこの速さに合わせる。 */
  beatsPerMinute(): number {
    return BGM_PRESETS[this.presetId].beatsPerMinute;
  }

  /** 曲の現在位置(拍)。鳴っていないときは null。 */
  currentBeat(): number | null {
    if (!this.track || !this.timer || this.context?.state !== "running") return null;
    return this.track.beat;
  }

  /** 今の音楽を録画用に分ける。音が鳴っていなければ null。使い終わったら release を呼ぶ。 */
  tap(): { stream: MediaStream; release: () => void } | null {
    const { context, output } = this;
    if (!context || !output || !this.timer || this.muted || context.state !== "running") return null;
    const destination = context.createMediaStreamDestination();
    output.connect(destination);
    return {
      stream: destination.stream,
      release: () => {
        output.disconnect(destination);
        for (const track of destination.stream.getTracks()) track.stop();
      },
    };
  }

  private readonly handleVisibility = (): void => {
    if (!this.context) return;
    const change = document.hidden ? this.context.suspend() : this.context.resume();
    change.catch(() => undefined);
  };

  private createGraph(): void {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0;
    const output = master.connect(context.createDynamicsCompressor());
    output.connect(context.destination);

    const noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.12), context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    this.context = context;
    this.master = master;
    this.output = output;
    this.noise = noise;
  }

  private applyVolume(timeConstant = 0.03): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const volume = (MASTER_VOLUME * this.volume) / DEFAULT_BGM_VOLUME;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.muted ? 0 : volume * (this.quiet ? QUIET_RATIO : 1), now, timeConstant);
  }

  private readonly schedule = (): void => {
    this.track?.schedule();
    this.fading = this.fading.filter((track) => {
      if (!track.isFinished) {
        track.schedule();
        return true;
      }
      track.dispose();
      return false;
    });
  };

  private releaseTracks(): void {
    for (const track of this.fading) track.dispose();
    this.track?.dispose();
    this.track = null;
    this.fading = [];
  }
}

export const bgm = new BgmPlayer();
