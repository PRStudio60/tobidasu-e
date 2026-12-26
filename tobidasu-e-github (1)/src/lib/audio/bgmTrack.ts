import type { BgmPreset, Note } from "./bgmPresets";

const LOOK_AHEAD_SECONDS = 0.35;
const STEPS_PER_BAR = 8;
/** setTargetAtTime の時定数(秒)。約3倍の時間でほぼ変わりきる。 */
const FADE_IN = 0.3;
const FADE_OUT = 0.22;
/** 前の曲が小さくなってから次の曲を始めるまで(秒)。 */
const CHANGE_DELAY = 0.5;
const FADE_OUT_SECONDS = 1.2;

function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** 1曲の再生。曲ごとに音量を持つので、2曲を重ねてフェードできる。 */
export class BgmTrack {
  private readonly output: GainNode;
  private readonly echo: AudioNode[];
  private readonly startTime: number;
  private readonly stepSeconds: number;
  /** 半拍ごとに鳴らすメロディの音。 */
  private readonly steps: (Note | undefined)[];
  private nextStep = 0;
  private endTime = Infinity;

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    private readonly noise: AudioBuffer,
    readonly preset: BgmPreset,
    /** 別の曲から切り替わるときは、その曲が小さくなるのを待つ。 */
    isChange: boolean,
  ) {
    const secondsPerBeat = 60 / preset.beatsPerMinute;
    this.stepSeconds = secondsPerBeat / 2;
    this.startTime = context.currentTime + (isChange ? CHANGE_DELAY : 0.12);

    this.output = context.createGain();
    this.output.gain.setValueAtTime(0, context.currentTime);
    this.output.gain.setTargetAtTime(1, this.startTime, isChange ? FADE_IN : 0.03);
    this.output.connect(destination);

    // ホールのような響きを足す短いエコー
    const delay = context.createDelay(1);
    delay.delayTime.value = secondsPerBeat * 0.75;
    const feedback = context.createGain();
    feedback.gain.value = 0.22;
    const wet = context.createGain();
    wet.gain.value = 0.2;
    this.output.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(wet).connect(destination);
    this.echo = [delay, feedback, wet];

    this.steps = new Array<Note | undefined>(preset.melody.length * STEPS_PER_BAR).fill(undefined);
    let position = 0;
    for (const note of preset.melody.flat()) {
      this.steps[position * 2] = note;
      position += note[1];
    }
  }

  /** 曲の現在位置(拍)。 */
  get beat(): number {
    const elapsed = this.context.currentTime - this.startTime - (this.context.outputLatency || 0);
    return Math.max(0, elapsed / (this.stepSeconds * 2));
  }

  get isFinished(): boolean {
    return this.context.currentTime >= this.endTime;
  }

  fadeOut(): void {
    const now = this.context.currentTime;
    this.endTime = now + FADE_OUT_SECONDS;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(0, now, FADE_OUT);
  }

  dispose(): void {
    for (const node of [this.output, ...this.echo]) node.disconnect();
  }

  /** 少し先までの音を予約する。くり返し呼ぶこと。 */
  schedule(): void {
    const now = this.context.currentTime;
    // タイマーが長く止まっていた場合、過ぎた音は飛ばす
    this.nextStep = Math.max(this.nextStep, Math.ceil((now - this.startTime) / this.stepSeconds));
    const until = Math.min(now + LOOK_AHEAD_SECONDS, this.endTime);
    while (this.startTime + this.nextStep * this.stepSeconds < until) {
      this.playStep(this.nextStep, this.startTime + this.nextStep * this.stepSeconds);
      this.nextStep++;
    }
  }

  private playStep(step: number, time: number): void {
    const position = step % this.steps.length;
    const chord = this.preset.chords[Math.floor(position / STEPS_PER_BAR)];
    const inBar = position % STEPS_PER_BAR;
    const melody = this.steps[position];
    if (melody) this.playLead(melody, time);
    this.playBacking(chord, inBar, time);
    this.playPercussion(inBar, time);
  }

  private playLead([midi, beats]: Note, time: number): void {
    const frequency = midiToFrequency(midi);
    const seconds = beats * this.stepSeconds * 2;
    switch (this.preset.lead) {
      case "bell": {
        const length = 0.9 + beats * 0.35;
        for (const [ratio, level, decay] of [[1, 1, 1], [2, 0.42, 0.7], [3.01, 0.2, 0.4], [5.4, 0.09, 0.18]]) {
          this.playTone(frequency * ratio, time, 0.34 * level, length * decay, "sine");
        }
        return;
      }
      case "flute":
        this.playSustained(frequency, time, 0.16, seconds * 0.94, 0.045);
        this.playSustained(frequency * 2, time, 0.03, seconds * 0.9, 0.06);
        return;
      case "pluck":
        this.playTone(frequency, time, 0.4, 0.38, "triangle");
        this.playTone(frequency * 4, time, 0.1, 0.08, "sine");
        return;
    }
  }

  private playBacking(chord: readonly number[], inBar: number, time: number): void {
    const [root, ...upper] = chord;
    switch (this.preset.backing) {
      case "bounce":
        if (inBar === 0) this.playTone(midiToFrequency(root), time, 0.34, 0.5, "triangle");
        if (inBar === 4) this.playTone(midiToFrequency(root + 7), time, 0.26, 0.45, "triangle");
        if (inBar % 4 === 2) {
          for (const midi of upper) this.playTone(midiToFrequency(midi), time, 0.07, 0.22, "triangle");
        }
        return;
      case "arpeggio": {
        if (inBar === 0) this.playTone(midiToFrequency(root), time, 0.24, 2, "triangle");
        // 下から上へ、上から下へと行き来する
        const order = [0, 1, 2, 1];
        this.playTone(midiToFrequency(upper[order[inBar % 4]] + 12), time, 0.07, 0.8, "sine");
        return;
      }
      case "pad":
        if (inBar !== 0) return;
        for (const midi of chord) {
          this.playSustained(midiToFrequency(midi), time, 0.045, this.stepSeconds * STEPS_PER_BAR, 0.35);
        }
        return;
    }
  }

  private playPercussion(inBar: number, time: number): void {
    switch (this.preset.percussion) {
      case "sleigh":
        this.playNoise(time, inBar % 2 === 0 ? 0.11 : 0.05, 8200, 2.5);
        return;
      case "march":
        if (inBar % 4 === 0) this.playTone(95, time, 0.3, 0.16, "sine");
        if (inBar % 4 === 2 || inBar === 7) this.playNoise(time, inBar === 7 ? 0.07 : 0.13, 2400, 0.8);
        return;
      case "clap":
        if (inBar % 4 === 2) this.playNoise(time, 0.24, 1500, 1.2);
        this.playNoise(time, 0.04, 9000, 1.5);
        return;
      case null:
        return;
    }
  }

  /** たたいた瞬間に鳴って消えていく音。 */
  private playTone(frequency: number, time: number, volume: number, length: number, type: OscillatorType): void {
    const { oscillator, gain } = this.createOscillator(frequency, type);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    oscillator.start(time);
    oscillator.stop(time + length + 0.02);
  }

  /** ふくらんで、のびてから消える音。 */
  private playSustained(frequency: number, time: number, volume: number, length: number, attack: number): void {
    const { oscillator, gain } = this.createOscillator(frequency, "sine");
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(attack, length * 0.4));
    gain.gain.setValueAtTime(volume, time + length * 0.75);
    gain.gain.linearRampToValueAtTime(0, time + length);
    oscillator.start(time);
    oscillator.stop(time + length + 0.02);
  }

  private createOscillator(frequency: number, type: OscillatorType): { oscillator: OscillatorNode; gain: GainNode } {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.connect(gain).connect(this.output);
    return { oscillator, gain };
  }

  private playNoise(time: number, volume: number, frequency: number, q: number): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(time);
  }
}
