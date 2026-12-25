/**
 * 曲の再生と「曲の時計」
 * - 曲を AudioBuffer に読み込んで AudioContext で鳴らす。判定はすべて曲の時刻（秒）で行う
 * - 一時停止は AudioContext ごと止めるので、再開しても曲は頭に戻らない
 * - 再生速度（BPM 変化アイテム）を変えても、曲の時刻は正しく進む
 * - 読み込めない URL（他サイトの制限など）のときは <audio> で鳴らし、その再生位置を時計にする
 */
import { BEAT } from './chart';
import { playSfx, SfxId, firstOnset } from './sfx';

const bufferCache = new Map<string, AudioBuffer>();
/**
 * 標準の曲（bgm.mp3）の最初の「カッ」の位置（秒。譜面を作ったときの ffmpeg の時計で）。
 * mp3 をほどくと、頭の無音がブラウザごとに 0〜50ms ちがう。ここを基準にそろえて、どのブラウザでも譜面と曲がぴったり合うようにする
 */
const FIRST_CLICK = 0.0134, SONG_LEN = [72.4, 73.2];

export class SongPlayer {
  ctx: AudioContext;
  private gain: GainNode;
  private clickGain: GainNode;
  private buffer: AudioBuffer | null = null;
  private el: HTMLAudioElement | null = null;
  private src: AudioBufferSourceNode | null = null;
  private anchorCtx = 0;
  private anchorSong = 0;
  private rate = 1;
  private nextClickBeat = 0;
  started = false;
  clicks = true;
  /** この端末で、曲の頭がどれだけうしろにずれているか（秒） */
  private shift = 0;
  private measure(buf: AudioBuffer) {
    this.shift = 0;
    if (buf.duration < SONG_LEN[0] || buf.duration > SONG_LEN[1]) return;      // 自分の曲で遊ぶとき
    const s = firstOnset(buf, 0.25) - FIRST_CLICK; if (Math.abs(s) < 0.09) this.shift = s;
  }

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ latencyHint: 'interactive' });
    this.gain = this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
    this.clickGain = this.ctx.createGain();
    this.clickGain.connect(this.ctx.destination);
  }

  /** 曲を読み込む。AudioBuffer にできなければ <audio> にする */
  async load(url: string) {
    const cached = bufferCache.get(url);
    if (cached) { this.buffer = cached; this.measure(cached); return 'buffer'; }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.arrayBuffer();
      const buf = await new Promise<AudioBuffer>((ok, ng) => this.ctx.decodeAudioData(data, ok, ng));
      bufferCache.set(url, buf);
      this.buffer = buf; this.measure(buf);
      return 'buffer';
    } catch {
      const el = new Audio();
      el.src = url;
      el.preload = 'auto';
      (el as any).preservesPitch = false;
      this.el = el;
      return 'element';
    }
  }

  get usesBuffer() { return !!this.buffer; }

  private vol = 1;
  private ducked = 1;
  setVolume(v: number) {
    this.vol = v; this.fading = false; this.gain.gain.cancelScheduledValues(this.ctx.currentTime); this.gain.gain.setValueAtTime(v * this.ducked, this.ctx.currentTime);
    this.clickGain.gain.value = v * 0.35;
    if (this.el) this.el.volume = v * this.ducked;
  }
  /** 曲だけを少し下げる・戻す（x＝何倍か。1 で元どおり）。効果音はそのまま */
  duck(x: number) {
    if (this.ducked === x || this.fading) return;
    this.ducked = x; const g = this.gain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(this.vol * x, now + 0.35);
    if (this.el) this.el.volume = this.vol * x;
  }

  async start(fromSong = 0) {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.started = true;
    this.rate = 1;
    if (this.ducked !== 1) { this.ducked = 1; this.setVolume(this.vol); }
    this.nextClickBeat = Math.max(0, Math.ceil((fromSong - 0.36) / BEAT));
    if (this.buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffer;
      src.connect(this.gain);
      // 少し先から鳴らす（曲の頭ぴったりのカウント「3」も、出だしが欠けずに予約できるように）
      const when = this.ctx.currentTime + 0.15, off = fromSong + this.shift;
      src.start(when + Math.max(0, -off), Math.max(0, off));
      this.src = src;
      this.anchorCtx = when;
      this.anchorSong = fromSong;
    } else if (this.el) {
      this.el.currentTime = fromSong;
      this.el.playbackRate = 1;
      await this.el.play().catch(() => {});
    }
  }

  /**
   * スピーカー・イヤホンから実際に音が出るまでの遅れ（秒）。Bluetooth だと 0.1〜0.3 秒あることもある。
   * ブラウザの申告なので、当てにならない端末もある。タイミング合わせをしていれば、そこで測った値を使う（Game の visNow）
   */
  outLatency() {
    const c = this.ctx as AudioContext & { outputLatency?: number };
    const v = (c.outputLatency || 0) + (c.baseLatency || 0);
    return Math.max(0, Math.min(0.5, v));
  }
  /** 曲の時刻 → AudioContext の時刻（効果音を拍ぴったりに予約するとき）。<audio> で鳴らしているときは null */
  ctxTimeOf(tSong: number) { return this.buffer && this.started ? this.anchorCtx + (tSong - this.anchorSong) / this.rate : null; }
  private fading = false;
  /** 曲の音をすっと小さくする（10 秒・30 秒モードの終わり） */
  fadeOut(sec: number) {
    if (this.fading) return; this.fading = true;
    const g = this.gain.gain, now = this.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + sec);
  }

  /** いまの曲の時刻（秒） */
  time() {
    if (this.buffer) return this.anchorSong + (this.ctx.currentTime - this.anchorCtx) * this.rate;
    return this.el ? this.el.currentTime : 0;
  }

  /** 再生速度（BPM）を変える */
  setRate(r: number) {
    if (this.buffer && this.src) {
      const now = this.ctx.currentTime;
      this.anchorSong = this.time();
      this.anchorCtx = now;
      this.rate = r;
      this.src.playbackRate.setValueAtTime(r, now);
    } else if (this.el) {
      this.el.playbackRate = r;
      this.rate = r;
    }
  }
  getRate() { return this.rate; }

  async pause() {
    if (this.buffer) await this.ctx.suspend();
    else this.el?.pause();
  }
  async resume() {
    if (this.buffer) await this.ctx.resume();
    else await this.el?.play().catch(() => {});
  }

  /** 4分の拍にクリック音を予約する（毎フレーム呼ぶ） */
  scheduleClicks() {
    if (!this.clicks || !this.buffer || !this.started) return;
    const ahead = this.time() + 0.15 * this.rate;
    for (;;) {
      const tSong = 0.36 + this.nextClickBeat * BEAT;
      if (tSong > ahead) break;
      const when = this.anchorCtx + (tSong - this.anchorSong) / this.rate;
      if (when >= this.ctx.currentTime) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = this.nextClickBeat % 4 === 1 ? 1320 : 880;   // 1 拍目（8 分の番号 19, 27 …）を高く
        g.gain.setValueAtTime(0.5, when);
        g.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
        o.connect(g); g.connect(this.clickGain);
        o.start(when); o.stop(when + 0.07);
      }
      this.nextClickBeat++;
    }
  }

  stop() {
    try { this.src?.stop(); } catch { /* noop */ }
    this.src?.disconnect();
    this.src = null;
    if (this.el) { this.el.pause(); }
    this.started = false;
  }

  close() {
    this.stop();
    this.ctx.close().catch(() => {});
  }
}

/** フリー素材の効果音（sfx/）。読み込めていないときは下の合成音で鳴らす */
const JINGLE_SFX: Record<string, [SfxId, number, number][]> = {
  clear: [['quota', 0, 1]],
  record: [['res_record', 0, 1]],
  milestone: [['milestone', 0, 0.9], ['coins', 0.05, 0.8]],
  item: [['item', 0, 0.9]],
  fail: [['res_fail', 0, 1]],
  buzz: [['fuel', 0, 0.8]],
  ban: [['ban', 0, 1], ['down', 0.35, 1]],
};

/** 短い効果音（ジングル） */
export function playJingle(ctx: AudioContext | null, kind: 'clear' | 'record' | 'fail' | 'buzz' | 'item' | 'ban' | 'milestone', volume = 0.5) {
  const list = JINGLE_SFX[kind];
  const c = ctx && ctx.state === 'running' ? ctx : null;
  if (list && playSfx(list[0][0], { ctx: c, volume, gain: list[0][2] })) {
    list.slice(1).forEach(([id, d, g]) => playSfx(id, { ctx: c, volume, gain: g, delay: d }));
    return;
  }
  try {
    const own = !ctx || ctx.state !== 'running';
    const c = own ? new (window.AudioContext || (window as any).webkitAudioContext)() : ctx!;
    const v = Math.max(0.05, volume) * 0.22;
    const N: Record<string, [number, number, number][]> = {
      clear: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.45]],
      record: [[784, 0, 0.1], [988, 0.1, 0.1], [1175, 0.2, 0.1], [1568, 0.3, 0.5]],
      milestone: [[659, 0, 0.1], [988, 0.1, 0.25]],
      item: [[1175, 0, 0.06], [1568, 0.06, 0.12]],
      fail: [[330, 0, 0.25], [262, 0.25, 0.45]],
      buzz: [[150, 0, 0.2]],
      ban: [[220, 0, 0.3], [165, 0.3, 0.3], [110, 0.6, 0.6]],
    };
    const type: OscillatorType = kind === 'buzz' || kind === 'ban' ? 'sawtooth' : kind === 'fail' ? 'triangle' : 'square';
    N[kind].forEach(([f, at, len]) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = type; o.frequency.value = f;
      const t0 = c.currentTime + at;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + len + 0.05);
    });
    if (own) setTimeout(() => c.close().catch(() => {}), 2500);
  } catch { /* noop */ }
}
