import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameState, GameMode, Difficulty, ScoreEntry, NaParticle, NaVariant, Rarity, RunStats, Ending } from '../types';
import { MODE_LABEL, MODE_DESC, LS_KEYS, DIFF_LABEL, DIFF_DESC } from '../constants';
import { buildChart, BEAT, EIGHTH, timeOf, barPos } from '../utils/chart';
import { ruleOf } from '../utils/difficulty';
import { JudgeEngine, NoteState, BurnState } from '../utils/judge';
import {
  gainFor, tuneChart, VIEWERS, BAN_STRIKES, BUZZ_EIGHTHS, QUOTA, MILESTONES, fmtSubs, fmtShort, Judge, comboMul, viewerMul,
} from '../utils/economy';
import { SongPlayer, playJingle } from '../utils/songPlayer';
import { MicDetector } from '../utils/micDetector';
import { rollItem, ItemDef, ItemId, ITEM_COLOR } from '../utils/items';
import { rollRarity, pickVariant, createParticles } from '../utils/naEffects';
import { ACHIEVEMENTS, achievementById, evaluate, loadUnlocked, saveUnlocked, loadLifetime, saveLifetime, LifetimeStats } from '../utils/achievements';
import { ENDINGS, TOTAL_ENDINGS, pickEnding, loadSeenEndings, saveSeenEndings, countSeen, byId as endingById } from '../utils/endings';
import NaEffects from './NaEffects';
import Shiashia3D, { ShiashiaMood } from './Shiashia3D';
import ShiashiaSeated, { STORY, Reaction } from './ShiashiaSeated';
import KiaKiaPunch from './KiaKiaPunch';
import GlassCrack from './GlassCrack';
import ScreenDeath from './ScreenDeath';
import { NaBubbles, FortuneCard } from './TitleToys';
import { sfxBoing } from '../utils/titleSfx';
import { playSfx, playSfxAt, preloadSfx, installButtonSfx, cancelPendingSfx, playTap, SfxId, SfxOpt } from '../utils/sfx';
import Track from './Track';
import HeavenStage, { consoleLayout } from './HeavenStage';
import BurnFx, { BurnFxData } from './BurnFx';
import { pickBurnPatterns, planBurn, judgeBurn, BURN_INFO, BurnPattern } from '../utils/burnChallenge';
import { perf, guessLite } from '../utils/perf';
import { buildStyleSchedule, forcedHeaven, segIndexAt, StyleSeg, TrackStyle, STYLE_INFO, heavenCallResponse, heavenSecAt, HeavenGame, HEAVEN_SFX, heavenRate, HEAVEN_FAIL_SFX, HEAVEN_GAMES } from '../utils/arcade';
import EventCutIn, { CutInData } from './EventCutIn';
import CommentStream, { CommentMood } from './CommentStream';
import Calibration from './Calibration';
import RulesCard from './RulesCard';
import AchievementToasts, { ToastItem } from './AchievementToast';
import EndingScene, { endingArt } from './EndingScene';
import StageBackdrop from './StageBackdrop';
import { STAGES, stageOf, preloadStage, preloadBackdrop, loadBestStage, saveBestStage } from '../utils/stages';
import { loadRH } from '../utils/rhLoader';
import ResultScreen from './ResultScreen';
import { Challenge, readChallengeFromUrl } from '../utils/challenge';
import { clearShots, requestShot, getShot, getScene } from '../utils/shareShot';
import { drawShareCard, rankOf, shareTitle } from '../utils/shareCard';
import CollectionBook from './CollectionBook';

/* ============================================================
 * 設定・保存
 * ============================================================ */
const TAP_ONLY = !!process.env.TAP_ONLY;           // マイクを使わない版を作るとき（ビルド時に TAP_ONLY=1）
const ASSET_BASE = (process.env.ASSET_BASE as string) || 'https://raw.githubusercontent.com/mshinyukari/-/main/';
const DEFAULT_BGM = ASSET_BASE + 'bgm/bgm.mp3';
/**
 * カウント「3・2・3・2・1・GO」：[声, 8分の番号, 画面の文字]。
 * 曲のイントロに入っている「カッ」の音（曲の頭 0.02・0.71・1.39・1.74・2.08・2.42 秒）とぴったり同じ所。
 * 曲が始まった瞬間に「3」。GO の 1 拍あと（バンドが入る 2.77 秒）が最初の「な」
 */
const COUNT_IN: [SfxId, number, string][] = [['v3', -1, '3'], ['v2', 3, '2'], ['v3', 7, '3'], ['v2', 9, '2'], ['v1', 11, '1'], ['v_go', 13, 'GO!']];
/** タイトル（OP）の曲。設定で切り替えられる */
type MenuBgm = 'chip' | 'chip1' | 'original';
const MENU_BGMS: { id: MenuBgm; label: string; file: string }[] = [
  { id: 'chip', label: 'チップチューン', file: 'bgm/top_chip.mp3' },
  { id: 'chip1', label: '前のチップ', file: 'bgm/top_chip_v1.mp3' },
  { id: 'original', label: '原曲', file: 'bgm/top.mp3' },
];

interface Settings { volume: number; input: 'mic' | 'tap'; tapMode: 'easy' | 'normal'; deviceId: string; threshold: number; clicks: boolean; menuBgm: MenuBgm; arcade: boolean; difficulty: Difficulty; lite: boolean; hitSound: boolean; voice: boolean; tapSound?: TapSound; vibe?: boolean; autoOffset?: boolean }
const DEFAULT_SETTINGS: Settings = { volume: 0.6, input: 'tap', tapMode: 'easy', deviceId: '', threshold: 30, clicks: true, menuBgm: 'chip', arcade: true, difficulty: 'normal', lite: guessLite(), hitSound: true, voice: true };
/**
 * タップ音の鳴らし方。
 * beat：音符のタイミングで前もって鳴らす（曲と同じ時計で予約するので、スマホやイヤホンの遅れがあっても曲とずれない）
 * press：押した瞬間に鳴らす（スマホやワイヤレスイヤホンだと、その遅れのぶん遅れて聞こえる）
 */
type TapSound = 'beat' | 'press' | 'off';
/** 炎上の合図を押す音（拍ぴったりに予約して鳴らす） */
const BURN_SFX: Record<BurnPattern, SfxId> = { apology: 'g_wood', delete: 'g_cork', dodge: 'poke_jump', repeat: 'g_tap2', mash: 'pop', hold: 'pop', silent: 'pop' };
const tapSoundOf = (s: { tapSound?: TapSound; hitSound?: boolean }): TapSound => s.tapSound ?? (s.hitSound === false ? 'off' : 'beat');
const canVibrate = typeof navigator !== 'undefined' && typeof (navigator as any).vibrate === 'function';
const loadJSON = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } };
const saveJSON = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* noop */ } };
/**
 * タイミング補正（秒）。mic・tap：判定をどれだけ遅らせるか（遊ぶたびに少しずつ自動で直る）。
 * vis：画面の「な」を、曲よりどれだけ遅らせて描くか（＝音が耳に届くまでの遅れ。タイミング合わせで測ったときだけ決まる）。
 * 自動の補正で vis は動かさない（画面を見て押す人だと、直すたびに画面もずれて、いつまでも追いかけっこになるため）。
 * skip：タイミング合わせを「あとで」にした（毎回は聞かない）
 */
type Offsets = { mic: number | null; tap: number | null; vis?: number | null; skip?: boolean };
/** キーボードで遊ぶときのキー（どれでも同じ） */
const PLAY_KEYS = new Set(['Space', 'Enter', 'KeyN', 'KeyF', 'KeyJ', 'KeyD', 'KeyK']);
const INPUT_LABEL = { tap: 'キーボード・タップ', mic: '声' } as const;

const emptyRun = (mode: GameMode, difficulty: Difficulty = 'normal', notesTotal = 0): RunStats => ({
  mode, difficulty, notesTotal, subs: 0, quota: QUOTA[mode], cleared: false, hits: 0, perfect: 0, great: 0, good: 0, misses: 0, extras: 0,
  fuels: 0, burnsKept: 0, burnsTotal: 0, maxCombo: 0, buzzes: 0, items: 0, pokes: 0, pauses: 0, cutoff: false, ban: false, finished: false, stylesSeen: 0, styleClean: 0,
  input: 'tap', holdsOk: 0, holdsTotal: 0, powerOk: 0, powerTotal: 0,
});

const EVENT_MOOD: Record<string, ShiashiaMood> = {
  sing: 'sing', game: 'game', collab: 'dance', asmr: 'asmr', live: 'celebrate', world: 'celebrate', burn: 'shock', ban: 'ban',
};

/* ============================================================
 * 小さい部品
 * ============================================================ */

/** 登録者数：目標に向かってなめらかに回る（インフレ感） */
/** せっていの 1 区画 */
const SetSection: React.FC<{ title: string; right?: React.ReactNode; children?: React.ReactNode }> = ({ title, right, children }) => (
  <section className="bg-[#2a1c63] rounded-2xl px-3.5 pt-3 pb-3">
    <div className="flex justify-between items-baseline mb-1.5"><h3 className="font-black text-[15px] text-[#ffe14d]">{title}</h3><span className="text-sm font-black">{right}</span></div>
    {children}
  </section>
);
const SubsCounter: React.FC<{ value: number; big?: boolean }> = ({ value, big }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const subRef = useRef<HTMLSpanElement>(null);
  const unitRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const target = useRef(value);
  target.current = value;
  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      const d = target.current - shown.current;
      shown.current += Math.abs(d) < 1 ? d : d * Math.min(1, dt * 9);
      // 文字が変わったときだけ書きかえる（毎コマ書くと、そのたびに描き直しになる）
      const a = fmtSubs(shown.current), b = shown.current >= 10000 ? `${Math.floor(shown.current).toLocaleString('ja-JP')}人` : '';
      const m = /^([\d.,]+)(.*)$/.exec(a), num = m ? m[1] : a, unit = m ? m[2] : '';      // 「万・億」は数字より小さく
      if (ref.current && ref.current.textContent !== num) ref.current.textContent = num;
      if (unitRef.current && unitRef.current.textContent !== unit) unitRef.current.textContent = unit;
      if (subRef.current && subRef.current.textContent !== b) subRef.current.textContent = b;
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <span className="flex flex-col items-center leading-none">
      <span className={`font-black text-white tracking-tight tabular-nums ${big ? 'text-[2.6rem] sm:text-5xl md:text-6xl' : 'text-4xl'}`} style={{ WebkitTextStroke: '7px #2a1060', paintOrder: 'stroke fill' }}>
        <span ref={ref}>0</span><span ref={unitRef} className="text-[1.7rem] md:text-[2.6rem] ml-0.5" /><span className="text-xl md:text-2xl text-white/90 ml-1">人</span>
      </span>
      <span ref={subRef} className="text-[11px] md:text-xs font-bold text-white tabular-nums mt-0.5 h-[12px] md:h-[14px]" style={{ WebkitTextStroke: '3px #2a1060', paintOrder: 'stroke fill' }} />
    </span>
  );
};

/** マイクの音量メーター（毎フレーム直接書き換える） */
const LevelMeter: React.FC<{ mic: MicDetector; threshold: number }> = ({ mic, threshold }) => {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (bar.current) {
        bar.current.style.width = `${mic.level}%`;
        bar.current.style.background = mic.level > mic.threshold ? '#4ade80' : '#38bdf8';
      }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [mic]);
  return (
    <div className="relative h-7 bg-black/40 rounded-full border-2 border-white/40 overflow-hidden">
      <div className="absolute top-0 bottom-0 w-1 bg-yellow-400 z-10" style={{ left: `${threshold}%` }} />
      <div ref={bar} className="absolute top-0 left-0 bottom-0 rounded-l-full" style={{ width: 0 }} />
    </div>
  );
};

const PEN = ['#ff4fa3', '#3fd8ff', '#ffd24a', '#a24bff', '#5ef08a'];
/**
 * 手前の客席（人かげとペンライト）。場所が大きくなると列が増える。
 * 1 列を 2 つのまとまり（交互にはねる）で描いて、動く層を少なくする（人数ぶん動かすとスマホで重い）
 */
const Crowd: React.FC<{ rows: number; buzz: boolean; mobile: boolean }> = ({ rows, buzz, mobile }) => {
  const n = mobile ? 8 : 18, W = n * 60;
  const R = [{ y: 46, k: 0.78, c: '#2b1a5e' }, { y: 24, k: 0.9, c: '#1d1145' }, { y: 0, k: 1, c: '#120a30' }];
  return (
    <div className={`absolute bottom-0 inset-x-0 pointer-events-none z-[26] overflow-hidden ${buzz ? 'crowd-buzz' : ''}`} style={{ height: 150 }} aria-hidden="true">
      {R.map((r, i) => (
        <div key={i} className="absolute inset-x-0 transition-transform duration-700" style={{ bottom: r.y - 34, height: 120, transform: i >= 3 - rows ? 'none' : 'translateY(170px)' }}>
          {[0, 1].map((g) => (
            <svg key={g} viewBox={`0 0 ${W} 120`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full" style={{ animation: rows ? `crowd-jump ${buzz ? 0.343 : 0.686}s ${-g * (buzz ? 0.17 : 0.343)}s infinite` : 'none' }}>
              {Array.from({ length: n + 2 }).map((_, j) => {
                if ((j + i) % 2 !== g) return null;
                const x = (j - 0.5) * 60 + (i % 2) * 30, col = PEN[(j * 3 + i) % PEN.length], a = g ? 13 : -13, top = 120 - 84 * r.k;
                return (
                  <g key={j}>
                    <circle cx={x} cy={120 - 46 * r.k} r={14 * r.k} fill={r.c} />
                    <path d={`M${x - 25 * r.k} 122 Q${x - 24 * r.k} ${120 - 32 * r.k} ${x} ${120 - 33 * r.k} Q${x + 24 * r.k} ${120 - 32 * r.k} ${x + 25 * r.k} 122 Z`} fill={r.c} />
                    {(j + i) % 3 !== 1 && <g strokeLinecap="round"><path d={`M${x + 22 * r.k} ${120 - 40 * r.k} L${x + 22 * r.k + a} ${top - 6}`} stroke={col} strokeWidth={11 * r.k} opacity="0.35" /><path d={`M${x + 22 * r.k} ${120 - 40 * r.k} L${x + 22 * r.k + a} ${top - 6}`} stroke={col} strokeWidth={5.5 * r.k} /><path d={`M${x + 22 * r.k + a * 0.15} ${120 - 46 * r.k} L${x + 22 * r.k + a * 0.96} ${top - 3}`} stroke="#fff" strokeWidth={2.2 * r.k} /></g>}
                  </g>
                );
              })}
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
};

/* ============================================================
 * 本体
 * ============================================================ */
const Game: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('READY');
  const gameStateRef = useRef<GameState>('READY');
  gameStateRef.current = gameState;
  const [mode, setMode] = useState<GameMode>('30s');
  /** シェアされたリンクから届いた挑戦状 */
  const [vsChal, setVsChal] = useState<Challenge | null>(() => readChallengeFromUrl());
  const [settings, setSettingsState] = useState<Settings>(() => loadJSON(LS_KEYS.settings, DEFAULT_SETTINGS));
  const setSettings = (p: Partial<Settings>) => setSettingsState((s) => { const n = { ...s, ...p }; saveJSON(LS_KEYS.settings, n); return n; });
  const [offsets, setOffsetsState] = useState<Offsets>(() => loadJSON(LS_KEYS.offsets, { mic: null, tap: null } as Offsets));
  const patchOffsets = (p: Partial<Offsets>) => setOffsetsState((o) => { const n = { ...o, ...p }; saveJSON(LS_KEYS.offsets, n); return n; });
  const setOffset = (k: 'mic' | 'tap', v: number | null) => patchOffsets({ [k]: v });
  const offsetsRef = useRef(offsets); offsetsRef.current = offsets;
  const settingsRef = useRef(settings); settingsRef.current = settings;
  /**
   * 効果音（フリー素材）。inPlay＝プレイ中に鳴らす音。声で遊んでいるときはマイクが拾って「な」と数えてしまうので鳴らさない
   */
  const se = (id: SfxId, o: SfxOpt = {}, inPlay = false) => {
    if (inPlay && !TAP_ONLY && settingsRef.current.input === 'mic' && gameStateRef.current === 'PLAYING') return false;
    const pc = playerRef.current?.ctx;
    return playSfx(id, { volume: settingsRef.current.volume, ctx: pc && pc.state === 'running' ? pc : null, ...o });
  };
  const voiceOn = () => settingsRef.current.voice !== false;
  // かるいモード（設定、またはプレイ中に重いと分かったら自動で）
  const [liteAuto, setLiteAuto] = useState(false);
  const lite = !!settings.lite || liteAuto;
  perf.lite = lite;
  const input: 'mic' | 'tap' = TAP_ONLY ? 'tap' : settings.input;
  const [skipRules, setSkipRules] = useState(() => { try { return localStorage.getItem(LS_KEYS.skipRules) === '1'; } catch { return false; } });
  const [bgmUrl, setBgmUrl] = useState(DEFAULT_BGM);
  const [customUrl, setCustomUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [vp, setVp] = useState({ w: typeof window !== 'undefined' ? window.innerWidth : 800, h: typeof window !== 'undefined' ? window.innerHeight : 600 });
  const isMobile = vp.w < 768;
  const isMobileRef = useRef(isMobile); isMobileRef.current = isMobile;

  // --- 永続データ ---
  const [unlocked, setUnlocked] = useState<Record<string, number>>(() => loadUnlocked());
  const unlockedRef = useRef(unlocked); unlockedRef.current = unlocked;
  const [seenEndings, setSeenEndings] = useState<Record<string, number>>(() => loadSeenEndings());
  const lifeRef = useRef<LifetimeStats>(loadLifetime());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showBook, setShowBook] = useState(false);
  const [highScores, setHighScores] = useState<ScoreEntry[]>([]);

  // --- 音 ---
  const playerRef = useRef<SongPlayer | null>(null);
  const [songReady, setSongReady] = useState(false);
  const micRef = useRef<MicDetector>(new MicDetector());
  const [micOn, setMicOn] = useState(false);
  const [micTesting, setMicTesting] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const menuBgmRef = useRef<HTMLAudioElement>(null);

  // --- プレイ中（毎フレーム触るものは ref） ---
  const engineRef = useRef<JudgeEngine | null>(null);
  const notesRef = useRef<NoteState[]>([]);
  const burnsRef = useRef<BurnState[]>([]);
  const flagsRef = useRef<{ mirror: boolean; hidden: boolean; nu: boolean; buzz: boolean; lastHit: number; lastJudge: string; stageUp?: number }>({ mirror: false, hidden: false, nu: false, buzz: false, lastHit: 0, lastJudge: '' });
  // 背景の「な」は飾り（クリックでは何も起きない。special「な」は別）
  const runRef = useRef<RunStats>(emptyRun('30s'));
  const chartRef = useRef(buildChart('30s'));
  const subsRef = useRef(0);
  const peakSubsRef = useRef(0);
  const comboRef = useRef(0);
  /** ノリ：登録者の倍率のもと。ふつうはコンボと同じだが、のがしても（むずかしさに応じて）いくらか残る */
  const heatRef = useRef(0);
  /** この回の決まり（むずかしさ＋応援モード） */
  const ruleRef = useRef(ruleOf('normal', false));
  const rescueRef = useRef(0);
  /** 直前の何回かの「押した時刻 − いちばん近い音符」。そろってずれていたら、その場で補正する */
  const syncRef = useRef<{ d: number[]; n: number }>({ d: [], n: 0 });
  const viewersRef = useRef(VIEWERS.start);
  const strikesRef = useRef(0);
  const buzzUntilRef = useRef(-1);
  const effectsRef = useRef<{ id: ItemId; until: number }[]>([]);
  const milestoneIdxRef = useRef(0);
  const nextSpecialRef = useRef(7);
  const announcedRef = useRef<Set<number>>(new Set());
  const finishingRef = useRef(false);
  const pauseAtRef = useRef(0);
  const hitRef = useRef(0);
  const playAreasRef = useRef<() => { top: { y: number; h: number }; bottom: { y: number; h: number } }>(() => ({ top: { y: 0, h: 0 }, bottom: { y: 0, h: 0 } }));
  // 強弱・伸ばし
  const keysDownRef = useRef<Set<string>>(new Set());          // 押しているキー
  const pointersDownRef = useRef<Set<number>>(new Set());      // 画面に触れている指
  const lastHitRef = useRef<{ note: NoteState; at: number; src: 'mic' | 'tap' } | null>(null);
  const activeHoldRef = useRef<NoteState | null>(null);        // 伸ばし中の音符
  const holdGapRef = useRef<number | null>(null);              // 声・指・キーが離れた時刻（少しの途切れは許す）
  const voicePeaksRef = useRef<number[]>([]);                  // 最近の声の大きさ（ふつうの声の基準）
  const cutQueueRef = useRef<CutInData[]>([]);
  const cutTimerRef = useRef<number | null>(null);
  const cutCurRef = useRef<CutInData | null>(null);
  const runUnlockedRef = useRef<string[]>([]);
  const isNewRecordRef = useRef(false);
  const prevBestRef = useRef(0);

  // --- プレイ中（画面に出すもの） ---
  const [subs, setSubs] = useState(0);
  const [combo, setCombo] = useState(0);
  const [heat, setHeat] = useState(0);
  /** 助け舟：つづけて届かなかった回数と、応援モード（判定が広い・減りにくい）。クリアしたら外れる */
  const [failStreak, setFailStreak] = useState(0);
  const [assist, setAssist] = useState(false);
  const assistRef = useRef(assist); assistRef.current = assist;
  /** いま配信している場所（登録者のいちばん多かったときで決まる。減っても戻らない） */
  const [stageK, setStageK] = useState(0);
  const stageKRef = useRef(0);
  const [bestStage, setBestStage] = useState(loadBestStage);
  /** コンボの節目（25・50・100…）の演出 */
  const [comboFx, setComboFx] = useState<{ id: number; n: number } | null>(null);
  /** 画面の切り替えの帯 */
  const [wipe, setWipe] = useState(0);
  const [viewers, setViewers] = useState(VIEWERS.start);
  const [strikes, setStrikes] = useState(0);
  const [judge, setJudge] = useState<{ id: number; text: string; cls: string; hint?: string } | null>(null);
  /** 次の炎上の予告（何秒前から、どの炎上か・やること） */
  const [burnNotice, setBurnNotice] = useState<{ id: number; pattern: BurnPattern; sec: number; center: boolean } | null>(null);
  const [countdown, setCountdown] = useState<string | null>(null);
  // 上の時間のバー：毎回 Game ぜんぶを描き直さないよう、バーの幅だけ直接書きかえる
  const timeBarRef = useRef<HTMLDivElement>(null);
  const setTimePct = (v: number) => { if (timeBarRef.current) timeBarRef.current.style.transform = `scaleX(${v})`; };
  const [buzz, setBuzz] = useState(false);
  const [commentMood, setCommentMood] = useState<CommentMood>('normal');
  const [cutIn, setCutIn] = useState<CutInData | null>(null);
  const [tempMood, setTempMood] = useState<ShiashiaMood | null>(null);
  const [specials, setSpecials] = useState<{ id: number; top: number; dur: number }[]>([]);
  const [itemCard, setItemCard] = useState<{ id: number; def: ItemDef; until: number; total: number } | null>(null);
  const [activeFx, setActiveFx] = useState<ItemId[]>([]);
  const [particles, setParticles] = useState<NaParticle[]>([]);
  const [shake, setShake] = useState('');
  const [ending, setEnding] = useState<Ending | null>(null);
  const [endingIsNew, setEndingIsNew] = useState(false);
  const luckyRef = useRef(false);                 // タイトルの虹色の「な」から入ったエンディング（終わったらタイトルへ戻る）
  const replayRef = useRef(false);                // ずかんから見直しているエンディング（終わったらずかんへ戻る）
  const [luckyFx, setLuckyFx] = useState(false);
  const [revealT, setRevealT] = useState(0);
  const [banFlash, setBanFlash] = useState(false);
  /** 最後まで走りきった瞬間の大きな文字 */
  const [finishFx, setFinishFx] = useState<'clear' | 'near' | 'end' | null>(null);
  const [storyIdx, setStoryIdx] = useState(0);
  // タイトル画面のおまけ
  const seatedReactRef = useRef<((r: Reaction) => void) | null>(null);
  const styleBannerIdRef = useRef(-1);
  const titlePokeRef = useRef({ n: 0, at: 0 });
  const [reactSay, setReactSay] = useState<{ id: number; text: string } | null>(null);
  const [kiaOn, setKiaOn] = useState(false);
  /** きあきあを呼んだ回数（3 回で画面がこわれてゲームオーバー → きれいな画面に戻って 0 から） */
  const kiaCountRef = useRef(0);
  const [deathOn, setDeathOn] = useState(false);
  /** 炎上の結果の演出（大炎上・鎮火） */
  const [burnFx, setBurnFx] = useState<BurnFxData | null>(null);
  const burnFxShownRef = useRef(new Set<number>());
  const holdGapBurnRef = useRef<number | null>(null);
  const [crackSeed, setCrackSeed] = useState<number | null>(null);
  const [crackLevel, setCrackLevel] = useState(1);     // 何回目の割れか（回数が増えるほどひどく割れる）
  const [crackFixing, setCrackFixing] = useState(false);
  const [showFortune, setShowFortune] = useState(false);
  const [titlePops, setTitlePops] = useState(() => lifeRef.current.titlePops ?? 0);
  const [logo, setLogo] = useState({ i: 0, id: 0 });
  const [showSettings, setShowSettings] = useState(false);
  // 画面チェンジ（譜面の見た目が音ゲー風に切り替わる）
  const scheduleRef = useRef<StyleSeg[]>([{ t: -1e9, style: 'lane' }]);
  const heavenCueRef = useRef<Set<number>>(new Set());     // してみた動画：予約したお手本の音
  const segDirtyRef = useRef<Set<number>>(new Set());
  const lastSegRef = useRef(0);
  const [trackStyle, setTrackStyle] = useState<TrackStyle>('lane');
  const [styleBanner, setStyleBanner] = useState<{ id: number; style: TrackStyle } | null>(null);

  const quota = QUOTA[mode];
  const chaos = Math.min(1, Math.log10(subs + 1) / 8);

  /* ---------------- 共通 ---------------- */
  // 効果音：先に読み込んでおく＋ボタンを押したときの音
  useEffect(() => { preloadSfx(); return installButtonSfx(() => settingsRef.current.volume); }, []);
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const pushToasts = (ids: string[]) => {
    if (!ids.length) return;
    const now = Date.now();
    const items = ids.map((id, i) => ({ id: now + i, achievement: achievementById(id)! })).filter((x) => x.achievement);
    if (items.length) playSfx('achieve', { volume: settingsRef.current.volume });
    setToasts((p) => [...p, ...items]);
    items.forEach((it) => setTimeout(() => setToasts((p) => p.filter((t) => t.id !== it.id)), 4200));
  };
  /** 実績の判定。プレイ中は画面に出さず、結果画面でまとめて見せる */
  const checkAchievements = (run: Partial<RunStats> | null, quiet: boolean) => {
    const newly = evaluate(run, lifeRef.current, countSeen(seenEnds()), TOTAL_ENDINGS, unlockedRef.current);
    if (!newly.length) return newly;
    const now = Date.now();
    const next = { ...unlockedRef.current };
    newly.forEach((id) => { next[id] = now; });
    unlockedRef.current = next;
    saveUnlocked(next);
    setUnlocked(next);
    if (!quiet) pushToasts(newly);
    return newly;
  };
  const seenEnds = () => loadSeenEndings();
  const bumpLife = (p: Partial<LifetimeStats>) => { lifeRef.current = { ...lifeRef.current, ...p }; saveLifetime(lifeRef.current); };

  const difficulty: Difficulty = settings.difficulty || 'normal';
  const loadScores = useCallback((m: GameMode, d: Difficulty) => {
    try { setHighScores(JSON.parse(localStorage.getItem(LS_KEYS.scores(m, d)) || '[]')); } catch { setHighScores([]); }
  }, []);
  useEffect(() => { loadScores(mode, difficulty); }, [mode, difficulty, loadScores]);

  // マイクの設定を反映
  useEffect(() => { micRef.current.threshold = settings.threshold; }, [settings.threshold]);

  const refreshDevices = useCallback(async () => {
    try { setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput')); } catch { /* noop */ }
  }, []);
  useEffect(() => {
    if (TAP_ONLY || !navigator.mediaDevices) return;
    refreshDevices();
    navigator.mediaDevices.addEventListener?.('devicechange', refreshDevices);
    return () => navigator.mediaDevices.removeEventListener?.('devicechange', refreshDevices);
  }, [refreshDevices]);

  const ensureMic = async () => {
    if (TAP_ONLY) return false;
    if (micOn) return true;
    try {
      await micRef.current.start(settingsRef.current.deviceId || undefined);
      setMicOn(true);
      refreshDevices();
      return true;
    } catch {
      setError('マイクが使えませんでした（ブラウザでマイクを許可してください）。キーボード・タップに戻しました。');
      setSettings({ input: 'tap' });
      return false;
    }
  };
  const stopMic = () => { micRef.current.stop(); setMicOn(false); setMicTesting(false); };
  /** あそびかたの切り替え。声にしたら、その場でマイクが使えるか確かめる（使えなければキーボードに戻す） */
  const chooseInput = async (m: 'mic' | 'tap'): Promise<boolean> => {
    setError(null);
    if (m === 'tap') { stopMic(); setSettings({ input: 'tap' }); return true; }
    setSettings({ input: 'mic' });
    return ensureMic();
  };

  // メニュー BGM
  // してみた動画（MV のミニゲーム）は読みこみが重いので、タイトル・あそびかたの画面で手があいているうちに読んでおく
  useEffect(() => {
    if ((gameState !== 'READY' && gameState !== 'RULES') || settings.arcade === false) return;
    const id = window.setTimeout(() => { const ric = (window as any).requestIdleCallback; if (ric) ric(() => loadRH(), { timeout: 3000 }); else loadRH(); }, 2500);
    return () => window.clearTimeout(id);
  }, [gameState, settings.arcade]);

  useEffect(() => {
    const el = menuBgmRef.current;
    if (!el) return;
    el.volume = settings.volume * 0.8;
    if (gameState === 'READY') {
      const play = () => { el.play().catch(() => {}); };
      el.play().catch(() => {
        window.addEventListener('pointerdown', play, { once: true });
        window.addEventListener('keydown', play, { once: true });
      });
      return () => { window.removeEventListener('pointerdown', play); window.removeEventListener('keydown', play); };
    }
    el.pause();
    if (gameState === 'PLAYING') el.currentTime = 0;
  }, [gameState, settings.volume, settings.menuBgm]);

  /* ---------------- 演出ヘルパー ---------------- */
  const showJudge = (text: string, cls: string, hint?: string) => setJudge({ id: performance.now(), text, cls, hint });
  useEffect(() => {
    if (!judge) return;
    const id = judge.id;
    const t = setTimeout(() => setJudge((j) => (j && j.id === id ? null : j)), 520);
    return () => clearTimeout(t);
  }, [judge]);
  const doShake = (cls: string, ms: number) => { setShake(cls); setTimeout(() => setShake(''), ms); };
  const flashMood = (m: ShiashiaMood, ms: number) => { setTempMood(m); setTimeout(() => setTempMood((x) => (x === m ? null : x)), ms); };

  /** タイトルの虹色の「な」を割った：通知が鳴りやまない演出のあと、「運良くバズったエンド」へ */
  const startLucky = () => {
    if (luckyRef.current) return;
    luckyRef.current = true;
    setLuckyFx(true);
    preloadBackdrop(endingArt('lucky'));
    se('special', { gain: 0.9 });
    [0.25, 0.45, 0.62, 0.77, 0.9, 1.0, 1.1].forEach((d, i) => se('ui_toggle', { gain: 0.5, rate: 1.1 + i * 0.05, delay: d }));
    setTimeout(() => {
      const e = endingById('lucky');
      const seen = loadSeenEndings();
      const isNew = !seen[e.id];
      const nextSeen = { ...seen, [e.id]: seen[e.id] || Date.now() };
      saveSeenEndings(nextSeen);
      setSeenEndings(nextSeen);
      checkAchievements(null, false);
      setLuckyFx(false);
      setEnding(e);
      setEndingIsNew(isNew);
      setGameState('ENDING');
    }, 1700);
  };

  // テスト用：エンディングを直接見る（ふだんは何もしない）
  useEffect(() => {
    if (!(window as any).__naHook) return;
    (window as any).__naEnding = (id: string | null) => { if (!id) { setEnding(null); setGameState('READY'); return; } luckyRef.current = true; setEnding(endingById(id)); setEndingIsNew(true); setGameState('ENDING'); };
    (window as any).__naCard = (over: Partial<RunStats>, id: string) => { const r = { ...runRef.current, ...over } as RunStats; return drawShareCard({ run: r, ending: endingById(id), rank: rankOf(r), title: shareTitle(r), name: '', endSeen: 7, endTotal: TOTAL_ENDINGS, shot: getShot(), scene: getScene(), vs: null }); };
  }, []);

  /** タイトルの「な」の風船を割ったとき：初期の激しい「な」アニメのどれかを、割れた所から出す */
  const spawnBalloonNa = (x: number, y: number, gold: boolean) => {
    if (perf.lite && Math.random() < 0.5) return;
    const WILD: [NaVariant, Rarity][] = [
      ['pop', 'normal'], ['spin', 'normal'], ['bounce', 'normal'], ['zigzag', 'normal'], ['wave', 'normal'], ['slide', 'normal'],
      ['rainbow', 'uncommon'], ['giant', 'uncommon'], ['swarm', 'uncommon'], ['ring', 'uncommon'], ['shadow', 'uncommon'], ['neon', 'uncommon'],
      ['chain', 'rare'], ['thunder', 'rare'], ['flip', 'rare'], ['blackhole', 'rare'], ['pixel', 'rare'],
      ['tsunami', 'ultra'], ['chaos', 'ultra'], ['matrix', 'ultra'],
    ];
    // 金の「な」はレア以上
    const pool = gold ? WILD.filter(([, r]) => r === 'rare' || r === 'ultra') : WILD;
    const [v, r] = pool[Math.floor(Math.random() * pool.length)];
    const ps = createParticles(v, r);
    const px = `${(x / Math.max(1, window.innerWidth)) * 100}%`, py = `${(y / Math.max(1, window.innerHeight)) * 100}%`;
    // その場で起きるアニメは、割れた所から
    if (['pop', 'spin', 'neon', 'flip', 'thunder', 'pixel', 'ring', 'rainbow', 'bounce'].includes(v)) ps.forEach((p) => { p.left = px; p.top = py; });
    if (v === 'giant') ps.forEach((p) => { p.left = px; });
    setParticles((prev) => [...prev, ...ps].slice(isMobileRef.current ? -45 : -80));
  };
  const spawnBackgroundNa = () => {
    if (perf.lite) return;
    const ps = createParticles(pickVariant(rollRarity(flagsRef.current.buzz)), 'normal');
    if (flagsRef.current.nu) ps.forEach((p) => { p.text = p.text.replace(/な/g, 'ぬ'); });
    setParticles((prev) => [...prev, ...ps].slice(isMobileRef.current ? -45 : -70));
  };
  /** 画面チェンジの瞬間：「な」が降ってきたり、横切ったり、まとめてドバッと出す */
  const spawnSwitchBurst = () => {
    if (perf.lite) return;
    const kinds: [Parameters<typeof createParticles>[0], Parameters<typeof createParticles>[1]][] = [
      ['swarm', 'uncommon'], ['fall', 'normal'], ['fall', 'normal'], ['wave', 'normal'], ['slide', 'normal'], ['zigzag', 'normal'],
    ];
    if (Math.random() < 0.35) kinds.push(['chain', 'rare']);
    const ps = kinds.flatMap(([v, r]) => createParticles(v, r));
    if (flagsRef.current.nu) ps.forEach((p) => { p.text = p.text.replace(/な/g, 'ぬ'); });
    setParticles((prev) => [...prev, ...ps].slice(isMobileRef.current ? -45 : -80));
  };
  useEffect(() => {
    const iv = setInterval(() => setParticles((prev) => {
      const now = Date.now();
      const f = prev.filter((p) => now - Math.floor(p.id / 100) < p.life + 1500);
      return f.length !== prev.length ? f : prev;
    }), 600);
    return () => clearInterval(iv);
  }, []);

  /* ---------------- カットイン ---------------- */
  const playNextCut = () => {
    // 待っているうちに古くなった節目のお知らせは出さない（次の節目が来ている・7 秒以上待った）。ノルマ達成だけは必ず出す
    const q = cutQueueRef.current, nowC = performance.now();
    cutQueueRef.current = q.filter((c, i) => !c.at || c.quota || (nowC - c.at < 7000 && !q.slice(i + 1).some((x) => x.at)));
    if (cutCurRef.current || !cutQueueRef.current.length) return;
    // 画面チェンジの案内（切り替えの 2.3 秒前〜2.7 秒後）とかぶるカットインは、案内が終わるまで待つ
    const head = cutQueueRef.current[0];
    if (head.event !== 'burn' && head.event !== 'ban' && gameStateRef.current === 'PLAYING') {
      const tNow = playerRef.current?.time() ?? 0;
      const end = tNow + head.durationMs / 1000;
      const sw = scheduleRef.current.slice(1).find((g) => end > g.t - 2.3 && tNow < g.t + 2.7);
      if (sw) { cutTimerRef.current = window.setTimeout(playNextCut, Math.max(200, (sw.t + 2.7 - tNow) * 1000)); return; }
    }
    const d = cutQueueRef.current.shift()!;
    cutCurRef.current = d;
    setCutIn(d);
    cutTimerRef.current = window.setTimeout(() => {
      cutCurRef.current = null;
      setCutIn(null);
      cutTimerRef.current = window.setTimeout(playNextCut, 280);
    }, d.durationMs);
  };
  const queueCut = (d: Omit<CutInData, 'id'>, urgent = false) => {
    const data = { ...d, id: performance.now() + Math.random() };
    if (urgent) {
      if (cutTimerRef.current) clearTimeout(cutTimerRef.current);
      if (cutCurRef.current && cutCurRef.current.event !== 'burn' && cutCurRef.current.event !== 'ban') cutQueueRef.current.unshift(cutCurRef.current);
      cutCurRef.current = null;
      cutQueueRef.current.unshift(data);
    } else {
      cutQueueRef.current.push(data);
    }
    playNextCut();
  };
  const clearCuts = () => {
    if (cutTimerRef.current) clearTimeout(cutTimerRef.current);
    cutQueueRef.current = []; cutCurRef.current = null; setCutIn(null);
  };

  /* ---------------- 視聴者・登録者 ---------------- */
  const setViewersV = (v: number) => {
    viewersRef.current = Math.max(0, Math.min(100, v));
    setViewers(Math.round(viewersRef.current));
  };
  const addSubs = (n: number) => {
    subsRef.current = Math.max(0, subsRef.current + n);
    if (subsRef.current > peakSubsRef.current) peakSubsRef.current = subsRef.current;
    setSubs(subsRef.current);
    // 登録者が増えたら、配信する場所が出世する
    const sk = stageOf(peakSubsRef.current);
    if (sk > stageKRef.current) { stageKRef.current = sk; setStageK(sk); preloadStage(sk + 1); flagsRef.current.stageUp = performance.now(); se('fanfare', { gain: 0.45 }, true); }
    // 節目のカットイン
    const passed: typeof MILESTONES[number][] = [];
    while (milestoneIdxRef.current < MILESTONES.length && subsRef.current >= MILESTONES[milestoneIdxRef.current].subs) passed.push(MILESTONES[milestoneIdxRef.current++]);
    // 一気に増えて節目をいくつも飛びこえたときは、いちばん上だけ（とノルマ達成）を出す
    for (const m of passed.filter((x, i) => i === passed.length - 1 || x.subs === QUOTA[runRef.current.mode])) {
      queueCut({ event: m.event, title: m.title, sub: m.sub, move: STAGES.find((x) => x.subs === m.subs)?.move, shield: m.shield, quota: m.subs === QUOTA[runRef.current.mode], durationMs: 2900, at: performance.now() });
      playJingle(playerRef.current?.ctx ?? null, m.subs === QUOTA[runRef.current.mode] ? 'clear' : 'milestone', settingsRef.current.volume);
    }
  };
  const startBuzz = (t: number) => {
    buzzUntilRef.current = t + BUZZ_EIGHTHS * EIGHTH;
    flagsRef.current.buzz = true;
    setBuzz(true);
    requestShot('play');      // シェア画像用：バズった瞬間のしあしあ
    runRef.current.buzzes++;
    setViewersV(VIEWERS.buzzReset);
    showJudge('バズった！ 登録者2倍', 'text-amber-300');
    if (se('buzz', { gain: 0.8 })) { se('coins', { delay: 0.25 }); se('coins', { delay: 0.45, rate: 1.2 }); }
    else playJingle(playerRef.current?.ctx ?? null, 'milestone', settingsRef.current.volume);
  };
  const checkViewers = (t: number) => {
    if (viewersRef.current >= 100 && !flagsRef.current.buzz) startBuzz(t);
    if (viewersRef.current <= 0) {
      if (rescueRef.current > 0) {
        // 助け舟：きあきあが宣伝してくれて、視聴者が戻る
        rescueRef.current--;
        setViewersV(VIEWERS.rescue);
        queueCut({ event: 'collab', title: 'きあきあが来てくれた！', sub: '宣伝で、視聴者がもどった', durationMs: 2200 });
        se('fanfare', { gain: 0.6 });
      } else finishGame('cutoff');
    }
  };
  /** コンボが切れた。倍率のもと（ノリ）は、むずかしさに応じていくらか残る */
  const breakCombo = () => { comboRef.current = 0; setCombo(0); heatRef.current *= ruleRef.current.comboKeep; setHeat(heatRef.current); };

  /* ---------------- 入力 ---------------- */
  /**
   * 判定に使うタイミング補正（秒）。タイミング合わせをしていなければ、音が出るまでの遅れ＋押してから届くまでの目安を使う
   */
  const effOffset = (src: 'mic' | 'tap') => {
    const v = offsetsRef.current[src];
    if (v != null) return v;
    return (playerRef.current?.outLatency() ?? 0) + (src === 'mic' ? 0.07 : 0.03);
  };
  /**
   * いま耳に聞こえている（はずの）曲の時刻。画面はぜんぶこれに合わせて描く。
   * 音が耳に届くまでの遅れは、タイミング合わせで測った値を使う（ブラウザの申告は、ワイヤレスイヤホンなどで当てにならないため）。まだなら申告の値
   */
  const visNow = () => { const p = playerRef.current; if (!p) return 0; return p.time() - (offsetsRef.current.vis ?? p.outLatency()) * p.getRate(); };
  /** 1 プレイのズレ（押した時刻 − 音符の時刻）。結果画面で「早い／遅い」と補正のおすすめを出す */
  const dtsRef = useRef<number[]>([]);
  /** タップ音「曲に合わせる」で予約した音符 */
  const tickedRef = useRef<Set<number>>(new Set());

  /** 強弱のボーナス（合っていたら登録者を上乗せ） */
  const curMul = () => {
    const fx = effectsRef.current;
    return (flagsRef.current.buzz ? 2 : 1) * (fx.some((x) => x.id === 'superchat') ? 3 : 1) * (flagsRef.current.nu ? 0.7 : 1) * chartRef.current.gainMul;
  };
  const judgePower = (n: NoteState, ok: boolean) => {
    if (n.powerOk !== undefined || !n.power) return;
    n.powerOk = ok;
    const run = runRef.current;
    run.powerTotal++;
    if (ok) {
      run.powerOk++;
      addSubs(gainFor(n.t, 'perfect', heatRef.current, viewersRef.current, curMul(), chartRef.current.comboFull) * (n.power === 'big' ? 1 : 0.5));
      showJudge(n.power === 'big' ? (settingsRef.current.input === 'mic' ? '大声ナイス！' : '同時押しナイス！') : 'ささやきナイス！', n.power === 'big' ? 'text-orange-300' : 'text-violet-300');
      if (n.power === 'big') { doShake('shake', 250); if (tapSoundOf(settingsRef.current) !== 'beat') se('g_hit_big', { gain: 0.9 }, true); }
    } else if (chartRef.current.difficulty === 'hard' || settingsRef.current.input === 'mic') {      // ふつうは、できたらボーナス（できなくても何も言わない）
      showJudge(n.power === 'big' ? (settingsRef.current.input === 'mic' ? 'もっと大きく！' : '2つ同時に！') : 'もっと小さく！', 'text-violet-200');
    }
  };
  /** 声の大きさを、その人のふつうの声とくらべる */
  const voiceLevel = (peak: number): 'small' | 'normal' | 'big' => {
    const arr = voicePeaksRef.current;
    const thr = micRef.current.threshold;
    let lv: 'small' | 'normal' | 'big';
    if (arr.length < 5) lv = peak > thr + 35 ? 'big' : peak < thr + 10 ? 'small' : 'normal';
    else {
      const med = [...arr].sort((a, b) => a - b)[arr.length >> 1];
      lv = peak >= Math.max(med * 1.3, med + 10) ? 'big' : peak <= Math.min(med * 0.72, med - 8) ? 'small' : 'normal';
    }
    arr.push(peak); if (arr.length > 15) arr.shift();
    return lv;
  };

  /**
   * その場で直す：いつも同じだけ早い（遅い）人は、判定のほうを寄せる。
   * 8 回ぶんのまん中が 45ms 以上ずれていて、ばらつきが小さいときだけ。1 回のプレイで 2 回まで
   */
  const liveSync = (tc: number) => {
    const q = syncRef.current, e = engineRef.current;
    if (!e || q.n >= 2 || settingsRef.current.autoOffset === false) return;
    let best = Infinity; for (const n of e.notes) { if (n.t < tc - 0.2) continue; if (n.t > tc + 0.2) break; if (Math.abs(tc - n.t) < Math.abs(best)) best = tc - n.t; }
    if (Math.abs(best) > 0.17) return;
    q.d.push(best); if (q.d.length < 8) return; if (q.d.length > 8) q.d.shift();
    const a = [...q.d].sort((x, y) => x - y), med = (a[3] + a[4]) / 2, dev = [...a].map((x) => Math.abs(x - med)).sort((x, y) => x - y)[4];
    if (Math.abs(med) < 0.045 || dev > 0.035) return;
    q.n++; q.d = []; dtsRef.current = [];
    setOffset('tap', Math.round((effOffset('tap') + med * 0.8) * 1000) / 1000);
    showJudge('タイミングを合わせました', 'text-emerald-300');
  };

  const segsStyleAt = (tt: number) => { const sg = scheduleRef.current; return sg[segIndexAt(sg, tt)].style; };
  const hitPosRef = useRef<((n: NoteState) => { x: number; y: number; r: number } | null) | null>(null);
  /**
   * evT：押した瞬間の時刻（イベントの timeStamp、performance.now() と同じ時計）。
   * 画面の描画が重くて、押してから処理されるまで遅れても、押した瞬間の曲の時刻で判定する
   */
  const handleInput = (src: 'mic' | 'tap', pos?: { x: number; y: number }, evT?: number) => {
    if (gameStateRef.current !== 'PLAYING' || finishingRef.current) return;
    const p = playerRef.current, e = engineRef.current;
    if (!p || !e) return;
    // 押した瞬間の手ごたえ（キーボード・タップのとき。当たっても外れても鳴らす）
    if (src === 'tap' && tapSoundOf(settingsRef.current) === 'press') { const pc = p.ctx; playTap({ volume: settingsRef.current.volume, ctx: pc && pc.state === 'running' ? pc : null, pitch: 0.95 + Math.random() * 0.1 }); }
    // 押した手ごたえは振動で（音とちがって、すぐ届く。対応しているスマホだけ）
    if (src === 'tap' && canVibrate && settingsRef.current.vibe !== false) { try { (navigator as any).vibrate(10); } catch { /* noop */ } }
    // 伸ばし中は、ほかの入力を数えない（空振りにしない）
    if (activeHoldRef.current) return;
    // 大きい「な」の 2 つ目のキー（同時押し）・2 本目の指
    const lh = lastHitRef.current;
    if (src === 'tap' && lh && lh.note.power === 'big' && lh.note.powerOk === undefined && performance.now() - lh.at < 90) {
      judgePower(lh.note, true);
      return;
    }
    // 押した瞬間までさかのぼる（処理が遅れたぶん。おかしな値のときは使わない）
    const lag = evT != null && evT > 0 ? (performance.now() - evT) / 1000 : 0;
    const t = p.time() - (lag > 0 && lag < 0.3 ? lag : 0) * p.getRate();
    if (t < chartRef.current.firstT - 0.6) return;     // カウント中は数えない
    const off = effOffset(src);
    const tc = t - off * p.getRate();
    // 通常モード（タップ・クリック）：ノーツの場所を押したときだけ当たり。キーボードは場所がないので、どこでもよい
    const posCheck = src === 'tap' && pos && settingsRef.current.tapMode === 'normal' && hitPosRef.current;
    const r = e.input(tc, posCheck ? (n) => { const hp = hitPosRef.current?.(n); return !hp || Math.hypot(hp.x - pos!.x, hp.y - pos!.y) <= hp.r; } : undefined);
    if (r.type === 'wrongSpot') { showJudge('そこじゃない', 'text-violet-200'); return; }
    const run = runRef.current;
    if (src === 'tap') liveSync(tc);
    if (r.type === 'hit') {
      const j: Judge = r.judge;
      comboRef.current++;
      setCombo(comboRef.current);
      heatRef.current = Math.min(chartRef.current.comboFull, heatRef.current + 1); setHeat(heatRef.current);
      run.hits++; run[j]++;
      if (comboRef.current > run.maxCombo) run.maxCombo = comboRef.current;
      if (comboRef.current === 10 || (comboRef.current >= 25 && comboRef.current % 25 === 0)) { setComboFx({ id: performance.now(), n: comboRef.current }); se('hold_ok', { gain: 0.5, rate: 1.1 }, true); }
      const fx = effectsRef.current;
      const mul = (flagsRef.current.buzz ? 2 : 1) * (fx.some((x) => x.id === 'superchat') ? 3 : 1) * (flagsRef.current.nu ? 0.7 : 1);
      const ch = chartRef.current;
      addSubs(gainFor(r.note.t, j, heatRef.current, viewersRef.current, mul * ch.gainMul, ch.comboFull));
      // バズ中は視聴者が増えない（バズを連発しないように）
      if (!flagsRef.current.buzz) setViewersV(viewersRef.current + VIEWERS.hit[j] * ch.viewerMul);
      // 伸ばし・強弱
      const n = r.note;
      dtsRef.current.push(r.dt);
      lastHitRef.current = { note: n, at: performance.now(), src };
      if (n.kind === 'hold') { n.hold = 'on'; activeHoldRef.current = n; holdGapRef.current = null; }
      if (src === 'mic') {
        // 声の大きさは、声が出てから少しのあいだのいちばん大きい所で決める
        setTimeout(() => { const lv = voiceLevel(micRef.current.peakSinceOnset); if (n.power) judgePower(n, lv === n.power); }, 75);
      } else if (n.power === 'small') {
        n.powerOk = true;                      // キーボード・タップは小さい「な」の指定なし
      } else if (n.power === 'big') {
        setTimeout(() => { if (n.powerOk === undefined) judgePower(n, false); }, 100);
      }
      hitRef.current = performance.now();
      flagsRef.current.lastHit = hitRef.current;
      flagsRef.current.lastJudge = j;
      showJudge(j === 'perfect' ? 'PERFECT' : j === 'great' ? 'GREAT' : 'GOOD', j === 'perfect' ? 'text-amber-300' : j === 'great' ? 'text-pink-400' : 'text-sky-300', j === 'perfect' ? undefined : r.dt < 0 ? 'はやい' : 'おそい');
      // してみた動画の「まね」の音は、お手本と同じように拍ぴったりに予約してある（下のループ）。「押した瞬間」の設定のときだけ、ここで鳴らす
      const hv = heavenSecAt(scheduleRef.current, n.t);
      if (src === 'tap' && tapSoundOf(settingsRef.current) === 'press') {
        if (hv && n.hv) se(HEAVEN_SFX[hv.game].reply, { rate: heavenRate(hv.game, n.hv.k, hv.pairs[n.hv.pair].pat.length), gain: 0.95 }, true);
        else se('g_hit', { rate: j === 'perfect' ? 1.12 : j === 'great' ? 1 : 0.88, gain: (n.vel ? Math.min(1.3, n.vel) : 1) * 0.85 }, true);
      }
      // コンボの声（「コンボ！」）は、プレイの途中で耳に残って気になるので鳴らさない（文字の COMBO だけ）
      if (Math.random() < 0.18 + chaos * 0.6) spawnBackgroundNa();
      checkViewers(t);
    } else if (r.type === 'extra') {
      const R = ruleRef.current;
      run.extras++;
      if (R.extraBreaks) breakCombo();
      if (R.extra) setViewersV(viewersRef.current + R.extra);
      if (R.extra || R.extraBreaks) showJudge('空振り', 'text-violet-200');
      checkViewers(t);
    } else if (r.type === 'burnHit') {
      // 炎上チャレンジの合図に合わせられた
      const pat = r.burn.plan?.pattern;
      showJudge(pat === 'apology' ? 'ペコリ！' : pat === 'delete' ? '削除！' : pat === 'dodge' ? 'よけた！' : 'ごめん！', 'text-orange-300');
      // 音は拍ぴったりに予約してある（下のループ）。「押した瞬間」の設定のときだけ、ここで鳴らす
      if (tapSoundOf(settingsRef.current) === 'press') se(BURN_SFX[pat ?? 'silent'], { gain: 0.9 }, true);
      setViewersV(viewersRef.current + 2);
      hitRef.current = performance.now();
    } else if (r.type === 'burnMash') {
      se('pop', { rate: 1.4 + Math.random() * 0.4, gain: 0.45 }, true);
      hitRef.current = performance.now();
      const pl = r.burn.plan; if (pl && pl.mash === pl.mashTarget) { showJudge('消えた！', 'text-sky-300'); se('fix', {}, true); }
    } else if (r.type === 'burnJump') {
      se('poke_jump', { gain: 0.5 }, true);
    } else if (r.type === 'burnHold') {
      holdGapBurnRef.current = null;
    } else if (r.type === 'fuel') {
      onFuel(r.burn.id, r.first, t);
    }
  };
  /** 火に油：登録者・視聴者が減る。その炎上で初めてなら警告 1 つ（3 つで BAN）。大炎上の演出 */
  const onFuel = (burnId: number, first: boolean, t: number) => {
    const run = runRef.current;
    {
      const R = ruleRef.current;
      breakCombo();
      addSubs(-subsRef.current * R.fuelLoss);
      setViewersV(viewersRef.current + R.fuel);
      hitRef.current = performance.now();
      showJudge('火に油', 'text-red-400');
      doShake('shake', 350);
      flashMood('shock', 700);
      playJingle(playerRef.current?.ctx ?? null, 'buzz', settingsRef.current.volume);
      if (!burnFxShownRef.current.has(burnId)) { burnFxShownRef.current.add(burnId); setBurnFx({ id: performance.now(), kind: 'fail' }); se('fire', { gain: 0.9 }); se('boom_low', { gain: 0.5, rate: 1.4 }); }
      if (first) {
        run.fuels++;
        strikesRef.current++;
        setStrikes(strikesRef.current);
        if (R.ban && strikesRef.current >= BAN_STRIKES) { finishGame('ban'); return; }
      }
      checkViewers(t);
    }
  };
  const handleInputRef = useRef(handleInput);
  handleInputRef.current = handleInput;

  useEffect(() => {
    micRef.current.onOnset = () => handleInputRef.current('mic');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameStateRef.current === 'PLAYING') {
        if (e.code === 'Escape') { e.preventDefault(); pauseGame(); return; }
        if (e.repeat) return;
        if (PLAY_KEYS.has(e.code)) keysDownRef.current.add(e.code);
        if (PLAY_KEYS.has(e.code) && (TAP_ONLY || settingsRef.current.input === 'tap')) {
          e.preventDefault(); handleInputRef.current('tap', undefined, e.timeStamp);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keysDownRef.current.delete(e.code); };
    const onPtrUp = (e: PointerEvent) => { pointersDownRef.current.delete(e.pointerId); };
    const clearAll = () => { keysDownRef.current.clear(); pointersDownRef.current.clear(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('blur', clearAll);
    return () => {
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPtrUp); window.removeEventListener('pointercancel', onPtrUp); window.removeEventListener('blur', clearAll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- special「な」 ---------------- */
  const takeItem = (id: number, ev: React.PointerEvent) => {
    ev.stopPropagation();
    setSpecials((s) => s.filter((x) => x.id !== id));
    const p = playerRef.current;
    if (!p || gameStateRef.current !== 'PLAYING') return;
    const def = rollItem();
    const run = runRef.current;
    run.items++;
    if (!lifeRef.current.itemsSeen.includes(def.id)) bumpLife({ itemsSeen: [...lifeRef.current.itemsSeen, def.id] });
    playJingle(p.ctx, 'item', settingsRef.current.volume);
    const now = performance.now();
    const until = now + def.seconds * 1000;
    switch (def.id) {
      case 'plus1000': addSubs(1000); break;
      case 'osusume': if (!flagsRef.current.buzz) startBuzz(p.time()); break;
      case 'kirinuki': setViewersV(viewersRef.current + 30); checkViewers(p.time()); break;
      case 'bpmUp': p.setRate(1.2); break;
      case 'bpmDown': p.setRate(0.8); break;
      case 'godMic': if (engineRef.current) engineRef.current.winMul = 1.6; break;
      case 'mirror': flagsRef.current.mirror = true; break;
      case 'nu': flagsRef.current.nu = true; break;
      case 'thumbnail': flagsRef.current.hidden = true; break;
      default: break;
    }
    if (def.seconds > 0) {
      // 同じ種類が出たら延長、BPM は後から出た方が勝つ
      effectsRef.current = effectsRef.current.filter((x) => x.id !== def.id && !((def.id === 'bpmUp' || def.id === 'bpmDown') && (x.id === 'bpmUp' || x.id === 'bpmDown')));
      effectsRef.current.push({ id: def.id, until });
      setActiveFx(effectsRef.current.map((x) => x.id));
    }
    setItemCard({ id: now, def, until: def.seconds > 0 ? until : now + 1800, total: def.seconds > 0 ? def.seconds * 1000 : 1800 });
  };
  const endEffect = (id: ItemId) => {
    const p = playerRef.current;
    switch (id) {
      case 'bpmUp': case 'bpmDown': p?.setRate(1); break;
      case 'godMic': if (engineRef.current) engineRef.current.winMul = 1; break;
      case 'mirror': flagsRef.current.mirror = false; break;
      case 'nu': flagsRef.current.nu = false; break;
      case 'thumbnail': flagsRef.current.hidden = false; break;
      default: break;
    }
  };

  /* ---------------- 流れ ---------------- */
  const prepareSong = () => {
    if (!playerRef.current) playerRef.current = new SongPlayer();
    const p = playerRef.current;
    p.ctx.resume().catch(() => {});
    setSongReady(false);
    p.load(bgmUrl).then(() => setSongReady(true)).catch(() => { setError('曲の読み込みに失敗しました。'); setSongReady(false); });
  };

  const handleStart = async () => {
    setError(null); setShowSettings(false);
    prepareSong();
    if (input === 'mic') { const ok = await ensureMic(); if (!ok) return; }
    setMicTesting(false);
    if (offsetsRef.current[input] == null && !offsetsRef.current.skip) setGameState('CALIBRATE');
    else setGameState('RULES');
  };

  const startPlay = async () => {
    const p = playerRef.current;
    if (!p) return;
    const diff = settingsRef.current.difficulty || 'normal', rule = ruleOf(diff, assistRef.current), arcade = settingsRef.current.arcade !== false && mode !== '10s';
    const ch = buildChart(mode, diff, { arcade, power: rule.power });
    chartRef.current = ch; ruleRef.current = rule; rescueRef.current = rule.rescue; heatRef.current = 0; setHeat(0); syncRef.current = { d: [], n: 0 };
    clearShots(); window.setTimeout(() => { if (gameStateRef.current === 'PLAYING') requestShot('play'); }, 7000);
    // 10 秒は入門なので画面チェンジなし
    scheduleRef.current = buildStyleSchedule(ch.endT, arcade, diff);
    const forcedStyle = (window as any).__forceStyle as TrackStyle | undefined;      // テスト用：画面を固定（heaven は __forceHeaven のゲームだけ）
    if (forcedStyle) scheduleRef.current = forcedStyle === 'heaven' ? forcedHeaven(((window as any).__forceHeaven as HeavenGame[]) ?? ['milk'], ch.endT, diff) : [{ t: -1e9, style: forcedStyle }];
    // してみた動画：1 小節目はお手本、次の小節の同じ所にあなたの「な」を置く
    ch.notes = heavenCallResponse(ch.notes, scheduleRef.current, rule.heavenWin);
    tuneChart(ch, mode, diff);
    heavenCueRef.current = new Set();
    segDirtyRef.current = new Set(); lastSegRef.current = 0;
    activeHoldRef.current = null; holdGapRef.current = null; lastHitRef.current = null; keysDownRef.current.clear(); pointersDownRef.current.clear();
    dtsRef.current = [];
    setTrackStyle('lane'); setStyleBanner(null); styleBannerIdRef.current = -1;
    const eng = new JudgeEngine(ch.notes, ch.burns, rule.win);
    // 炎上チャレンジ：炎上ごとにパターンを決める（声で遊ぶときはいつも「黙れ」）
    const forcedBurn = (window as any).__forceBurn as BurnPattern | undefined;      // テスト用：炎上のパターンを固定
    const pats = forcedBurn ? eng.burns.map(() => forcedBurn) : pickBurnPatterns(eng.burns.length, !TAP_ONLY && settingsRef.current.input === 'mic', diff);
    eng.burns.forEach((b, k) => { b.plan = planBurn(b.start, b.end, b.t0, b.t1, pats[k], { d: diff, need: rule.burnNeed, mash: rule.mash }); });
    burnFxShownRef.current = new Set(); holdGapBurnRef.current = null; setBurnFx(null);
    engineRef.current = eng;
    notesRef.current = eng.notes;
    burnsRef.current = eng.burns;
    if ((window as any).__forceBurn) { (window as any).__engBurns = eng.burns; (window as any).__engNotes = eng.notes; (window as any).__hitPosRef = hitPosRef; (window as any).__songTime = () => visNow(); }
    (window as any).__naHook?.({ player: p, engine: eng, schedule: scheduleRef.current, chart: ch, run: () => runRef.current, input: (x?: { x: number; y: number }) => handleInputRef.current('tap', x), offset: () => effOffset('tap'), hitPos: () => hitPosRef.current, addSubs, viewers: setViewersV });      // テスト用（自動プレイ）
    runRef.current = emptyRun(mode, ch.difficulty, ch.notes.length);
    runRef.current.input = TAP_ONLY ? 'tap' : settingsRef.current.input;
    runRef.current.holdsTotal = ch.notes.filter((n) => n.kind === 'hold').length;
    flagsRef.current = { mirror: false, hidden: false, nu: false, buzz: false, lastHit: 0, lastJudge: '' };
    subsRef.current = 0; peakSubsRef.current = 0; comboRef.current = 0; strikesRef.current = 0;
    stageKRef.current = 0; setStageK(0); setComboFx(null); preloadStage(0); preloadStage(1);
    buzzUntilRef.current = -1; effectsRef.current = []; milestoneIdxRef.current = 0;
    nextSpecialRef.current = 6.5 + Math.random() * 2;
    announcedRef.current = new Set(); finishingRef.current = false; runUnlockedRef.current = [];
    setSubs(0); setCombo(0); setViewersV(VIEWERS.start); setStrikes(0); setBuzz(false); setActiveFx([]); setItemCard(null);
    setSpecials([]); setParticles([]); setBurnNotice(null); setEnding(null); setTempMood(null); setBanFlash(false); setFinishFx(null); setTimePct(1); setCommentMood('normal');
    clearCuts();
    try {
      const prev: ScoreEntry[] = JSON.parse(localStorage.getItem(LS_KEYS.scores(mode, ch.difficulty)) || '[]');
      prevBestRef.current = prev.length ? Math.max(...prev.map((e) => e.score)) : 0;
    } catch { prevBestRef.current = 0; }
    p.setVolume(settingsRef.current.volume);
    p.clicks = settingsRef.current.clicks;
    p.stop();
    await p.start(0);
    // カウントダウンの声「3・2・1」を、曲の拍ぴったりに予約する（声で遊ぶときはマイクが拾うので鳴らさない）
    cancelPendingSfx();
    tickedRef.current = new Set();
    if (voiceOn() && (TAP_ONLY || settingsRef.current.input === 'tap')) {
      // 曲のイントロの「カッ」と同じタイミングで鳴らす
      // 声の「聞こえる拍の位置」は音の頭ではなく母音の立ち上がりなので、声ごとに測った分だけ早めに鳴らす（sfx.ts の ONSET）
      COUNT_IN.forEach(([id, i]) => {
        const when = p.ctxTimeOf(timeOf(i));
        if (when != null) playSfxAt(id, when, { ctx: p.ctx, volume: settingsRef.current.volume, onBeat: true });
      });
    }
    setGameState('PLAYING');
  };

  // 説明を出さない設定なら、曲が読み込めたらすぐ始める
  useEffect(() => {
    if (gameState === 'RULES' && skipRules && songReady) startPlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, skipRules, songReady]);

  const pauseGame = async () => {
    if (gameStateRef.current !== 'PLAYING') return;
    pauseAtRef.current = performance.now();
    runRef.current.pauses++;
    setGameState('PAUSED');
    await playerRef.current?.pause();
  };
  const resumeGame = async () => {
    const d = performance.now() - pauseAtRef.current;
    effectsRef.current.forEach((x) => { x.until += d; });
    setItemCard((c) => (c ? { ...c, until: c.until + d } : c));
    await playerRef.current?.resume();
    setGameState('PLAYING');
  };
  useEffect(() => {
    const onVis = () => { if (document.hidden) pauseGame(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 画面が切り替わったとき、ななめの帯がさっと抜ける（プレイの一時停止・再開では出さない）
  const prevStateRef = useRef<GameState>('READY');
  useEffect(() => {
    const a = prevStateRef.current, b = gameState;
    prevStateRef.current = b;
    if (a === b || a === 'PAUSED' || b === 'PAUSED' || b === 'CALIBRATE') return;
    setWipe((w) => w + 1);
    const t = window.setTimeout(() => setWipe(0), 700);
    return () => clearTimeout(t);
  }, [gameState]);

  const quitToTitle = () => {
    finishingRef.current = true;
    cancelPendingSfx();
    playerRef.current?.stop();
    playerRef.current?.resume();
    clearCuts();
    if (input === 'mic') stopMic();
    setGameState('READY');
  };

  const finishGame = (reason: 'done' | 'cutoff' | 'ban') => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const run = runRef.current;
    run.subs = Math.floor(subsRef.current);
    saveBestStage(stageKRef.current); setBestStage(loadBestStage());
    run.cutoff = reason === 'cutoff';
    run.ban = reason === 'ban';
    run.burnsTotal = burnsRef.current.filter((b) => b.ended).length;
    run.cleared = reason === 'done' && run.subs >= run.quota;
    run.finished = true;
    // 画面チェンジ：見た種類と、ノーミスで乗り切った区間の数
    {
      const segs = scheduleRef.current;
      const tEnd = reason === 'done' ? Infinity : (playerRef.current?.time() ?? 0);
      const endT = chartRef.current?.endT ?? 0;
      const seen = new Set<TrackStyle>();
      let clean = 0;
      for (let i = 1; i < segs.length; i++) {
        if (segs[i].t > tEnd) break;
        seen.add(segs[i].style);
        const segEnd = segs[i + 1]?.t ?? endT;
        if (segEnd <= tEnd && !segDirtyRef.current.has(i)) clean++;
      }
      run.stylesSeen = seen.size;
      run.styleClean = clean;
      const all = new Set([...(lifeRef.current.stylesSeen ?? []), ...seen]); all.delete('lane');
      if (all.size !== (lifeRef.current.stylesSeen ?? []).length) bumpLife({ stylesSeen: [...all] });
    }
    // 助け舟：同じ条件で続けて届かなかった回数。クリアしたら応援モードは外す
    if (run.cleared) { setFailStreak(0); setAssist(false); } else if (run.hits > 0) setFailStreak((n) => n + 1);

    const go = () => {
      playerRef.current?.stop();
      if (input === 'mic') stopMic();
      clearCuts();
      // エンディング
      const e = pickEnding(run);
      preloadBackdrop(endingArt(e.scene));
      const seen = loadSeenEndings();
      const isNew = !seen[e.id];
      const nextSeen = { ...seen, [e.id]: seen[e.id] || Date.now() };
      saveSeenEndings(nextSeen);
      setSeenEndings(nextSeen);
      // 記録
      bumpLife({ plays: lifeRef.current.plays + 1, totalHits: lifeRef.current.totalHits + run.hits });
      const key = LS_KEYS.scores(run.mode, run.difficulty);
      let scores: ScoreEntry[] = [];
      try { scores = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* noop */ }
      isNewRecordRef.current = run.subs > prevBestRef.current && run.subs > 0;
      scores.push({ score: run.subs, hitCount: run.hits, date: Date.now(), endingId: e.id });
      scores.sort((a, b) => b.score - a.score);
      scores = scores.slice(0, 5);
      saveJSON(key, scores);
      setHighScores(scores);
      runUnlockedRef.current = checkAchievements({ ...run, subs: Math.max(run.subs, Math.floor(peakSubsRef.current)) }, true);
      setEnding(e);
      setEndingIsNew(isNew);
      setGameState('ENDING');
    };

    if (reason === 'ban') {
      setBanFlash(true);
      queueCut({ event: 'ban', title: 'BANをくらった', sub: '警告 3/3　チャンネル削除', durationMs: 2600 }, true);
      playJingle(playerRef.current?.ctx ?? null, 'ban', settingsRef.current.volume);
      playerRef.current?.setRate(0.6);
      setTimeout(go, 2700);
    } else if (reason === 'cutoff') {
      flashMood('sad', 2000);
      showJudge('視聴者 0人', 'text-violet-200');
      playJingle(playerRef.current?.ctx ?? null, 'fail', settingsRef.current.volume);
      setTimeout(go, 1300);
    } else {
      // 走りきった：結果をひとことで見せてから、エンディングへ
      const k = run.cleared ? 'clear' : run.subs >= run.quota * 0.8 ? 'near' : 'end';
      setFinishFx(k); setBurnNotice(null);
      if (k === 'clear') { if (voiceOn()) se('v_congrats', { gain: 0.8, delay: 0.12 }); se('fanfare', { gain: 0.7 }); doShake('shake', 260); } else se('ui_close', { gain: 0.8 });
      setTimeout(go, k === 'clear' ? 1350 : 1050);
    }
  };

  /* ---------------- メインループ ---------------- */
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    let raf = 0;
    let lastUi = 0;
    // 重さの見張り：3 秒間の平均が 1 コマ 28ms（約 35fps）より遅ければ、かるいモードにする
    let fpsT0 = performance.now(), fpsN = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      fpsN++;
      const nowF = performance.now();
      if (nowF - fpsT0 > 3000) {
        if ((nowF - fpsT0) / fpsN > 28 && !perf.lite) setLiteAuto(true);
        fpsT0 = nowF; fpsN = 0;
      }
      const p = playerRef.current, e = engineRef.current;
      if (!p || !e || finishingRef.current) return;
      const t = p.time();
      p.scheduleClicks();
      // タップ音「曲に合わせる」：音符の時刻に前もって予約して鳴らす（押してから鳴らすと、スマホの音の遅れのぶん遅れて聞こえるため）
      if ((TAP_ONLY || settingsRef.current.input === 'tap') && tapSoundOf(settingsRef.current) === 'beat') {
        const done = tickedRef.current;
        for (const n of e.notes) {
          if (n.t > t + 0.3 * p.getRate()) break;
          if (n.t < t - 0.02 || done.has(n.t) || n.res) continue;
          done.add(n.t);
          if (segsStyleAt(n.t) === 'heaven') continue;      // してみた動画はお手本の音があるので鳴らさない
          // 拍の上は「パンッ」、ウラは少し高く軽く。毎回ほんの少しだけ高さを変えて、機械っぽくならないように
          const when = p.ctxTimeOf(n.t), up = barPos(n.i) % 2 !== 0;
          if (when != null) playSfxAt(n.power === 'big' ? 'g_hit_big' : 'g_hit', when, { ctx: p.ctx, volume: settingsRef.current.volume, rate: (up ? 1.14 : 1) * (0.985 + Math.random() * 0.03), gain: (n.vel ? Math.min(1.3, n.vel) : 1) * (up ? 0.72 : 0.88), onBeat: true });
        }
      }
      // 炎上の合図の音も、拍ぴったりに予約する（お手本はいつも、押す合図は「曲に合わせる」のとき）。押してはいけない合図は鳴らさない
      if (TAP_ONLY || settingsRef.current.input === 'tap') {
        const done = tickedRef.current, ts = tapSoundOf(settingsRef.current);
        for (const b of e.burns) {
          const pl = b.plan; if (!pl || t < b.t0 - 0.5 || t > b.t1) continue;
          let kd = 0, kp = 0;
          for (const c of pl.cues) {
            const k = c.kind === 'demo' ? kd++ : c.kind === 'press' ? kp++ : 0, key = 1e4 + c.t;
            if (c.kind === 'avoid' || (c.kind === 'press' && ts !== 'beat') || c.t > t + 0.3 * p.getRate() || c.t < t - 0.02 || done.has(key)) continue;
            done.add(key);
            const when = p.ctxTimeOf(c.t);
            if (when != null) playSfxAt(c.kind === 'demo' ? 'g_tap1' : BURN_SFX[pl.pattern], when, { ctx: p.ctx, volume: settingsRef.current.volume, rate: pl.pattern === 'repeat' ? [1, 1.122, 1.335][k % 3] : 1, gain: 1, onBeat: true });
          }
        }
      }
      const off = effOffset(TAP_ONLY ? 'tap' : settingsRef.current.input);
      const tc = t - off * p.getRate();
      const ch = chartRef.current;
      const run = runRef.current;

      // 伸ばし：最後まで声・指・キーが続いたか
      const h = activeHoldRef.current;
      if (h) {
        const st = settingsRef.current;
        const holding = st.input === 'mic' && !TAP_ONLY
          ? micRef.current.level > micRef.current.threshold * 0.75
          : keysDownRef.current.size > 0 || pointersDownRef.current.size > 0;
        const nowP = performance.now();
        if (tc >= (h.t2 ?? h.t)) {
          h.hold = 'ok'; activeHoldRef.current = null;
          run.holdsOk++;
          addSubs(gainFor(h.t2 ?? h.t, 'perfect', heatRef.current, viewersRef.current, curMul(), ch.comboFull) * Math.max(1, ((h.t2 ?? h.t) - h.t) / 0.35) * 0.5);
          showJudge('なーー！ 伸ばし成功', 'text-emerald-300');
          se('hold_ok', { gain: 0.8 }, true);
          hitRef.current = nowP; flagsRef.current.lastHit = nowP;
          spawnBackgroundNa();
        } else if (!holding) {
          if (holdGapRef.current == null) holdGapRef.current = nowP;
          else if (nowP - holdGapRef.current > 170) { h.hold = 'broken'; activeHoldRef.current = null; showJudge('とぎれた…', 'text-violet-200'); }
        } else holdGapRef.current = null;
      }
      for (const ev of e.tick(tc)) {
        if (ev.type === 'miss') {
          breakCombo();
          run.misses++;
          segDirtyRef.current.add(segIndexAt(scheduleRef.current, ev.note.t));
          setViewersV(viewersRef.current + ruleRef.current.miss);
          showJudge('MISS', 'text-violet-200');
          // してみた動画：失敗の音（ゲームごと）＋がっかりの音
          const hv = heavenSecAt(scheduleRef.current, ev.note.t);
          if (hv) { const fx = HEAVEN_FAIL_SFX[hv.game]; se(fx.id, { rate: fx.rate, gain: 0.7 }, true); se('g_fail', { gain: 0.7, delay: 0.05 }, true); }
          checkViewers(t);
          if (finishingRef.current) return;
        } else if (ev.type === 'burnMiss') {
          setViewersV(viewersRef.current + ruleRef.current.miss * 0.7);
          showJudge('おそい…', 'text-violet-200');
        } else if (ev.type === 'burnEnd') {
          const plan = ev.burn.plan;
          const res = plan ? judgeBurn(plan, ev.burn.fueled) : ev.burn.fueled ? 'fail' : 'ok';
          if (plan) plan.result = res;
          if (res === 'ok') {
            run.burnsKept++;
            setViewersV(viewersRef.current + VIEWERS.calmed);
            showJudge('鎮火', 'text-emerald-300');
            setBurnFx({ id: performance.now(), kind: 'ok' });
            se('fix', { gain: 0.9 }); se('item', { delay: 0.15, gain: 0.6 });
            checkViewers(t);
          } else if (!ev.burn.fueled) {
            // 合図をのがした・消しきれなかった：終わったところで火に油
            ev.burn.fueled = true;
            onFuel(ev.burn.id, true, t);
            if (finishingRef.current) return;
          }
        }
      }

      // 炎上の予告カットイン：やること（パターン）を見せる。炎上が始まるころには引っこめて、画面の合図を見せる
      for (const b of e.burns) {
        if (!announcedRef.current.has(b.id) && t >= b.t0 - 4 * BEAT) {
          announcedRef.current.add(b.id);
          // 予告は画面のまん中のカード（burnNotice）が出すので、カットインは出さない。音だけ
          se('fire', { gain: 0.7 }, true);
        }
      }
      // がまん：押しっぱなしでないと火に油
      for (const b of e.burns) {
        if (b.plan?.pattern !== 'hold' || b.fueled || t < b.plan.holdFrom || t > b.t1 - 0.04) continue;
        const holding = keysDownRef.current.size > 0 || pointersDownRef.current.size > 0;
        const nowP = performance.now();
        if (holding) holdGapBurnRef.current = null;
        else if (holdGapBurnRef.current == null) holdGapBurnRef.current = nowP;
        else if (nowP - holdGapBurnRef.current > 220) { const r = e.fuelNow(b); if (r.type === 'fuel') onFuel(b.id, r.first, t); if (finishingRef.current) return; }
      }

      // してみた動画の音は、曲の拍ぴったりに前もって予約する（画面が重くて処理が遅れても、曲の時計どおりに鳴る。
      // まねの音も「押してから」だと、スマホやイヤホンの遅れのぶん遅れて聞こえるので、拍で鳴らす）。声で遊ぶときはマイクが拾うので鳴らさない
      if (TAP_ONLY || settingsRef.current.input === 'tap') {
        const cue = (key: number, tt: number, id: SfxId, rate: number, gain: number) => {
          if (tt < t - 0.05 || tt > t + 1.2 || heavenCueRef.current.has(key)) return;
          heavenCueRef.current.add(key);
          const when = p.ctxTimeOf(tt);
          if (when != null) playSfxAt(id, when, { ctx: p.ctx, volume: settingsRef.current.volume, rate, gain, onBeat: true });
        };
        for (const sg of scheduleRef.current) {
          if (!sg.sec || t < sg.t - 1.3 || t > sg.sec.t1) continue;
          const sx = HEAVEN_SFX[sg.sec.game], ts = tapSoundOf(settingsRef.current);
          // 「せー・の」の合図（はじめのお手本の 2 拍前と 1 拍前）
          for (const q of [2, 1]) cue(sg.sec.h0 - q * BEAT, sg.sec.h0 - q * BEAT, 'g_stick', q === 2 ? 1 : 1.12, 0.8);
          const g = sg.sec.game, len = (pair: number) => sg.sec!.pairs[pair].pat.length;
          for (const d of sg.demos ?? []) cue(d.t, d.t, sx.call, heavenRate(g, d.k, len(d.pair)), 1);
          if (g === 'juggle') for (const pr of sg.sec.pairs) { const tt = timeOf(pr.c0 + 6); cue(tt, tt, 'g_kick', 1, 0.7); }      // けって渡す（まねの 1 拍前の合図にもなる）
          if (ts === 'beat') sg.sec.pairs.forEach((pr, i) => pr.pat.forEach((x, k) => { const tt = timeOf(pr.r0 + x); cue(tt, tt, sx.reply, heavenRate(g, k, len(i)), 1); }));
          // 1 小節ぶん全部まねできたら、小節の終わりの拍で「キラン」
          sg.sec.pairs.forEach((pr) => {
            const last = pr.pat[pr.pat.length - 1], tt = timeOf(pr.r0 + (last > 4 ? 7 : 6)), key = -tt;
            if (t < tt || t > tt + 0.3 || heavenCueRef.current.has(key)) return;
            heavenCueRef.current.add(key);
            if (e.notes.filter((n) => n.hv && n.i >= pr.r0 && n.i < pr.r0 + 8).every((n) => n.res && n.res !== 'miss')) se('g_good', { gain: 0.6 }, true);
          });
        }
      }

      // バズの終わり
      if (flagsRef.current.buzz && t >= buzzUntilRef.current) { flagsRef.current.buzz = false; setBuzz(false); }

      // アイテム効果の終わり
      const now = performance.now();
      if (effectsRef.current.some((x) => x.until <= now)) {
        effectsRef.current.filter((x) => x.until <= now).forEach((x) => endEffect(x.id));
        effectsRef.current = effectsRef.current.filter((x) => x.until > now);
        setActiveFx(effectsRef.current.map((x) => x.id));
      }

      // special「な」
      // してみた動画のあいだは出さない（A ボタンの上を飛ぶと、押したつもりの「な」が取られてしまうため）
      if (t >= nextSpecialRef.current && [0, 2.5, 5].some((q) => segsStyleAt(t + q) === 'heaven')) nextSpecialRef.current = t + 0.5;
      else if (t >= nextSpecialRef.current && t < ch.endT - 4) {
        nextSpecialRef.current = t + 11 + Math.random() * 7;
        const id = now;
        const dur = 5200;
        // 譜面と重ならないように、譜面の下（せまければ上）を飛ばす
        const A = playAreasRef.current(), band = A.bottom.h >= 100 ? A.bottom : A.top;
        const topPx = band.y + 28 + Math.random() * Math.max(0, band.h - 96 - 42);      // 上下に少しゆれて飛ぶぶん（±26px）あける
        setSpecials((s) => [...s, { id, top: (topPx / Math.max(1, vp.h)) * 100, dur }]);
        se('special', { gain: 0.55, rate: 1.1 }, true);
        setTimeout(() => setSpecials((s) => s.filter((x) => x.id !== id)), dur + 100);
      }

      // 画面の更新（重くならないよう 1 秒に 12 回）
      if (now - lastUi > 80) {
        lastUi = now;
        const left = ch.firstT - visNow();   // 数え始めも、耳に聞こえている曲に合わせる
        const bl = left / BEAT;
        // 画面の数字も、曲の「カッ」から次の「カッ」まで出す
        const tA = visNow(), ck = COUNT_IN.findIndex(([, i], j) => tA >= timeOf(i) - 0.03 && tA < (j + 1 < COUNT_IN.length ? timeOf(COUNT_IN[j + 1][1]) - 0.03 : ch.firstT - 0.03));
        const cd = tA < timeOf(COUNT_IN[0][1]) - 0.03 ? (bl > 0 ? '準備して' : null) : ck >= 0 ? COUNT_IN[ck][2] : left > -0.45 ? 'な！' : null;
        setCountdown((c) => (c === cd ? c : cd));
        const pct = Math.max(0, Math.min(1, (ch.endT - t) / (ch.endT - ch.firstT)));
        setTimePct(pct);
        const inBurn = e.burns.some((b) => t >= b.t0 - 0.85 && t <= b.t1);
        const m: CommentMood = inBurn ? 'burn' : flagsRef.current.nu ? 'nu' : flagsRef.current.buzz ? 'hype' : 'normal';
        setCommentMood((x) => (x === m ? x : m));
        // 炎上の予告：始まる 6 秒前から、どの炎上か・やることを画面の上に出しておく（あと何秒かも）
        {
          // 6 秒前〜4 拍前：画面の上に小さく。4 拍前〜始まり：画面のまん中に大きく（やること → 3・2・1）。そのあと 1 拍おいて合図が始まる
          const nb = e.burns.find((b) => b.t0 - t > 0 && b.t0 - t <= 6.5);
          const center = !!nb && nb.t0 - t <= 4 * BEAT;
          const nn = nb ? { id: nb.id, pattern: (nb.plan?.pattern ?? 'silent') as BurnPattern, sec: center ? Math.ceil((nb.t0 - t) / BEAT) : Math.ceil(nb.t0 - t), center } : null;
          setBurnNotice((x) => (x?.id === nn?.id && x?.sec === nn?.sec && x?.center === nn?.center ? x : nn));
        }
        // 画面チェンジ：今の見た目と、切り替えのお知らせ
        const segs = scheduleRef.current;
        const k = segIndexAt(segs, t);
        setTrackStyle((x) => (x === segs[k].style ? x : segs[k].style));
        p.duck(segs[k].style === 'heaven' && !(settingsRef.current.input === 'mic' && !TAP_ONLY) ? 0.74 : 1);      // してみた動画のあいだは、お手本の音が聞きとりやすいように曲を少し下げる
        if (k > 0 && lastSegRef.current !== k) {
          spawnSwitchBurst();
          se('mode_switch', { gain: 0.9 });            // 切り替えは休みの所なので、声で遊んでいても鳴らす
          if (k === segs.length - 1 && voiceOn()) se('v_final', { gain: 0.8, delay: 0.15 }, true);
        }
        lastSegRef.current = k;
        const nx = segs[k + 1];
        // 炎上対応のあいだは出さない（終わってから出す）。切り替わったあとも、最初の「な」が来るころまで出しておく
        const busy = e.burns.some((b) => t > b.t0 - 0.1 && t < b.t1 - 0.05);
        const bn = busy ? null : nx && nx.t - t < 2.2 ? { id: k + 1, style: nx.style } : k > 0 && segs[k].style !== 'heaven' && t - segs[k].t < 1.3 ? { id: k, style: segs[k].style } : null;
        if (bn && bn.id === k + 1 && styleBannerIdRef.current !== bn.id && nx.t - t > 0.8) se('mode_alert', { gain: 0.8 }, true);
        styleBannerIdRef.current = bn?.id ?? styleBannerIdRef.current;
        setStyleBanner((x) => (x?.id === bn?.id ? x : bn));
      }

      if (run.mode !== 'FULL' && t > ch.endT - 0.55) p.fadeOut(0.9);      // 最後の「な！」のあと、曲をすっと消す
      if (t >= ch.endT) finishGame('done');
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  // 結果画面の演出タイマー
  useEffect(() => {
    if (gameState !== 'FINISHED') return;
    const t0 = Date.now();
    setRevealT(0);
    const iv = setInterval(() => setRevealT(Date.now() - t0), 40);
    const run = runRef.current;
    const cleared = run.cleared;
    // 結果のジングル → アナウンスの声（クリア：WINNER／ノーミス：FLAWLESS VICTORY／失敗：YOU LOSE・GAME OVER）
    const j1 = setTimeout(() => {
      if (!se(cleared ? 'res_clear' : 'res_fail')) { playJingle(null, cleared ? 'clear' : 'fail', settingsRef.current.volume); return; }
      if (!voiceOn()) return;
      const flawless = cleared && run.misses === 0 && run.extras === 0 && run.fuels === 0;
      se(cleared ? (flawless ? 'v_flawless' : 'v_winner') : run.ban || run.cutoff ? 'v_gameover' : 'v_lose', { delay: 0.95 });
    }, 350);
    const j2 = setTimeout(() => {
      if (!isNewRecordRef.current) return;
      if (!se('res_record')) { playJingle(null, 'record', settingsRef.current.volume); return; }
      if (voiceOn()) se('v_highscore', { delay: 0.7 });
    }, 2600);
    const stop = setTimeout(() => clearInterval(iv), 6000);
    return () => { clearInterval(iv); clearTimeout(j1); clearTimeout(j2); clearTimeout(stop); };
  }, [gameState]);

  /** タイトルのしあしあをつついたときの反応。さわりすぎると、きあきあが出てくる */
  const showReact = (text: string, r: Reaction) => {
    seatedReactRef.current?.(r);
    const POKE: Record<Reaction, [SfxId, number]> = {
      surprise: ['poke_surprise', 1], giggle: ['poke_giggle', 1], shy: ['poke_shy', 1], angry: ['poke_angry', 1], spin: ['poke_spin', 1],
      na: ['pop', 1.3], dizzy: ['poke_spin', 0.7], jump: ['poke_jump', 1], cry: ['poke_cry', 1], fear: ['poke_fear', 0.9],
    };
    const [sid, rate] = POKE[r] ?? ['poke_surprise', 1];
    se(sid, { rate: rate * (0.95 + Math.random() * 0.1) });
    const id = performance.now();
    setReactSay({ id, text });
    setTimeout(() => setReactSay((x) => (x && x.id === id ? null : x)), 1900);
  };
  /** タイトルのしあしあをつまみ上げた・はなした */
  const sayOnly = (text: string, ms = 1600) => {
    const id = performance.now();
    setReactSay({ id, text });
    setTimeout(() => setReactSay((x) => (x && x.id === id ? null : x)), ms);
  };
  const handleTitleGrab = () => {
    if (kiaOn || deathOn) return;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    sayOnly(pick(['わわっ！？', 'たかーい！', 'お、おろして〜', 'ぶらーん', 'つままれた…']), 2200);
    se('poke_surprise', { rate: 1.1 });
    se('swing', { gain: 0.6, rate: 1.2 });
  };
  const handleTitleDrop = () => {
    if (kiaOn || deathOn) return;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    sayOnly(pick(['ぽてっ', 'いたた…', 'ちゃくち！', 'もう一回！']));
    se('poke_jump', { rate: 0.8, gain: 0.8 });
    sfxBoing(settingsRef.current.volume * 0.5);
  };
  const handleTitlePoke = () => {
    handlePoke();
    if (kiaOn || deathOn) return;
    const now = performance.now(), pk = titlePokeRef.current;
    pk.n = Math.max(0, pk.n - Math.floor((now - pk.at) / 4000)) + 1;   // 4 秒さわらないと 1 つずつ落ち着く
    pk.at = now;
    sfxBoing(settingsRef.current.volume * 0.6);
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    if (pk.n <= 4) {
      const [r, t] = pick<[Reaction, string]>([['surprise', 'ひゃっ！'], ['giggle', 'くすぐったい〜'], ['shy', 'て、照れる…'], ['na', 'な！'], ['jump', 'ぴょん！'], ['spin', 'くるっ'], ['surprise', 'なになに？']]);
      showReact(t, r);
    } else if (pk.n <= 8) {
      const [r, t] = pick<[Reaction, string]>([['angry', 'ちょっと…'], ['dizzy', '目がまわる〜'], ['angry', 'もう！'], ['surprise', 'またぁ！？'], ['dizzy', 'くらくら…']]);
      showReact(t, r);
    } else if (pk.n <= 11) {
      // 画面の外から、きあきあの声がだんだん近づいてくる
      // 画面の外から足音がだんだん近づいてくる（文字は出さない）
      const lines: Record<number, [Reaction, string]> = {
        9: ['surprise', 'や、やめて…'],
        10: ['angry', 'ほんとに怒るよ…'],
        11: ['cry', 'もう…知らないからね…'],
      };
      const [r, t] = lines[pk.n];
      showReact(t, r);
      const n = pk.n;
      setTimeout(() => {
        se('knock', { gain: 0.2 + (n - 9) * 0.25, rate: 1.5, pan: 0.9 });
        se('knock', { gain: 0.2 + (n - 9) * 0.25, rate: 1.65, pan: 0.9, delay: 0.16 });
        if (n >= 11) { se('knock', { gain: 0.8, rate: 1.4, pan: 0.6, delay: 0.32 }); doShake('shake', 250); }
      }, 450);
    } else {
      showReact('ひっ…！', 'fear');
      pk.n = 0;
      kiaCountRef.current++;
      setTimeout(() => setKiaOn(true), 350);
    }
  };

  // しあしあをつつく
  const handlePoke = () => {
    bumpLife({ totalPokes: lifeRef.current.totalPokes + 1 });
    if (gameStateRef.current === 'PLAYING') runRef.current.pokes++;
    else checkAchievements(null, false);
  };

  const getBeat = useCallback(() => {
    const p = playerRef.current;
    if (!p || !p.started) return null;
    return (p.time() - 0.36) / BEAT;
  }, []);
  // 譜面は「耳に聞こえている所」に合わせて描く（スピーカー・イヤホンの遅れの分だけ遅らせる）
  // 画面の「な」（譜面・リング）の時計。耳に聞こえている曲の時刻より少しだけ先を描く：
  // 押してから判定に届くまでの遅れと、目で見てから指が動くまでの遅れのぶん、丸が線に重なるのを早めて、押す気持ちよさを曲に合わせる
  const VISUAL_LEAD = 0.035;
  const getTime = useCallback(() => visNow() + VISUAL_LEAD, []);

  /* ============================================================
   * 画面
   * ============================================================ */
  /** 譜面の高さの半分（画面ごと） */
  const trackHalf = (st: TrackStyle) => {
    const trackH = Math.round(Math.min(420, vp.h * 0.5));
    return st === 'lane' ? 50 : st === 'drum' ? 58 : st === 'rail' ? Math.min(trackH * 0.3, 110) + 30 : trackH / 2 + 4;
  };
  const stageVisible = gameState === 'RULES' || gameState === 'PLAYING' || gameState === 'PAUSED';
  const stageSize = isMobile ? 300 : 440;       // 描く大きさ。画面ではこれを縮めて置く（拡大するとぼやけるので）
  const atCut = !!cutIn && gameState === 'PLAYING';
  const stageMood: ShiashiaMood = atCut ? EVENT_MOOD[cutIn!.event] : tempMood ?? (gameState === 'RULES' ? 'idle' : 'dance');
  /**
   * しあしあの立つ場所：譜面の下のステージのまん中（主役）。縦に長い譜面のとき、PC では譜面の左に大きく立つ。
   * scale は描く大きさに対する割合、x は足もとのまん中
   */
  const stand = (() => {
    const st = gameState === 'RULES' ? 'lane' : trackStyle;
    const wide = st === 'lane' || st === 'drum' || st === 'rail';
    const foot = isMobile ? 16 : 14;
    const avail = vp.h * 0.46 - trackHalf(st) - foot;
    if (gameState === 'RULES' && !isMobile) return { x: vp.w * 0.17, y: foot, k: Math.min(1, (vp.h * 0.55) / stageSize) };
    if (!isMobile && !wide) return { x: Math.max(170, (vp.w / 2 - 215) / 2), y: foot, k: Math.min(1, (vp.h * 0.6) / stageSize) };
    return { x: vp.w / 2, y: foot, k: Math.max(0.3, Math.min(1, (avail * 1.1) / stageSize)) };
  })();

  /* せってい：横長の選択ボタン（Seg）と、オンオフのスイッチ（Sw）だけで組む */
  const segBtn = (on: boolean, cls = 'bg-white text-[#1a1140]') => `min-h-[44px] px-1 py-1.5 rounded-xl font-black text-[13px] leading-tight transition-colors active:scale-95 ${on ? cls : 'text-white/75'}`;
  const fill = (k: number) => ({ ['--f' as any]: `${Math.round(Math.max(0, Math.min(1, k)) * 100)}%` });      // つまみの左側をぬる
  const sw = (id: string, on: boolean, set: (v: boolean) => void, label: string, note?: string) => (
    <label key={id} htmlFor={id} className="flex items-center gap-3 min-h-[46px] py-1.5 cursor-pointer">
      <span className="flex-1 min-w-0"><span className="block text-sm font-black leading-snug">{label}</span>{note && <span className="block text-[11px] text-white/70 leading-snug">{note}</span>}</span>
      <input id={id} type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="sw shrink-0" />
    </label>
  );
  const renderSettings = () => {
    const tapSound = tapSoundOf(settings), tapMode = settings.tapMode ?? 'easy';
    return (
      <div className="px-4 pt-1 text-white flex flex-col gap-3">
        <SetSection title="音" right={<span className="tabular-nums">{Math.round(settings.volume * 100)}%</span>}>
          <input id="vol" aria-label="音量" type="range" min="0" max="1" step="0.05" value={settings.volume} onChange={(e) => setSettings({ volume: parseFloat(e.target.value) })} className="w-full" style={fill(settings.volume)} />
          <div className="text-[13px] font-black mt-2 mb-1">押したときの音</div>
          <div className="grid grid-cols-3 gap-1 bg-black/30 rounded-2xl p-1">
            {([['beat', '曲に合わせる'], ['press', '押した瞬間'], ['off', 'なし']] as [TapSound, string][]).map(([k, label]) => (
              <button key={k} onClick={() => setSettings({ tapSound: k, hitSound: k !== 'off' })} aria-pressed={tapSound === k} className={segBtn(tapSound === k)}>{label}</button>
            ))}
          </div>
          <div className="text-[11px] text-white/70 mt-1.5 leading-snug">
            {tapSound === 'beat' ? 'おすすめ。スマホやイヤホンでも音が遅れません（外したときも鳴ります）'
              : tapSound === 'press' ? 'スマホやワイヤレスイヤホンだと、少し遅れて聞こえます'
              : '押しても音は鳴りません'}
          </div>
          <div className="mt-1.5 divide-y divide-white/10">
            {sw('voice', settings.voice !== false, (v) => setSettings({ voice: v }), 'アナウンスの声', '3・2・1、COMBO、WINNER など')}
            {sw('clicks', !!settings.clicks, (v) => setSettings({ clicks: v }), '拍にクリック音を入れる')}
            {canVibrate && sw('vibe', settings.vibe !== false, (v) => setSettings({ vibe: v }), '押したときに振動する', '音より早く手ごたえが分かります')}
          </div>
        </SetSection>

        <SetSection title="タイミング" right={<span className="tabular-nums">{offsets[input] == null ? '未設定' : `${Math.round(offsets[input]! * 1000)}ms`}</span>}>
          <input id="off" aria-label="タイミング補正" type="range" min="-150" max="350" step="5" value={Math.round((offsets[input] ?? 0) * 1000)} onChange={(e) => { const v = parseInt(e.target.value) / 1000; patchOffsets(input === 'tap' ? { tap: v, vis: Math.max(0, v) } : { mic: v }); }} className="w-full" style={fill(((offsets[input] ?? 0) * 1000 + 150) / 500)} />
          <div className="flex justify-between text-[11px] text-white/70"><span>早く感じたら左へ</span><span>おそく感じたら右へ</span></div>
          <button onClick={async () => { setError(null); if (input === 'mic' && !(await ensureMic())) return; setGameState('CALIBRATE'); }} className="mt-2.5 w-full min-h-[46px] rounded-xl bg-[#ffd24a] text-[#1a1140] font-black text-sm active:scale-[0.98] transition-transform">曲に合わせて押して、自動で合わせる</button>
          <div className="mt-1">{sw('autooff', settings.autoOffset !== false, (v) => setSettings({ autoOffset: v }), '遊び終わるたびに、ズレを直す', 'ワイヤレスイヤホンは音が0.1〜0.3秒おくれます')}</div>
        </SetSection>

        <SetSection title="遊び方">
          <div className="grid grid-cols-2 gap-1 bg-black/30 rounded-2xl p-1">
            {(['easy', 'normal'] as const).map((m) => (
              <button key={m} onClick={() => setSettings({ tapMode: m })} aria-pressed={tapMode === m} className={segBtn(tapMode === m)}>
                {m === 'easy' ? '簡単モード' : '通常モード'}<span className="block text-[11px] font-bold opacity-80">{m === 'easy' ? 'どこをタップしてもOK' : '丸の場所をタップ'}</span>
              </button>
            ))}
          </div>
          {!TAP_ONLY && (
            <>
              <div className="grid grid-cols-2 gap-1 bg-black/30 rounded-2xl p-1 mt-2">
                {([['tap', 'キー・タップで「な」'], ['mic', '声で「な」']] as const).map(([m, label]) => (
                  <button key={m} onClick={() => chooseInput(m)} aria-pressed={settings.input === m} className={segBtn(settings.input === m)}>{label}</button>
                ))}
              </div>
              <div className="text-[11px] text-white/70 mt-1.5 leading-snug">{settings.input === 'mic' ? '「な」でなくても、声が出たら反応します' : 'キーはスペース・Enter・F・J。どれでも同じです'}</div>
            </>
          )}
          {!TAP_ONLY && settings.input === 'mic' && (
            <div className="bg-black/25 p-3 rounded-xl flex flex-col gap-2 mt-2">
              <div className="flex justify-between items-center">
                <span className="font-black text-sm">マイクテスト</span>
                <button onClick={async () => { if (micTesting) { stopMic(); } else if (await ensureMic()) setMicTesting(true); }}
                  className={`px-5 min-h-[40px] text-sm font-black rounded-full ${micTesting ? 'bg-emerald-400 text-[#0d2a1c]' : 'bg-white text-[#1a1140]'}`}>{micTesting ? 'とめる' : 'ためす'}</button>
              </div>
              <select aria-label="マイク" className="w-full text-sm p-2.5 rounded-xl text-white bg-[#2a1c63] border-2 border-white/20" value={settings.deviceId} onChange={(e) => { setSettings({ deviceId: e.target.value }); stopMic(); }}>
                <option value="">いつものマイク</option>
                {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || `マイク ${d.deviceId.slice(0, 5)}`}</option>)}
              </select>
              <LevelMeter mic={micRef.current} threshold={settings.threshold} />
              <label className="flex items-center gap-2" htmlFor="thr">
                <span className="text-[11px] font-bold whitespace-nowrap">反応する大きさ</span>
                <input id="thr" type="range" min="5" max="90" value={settings.threshold} onChange={(e) => setSettings({ threshold: parseInt(e.target.value) })} className="flex-1" style={fill((settings.threshold - 5) / 85)} />
              </label>
            </div>
          )}
          <div className="mt-1.5 divide-y divide-white/10">
            {sw('arcade', settings.arcade !== false, (v) => setSettings({ arcade: v }), '画面チェンジ', '途中で、いろんな音ゲー風の画面に変わります')}
            {sw('lite', lite, (v) => { setLiteAuto(false); setSettings({ lite: v }); }, 'かるいモード', '重いときに。画面の細かさと飾りを減らします')}
          </div>
        </SetSection>

        <SetSection title="タイトルの曲">
          <div className="grid grid-cols-3 gap-1 bg-black/30 rounded-2xl p-1">
            {MENU_BGMS.map((b) => (
              <button key={b.id} onClick={() => setSettings({ menuBgm: b.id })} aria-pressed={settings.menuBgm === b.id} className={segBtn(settings.menuBgm === b.id)}>{b.label}</button>
            ))}
          </div>
        </SetSection>

        <SetSection title="自分の曲で遊ぶ">
          <input type="file" aria-label="曲のファイル" accept="audio/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setBgmUrl(URL.createObjectURL(f)); setCustomUrl(''); } }}
            className="w-full text-xs text-white/75 file:mr-2 file:py-2.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-white file:text-[#1a1140] mb-2" />
          <input type="text" aria-label="曲のURL" placeholder="またはURLを入力" value={customUrl} onChange={(e) => { setCustomUrl(e.target.value); setBgmUrl(e.target.value || DEFAULT_BGM); }}
            className="w-full text-sm p-2.5 rounded-xl border-2 border-white/20 text-white placeholder:text-white/50 bg-[#2a1c63]" />
          <div className="text-[11px] text-white/70 mt-1.5 leading-snug">譜面は標準の曲に合わせてあるので、ほかの曲だと丸と曲が合いません</div>
        </SetSection>
      </div>
    );
  };

  const renderReady = () => {
    // 画面が割れている間は、しあしあのひとことも割れた画面の話になる
    const CRACK_LINES = ['画面、バキバキ…', '修理代… 配信で稼がなきゃ', 'きあきあ、やりすぎ…', 'ひび割れ配信って、バズるかな？', 'ガラスの破片、ふまないでね', '右上で直せるって…'];
    const say = kiaOn ? 'ひぃぃ…' : reactSay?.text || (crackSeed && !crackFixing ? CRACK_LINES[storyIdx % CRACK_LINES.length] : STORY[storyIdx]?.say) || '';
    // 下のメニューとロゴをのぞいた残りに、しあしあを大きく置く
    const menuH = 320, logoH = vsChal ? 222 : 132;
    const sceneSize = isMobile ? Math.round(Math.max(vsChal ? 110 : 150, Math.min(400, vp.w * 1.0, vp.h - menuH - logoH + 34))) : Math.round(Math.min(560, vp.h * 0.62, vp.w * 0.42));
    const seg = (on: boolean, onCls = 'bg-white text-[#1a1140]') => `relative rounded-xl font-black transition-colors active:scale-95 ${on ? onCls : 'text-white/75'}`;
    const logoLine = (t: string, cls: string) => <span className={`${cls} font-black text-white leading-none`} style={{ WebkitTextStroke: '9px #2a1060', paintOrder: 'stroke fill' }}>{t}</span>;
    return (
      <div className="w-full h-full overflow-y-auto overflow-x-hidden relative" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="min-h-full w-full flex flex-col md:flex-row md:items-stretch">
          {/* ロゴと、部屋のしあしあ */}
          <div className="relative z-10 flex-1 min-w-0 flex flex-col items-center md:justify-between text-center pt-3 md:pt-8 md:pb-2">
            {vsChal && (
              <div className="w-full px-3 mb-2 max-w-md">
                <div className="relative bg-[#1a1140] text-white rounded-2xl px-3 py-2 border-2 border-[#ff4fa3] text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-[#ff9ad2] truncate">{vsChal.n || 'だれか'}からの挑戦状</div>
                      <div className="text-xl font-black text-[#ffe14d] leading-tight whitespace-nowrap">{fmtSubs(vsChal.s)}人</div>
                      <div className="text-[11px] font-bold text-white/80 whitespace-nowrap">ランク{vsChal.r}・{MODE_LABEL[vsChal.m]}・{DIFF_LABEL[vsChal.d]}</div>
                    </div>
                    <button onClick={() => { setMode(vsChal.m); setSettings({ difficulty: vsChal.d }); }}
                      className={`shrink-0 px-3 min-h-[44px] rounded-xl font-black text-xs ${mode === vsChal.m && difficulty === vsChal.d ? 'bg-emerald-400 text-[#1a1140]' : 'bg-[#ffd24a] text-[#1a1140] shadow-[0_3px_0_#b07a00] active:translate-y-0.5 active:shadow-none'}`}>
                      {mode === vsChal.m && difficulty === vsChal.d ? '同じ条件です' : '同じ条件にする'}
                    </button>
                    <button aria-label="挑戦状をとじる" onClick={() => { setVsChal(null); try { const u = new URL(window.location.href); u.searchParams.delete('vs'); window.history.replaceState(null, '', u.toString()); } catch { /* noop */ } }}
                      className="shrink-0 w-10 h-10 rounded-full bg-white/15 text-white font-black">×</button>
                  </div>
                </div>
              </div>
            )}
            <div className="title-logo flex flex-col items-center select-none">
              <div className="bg-[#ffd24a] text-[#1a1140] px-3.5 py-0.5 rounded-full font-black text-[11px] md:text-base -rotate-2 mb-1.5">底辺チューバーからの脱却</div>
              <div className="flex items-end justify-center -rotate-2">
                <button key={logo.id} onClick={() => { setLogo((l) => ({ i: l.i + 1, id: performance.now() })); sfxBoing(settingsRef.current.volume); }}
                  className={`text-[5.2rem] md:text-[8rem] font-black leading-[0.82] mr-1 ${logo.id ? 'logo-spin' : 'title-na'}`} style={{ color: '#ff3f9b', WebkitTextStroke: '10px #fff', paintOrder: 'stroke fill', filter: 'drop-shadow(0 5px 0 #2a1060)' }} aria-label="名">
                  {['名', 'な', 'ナ', '奈', '那', '菜', 'na'][logo.i % 7]}
                </button>
                <span className="flex flex-col items-start">
                  <span className="flex items-end gap-0.5">{logoLine('を', 'text-xl md:text-3xl')}{logoLine('たくさん', 'text-[1.9rem] md:text-5xl')}{logoLine('伝えれる', 'text-2xl md:text-4xl')}</span>
                  {logoLine('画期的ツール', 'text-[2.35rem] md:text-6xl mt-1')}
                </span>
              </div>
            </div>

            <div className="relative mt-auto -mb-5 md:mb-0" style={{ width: sceneSize, height: sceneSize }}>
              <div className="absolute inset-0">
                <ShiashiaSeated size={sceneSize} onPoke={handleTitlePoke} onBeat={setStoryIdx} reactRef={seatedReactRef}
                  getMusicTime={() => { const el = menuBgmRef.current; return el && !el.paused ? el.currentTime : null; }}
                  onGrab={handleTitleGrab} onDrop={handleTitleDrop} />
              </div>
              {say && (
                <div key={reactSay?.id ?? storyIdx} className="bubble-in absolute top-[6%] left-1/2 -translate-x-1/2 max-w-[94%] pointer-events-none">
                  <div className="relative bg-white rounded-2xl px-4 py-2 text-[#2a1060] font-black text-sm md:text-lg whitespace-nowrap shadow-[0_4px_0_rgba(20,10,50,0.5)]">
                    {say}
                    <span className="absolute left-1/2 -bottom-[9px] -translate-x-1/2 w-0 h-0 border-x-[9px] border-x-transparent border-t-[10px] border-t-white" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* あそぶ */}
          <div className="relative z-20 w-full max-w-md mx-auto md:mx-0 md:w-[400px] lg:w-[440px] shrink-0 flex flex-col md:justify-center gap-2 px-3 md:px-6 pt-1 pb-[max(10px,env(safe-area-inset-bottom))] text-white title-menu">
            <div className="grid grid-cols-3 gap-1 bg-[#1d1447] border border-white/15 rounded-2xl p-1">
              {(['10s', '30s', 'FULL'] as GameMode[]).map((m) => (
                <button key={m} data-mode={MODE_LABEL[m]} onClick={() => setMode(m)} className={`${seg(mode === m, 'bg-[#ffd24a] text-[#1a1140]')} py-1.5 flex flex-col items-center leading-tight`}>
                  <span className="text-lg md:text-xl">{MODE_LABEL[m]}</span>
                  <span className="text-[10px] md:text-[11px] opacity-90">ノルマ {fmtShort(QUOTA[m])}人</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1 bg-[#1d1447] border border-white/15 rounded-2xl p-1">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                <button key={d} onClick={() => setSettings({ difficulty: d })}
                  className={`${seg(difficulty === d, d === 'easy' ? 'bg-emerald-400 text-[#08281c]' : d === 'normal' ? 'bg-sky-400 text-[#062238]' : 'bg-rose-500 text-white')} py-1.5 text-sm md:text-base leading-tight`}>{DIFF_LABEL[d]}<span className="block text-[10px] font-bold opacity-80 mt-0.5">{DIFF_DESC[d]}</span></button>
              ))}
            </div>
            {!TAP_ONLY && (
              <div className="grid grid-cols-2 gap-1 bg-[#1d1447] border border-white/15 rounded-2xl p-1">
                {(['tap', 'mic'] as const).map((m) => (
                  <button key={m} onClick={() => chooseInput(m)} className={`${seg(input === m)} py-1.5 text-sm md:text-base`}>{m === 'tap' ? (isMobile ? 'タップで「な」' : 'キー・タップで「な」') : '声で「な」'}</button>
                ))}
              </div>
            )}
            {error && <div className="text-xs text-center font-bold text-white bg-red-600 rounded-xl px-3 py-2">{error}</div>}

            <button data-sfx="ui_start" onClick={handleStart} className="title-start group relative w-full h-[76px] md:h-[104px] active:translate-y-1.5 transition-transform">
              <span className="absolute inset-0 rounded-[1.6rem] bg-[#8d1450] translate-y-[7px]" />
              <span className="absolute inset-0 rounded-[1.6rem] bg-[#ff3f9b] border-[3px] border-white overflow-hidden flex flex-col items-center justify-center">
                <span className="title-shine" />
                <span className="relative text-[2rem] md:text-5xl font-black leading-none" style={{ WebkitTextStroke: '6px #8d1450', paintOrder: 'stroke fill' }}>配信スタート</span>
                <span className="relative mt-1 text-[11px] md:text-sm font-bold">登録者 {fmtShort(QUOTA[mode])}人を めざす</span>
              </span>
            </button>

            <div className="grid grid-cols-3 gap-2 mt-1.5">
              <button onClick={() => setShowBook(true)} className="title-sub"><span>ずかん</span><small>{countSeen(seenEndings)}/{TOTAL_ENDINGS} エンド</small></button>
              <button data-nosfx onClick={() => { setShowFortune(true); bumpLife({ fortunes: (lifeRef.current.fortunes ?? 0) + 1 }); checkAchievements(null, false); }} className="title-sub"><span>な占い</span><small>1日1回</small></button>
              <button onClick={() => setShowSettings(true)} className="title-sub"><span>せってい</span><small>音・タイミング</small></button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /**
   * プレイ中の画面の「あいている所」。譜面（押す所）の上と下。カットイン・special「な」・アイテムの文字は、ここに出して譜面と重ねない
   */
  const hudRef = useRef<HTMLDivElement>(null);
  const hudBRef = useRef(0);
  // 上の数字の下の端（大きさが変わったときだけ測る。描くたびに測ると重くなる）
  useEffect(() => {
    const el = hudRef.current;
    if (!el) return;
    const read = () => { hudBRef.current = el.getBoundingClientRect().bottom; };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, [gameState, isMobile]);
  const playAreas = () => {
    const half = trackHalf(trackStyle);
    const tTop = vp.h * 0.54 - half, tBot = vp.h * 0.54 + half;
    // お知らせは上の数字（登録者・視聴者など）の下から。数字の上にかぶらないように、実際の高さを測る
    const hb = hudBRef.current;
    const safeT = Math.min(tTop - 60, hb && hb > 0 ? hb + 8 : isMobile ? 112 : 128);
    return { tTop, tBot, top: { y: safeT, h: Math.max(0, tTop - safeT - 6) }, bottom: { y: tBot + 6, h: Math.max(0, vp.h - tBot - 14) } };
  };
  playAreasRef.current = playAreas;
  const renderPlaying = () => {
    const ratio = subs / quota;
    const trackH = Math.round(Math.min(420, vp.h * 0.5));
    const nuNow = activeFx.includes('nu');
    const actionWord = input === 'mic' ? (nuNow ? '「ぬ」' : '「な」') : isMobile ? 'タップ' : '押す';
    const hasFx = (id: ItemId) => activeFx.includes(id);
    const A = playAreas();
    const mul = comboMul(heat, chartRef.current.comboFull) * viewerMul(viewers) * (buzz ? 2 : 1), rule = ruleRef.current;
    const low = viewers <= 20;
    const viewersBox = (
      <div className={`hud-box px-2 py-1.5 ${isMobile ? 'w-[94px]' : 'w-44'} ${low ? '!border-red-400 animate-pulse' : buzz ? '!border-amber-300' : ''}`}>
        <div className="flex justify-between items-baseline text-[10px] md:text-xs font-black">
          <span className={low ? 'text-red-300' : 'text-white/75'}>{low ? '離脱寸前' : '視聴者'}</span>
          <span className="tabular-nums">{viewers}</span>
        </div>
        <div className="h-2 md:h-2.5 bg-white/15 rounded-full overflow-hidden mt-0.5">
          <div className={`h-full rounded-full transition-[width] duration-150 ${low ? 'bg-red-500' : viewers >= 85 ? 'bg-amber-300' : 'bg-cyan-300'}`} style={{ width: `${viewers}%` }} />
        </div>
        {rule.ban ? (
          <div className="flex items-center gap-1 mt-1">
            <span className="text-[9px] md:text-[10px] font-black text-white/75 mr-auto">警告</span>
            {Array.from({ length: BAN_STRIKES }).map((_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i < strikes ? 'bg-red-500 shadow-[0_0_6px_#ef4444]' : 'bg-white/20'}`} />)}
          </div>
        ) : <div className="text-[9px] md:text-[10px] font-black text-emerald-200 mt-1 leading-none text-right">{assist ? '応援モード' : '終わらない'}</div>}
      </div>
    );
    const quotaBar = (
      <div className="relative h-[18px] md:h-5 hud-box !rounded-full overflow-hidden w-full">
        <div className={`absolute inset-0 origin-left transition-transform duration-200 ${ratio >= 1 ? 'bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-500' : 'bg-pink-500'}`} style={{ transform: `scaleX(${Math.min(1, ratio)})` }} />
        <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[10px] md:text-xs font-black leading-none">
          <span>{ratio >= 1 ? 'ノルマ達成' : 'ノルマ'} {fmtShort(quota)}人</span>
          <span className="tabular-nums">{ratio >= 1 ? `${ratio.toFixed(1)}倍` : `${Math.floor(ratio * 100)}%`}</span>
        </div>
      </div>
    );
    return (
      <>
        {/* 上：時間の細いバー */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-white/15 z-40"><div ref={timeBarRef} className="h-full w-full bg-white/90 origin-left transition-transform duration-100" /></div>
        {buzz && <div className="buzz-frame" />}

        <button data-noinput onPointerDown={(e) => e.stopPropagation()} onClick={pauseGame} style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
          className="absolute left-3 z-50 hud-box !rounded-full text-white w-11 h-11 md:w-12 md:h-12 flex items-center justify-center active:scale-90 transition-transform" aria-label="一時停止">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" /></svg>
        </button>

        {/* 上：登録者・視聴者・警告・ノルマ */}
        {isMobile ? (
          <div ref={hudRef} className="hud absolute inset-x-0 z-30 pointer-events-none px-3" style={{ top: 'calc(10px + env(safe-area-inset-top, 0px))' }}>
            <div className="flex items-start justify-between pl-[52px]">
              <div className="flex-1 min-w-0 text-center">
                <div className="text-[10px] font-black text-white tracking-wider leading-none mb-0.5" style={{ WebkitTextStroke: '4px #2a1060', paintOrder: 'stroke fill' }}>チャンネル登録者数</div>
                <SubsCounter value={subs} big />
              </div>
              {viewersBox}
            </div>
            <div className="mt-1.5">{quotaBar}</div>
          </div>
        ) : (
          <>
            <div ref={hudRef} className="hud absolute top-3 inset-x-0 z-30 flex flex-col items-center pointer-events-none px-52">
              <div className="text-xs font-black text-white tracking-wider" style={{ WebkitTextStroke: '4px #2a1060', paintOrder: 'stroke fill' }}>チャンネル登録者数</div>
              <SubsCounter value={subs} big />
              <div className="mt-1.5 w-[min(520px,100%)]">{quotaBar}</div>
            </div>
            <div className="hud absolute top-3 right-3 z-40 pointer-events-none">{viewersBox}</div>
          </>
        )}

        {/* アイテム効果 */}
        {itemCard && performance.now() < itemCard.until + 400 && (
          <div key={itemCard.id} className="item-in absolute left-1/2 -translate-x-1/2 z-[45] pointer-events-none" style={{ top: A.top.y }}>   {/* お知らせはぜんぶ画面の上（下はゲームの画面にかぶるので）。上の数字の下から */}
            <div className={`bg-gradient-to-r ${ITEM_COLOR[itemCard.def.kind]} text-white rounded-2xl px-4 py-1.5 border-[3px] border-white shadow-xl text-center min-w-[230px]`}>
              <div className="font-black text-lg md:text-2xl leading-tight">{itemCard.def.name}</div>
              <div className="text-[11px] font-bold opacity-95 leading-tight">{itemCard.def.desc}</div>
              <div className="h-1 bg-white/30 rounded-full mt-1 overflow-hidden"><div className="h-full bg-white item-bar" style={{ animationDuration: `${itemCard.total}ms` }} /></div>
            </div>
          </div>
        )}

        {/* 判定・コンボ（譜面のすぐ上） */}
        <div className="absolute inset-x-0 z-30 pointer-events-none flex flex-col items-center justify-end" style={{ top: trackStyle === 'heaven' ? consoleLayout(vp.w, vp.h, { y0: A.tTop, y1: A.tBot }).bezel.y - 80 : A.tTop - 78, height: 74 }}>
          <div className="h-8 flex items-end">
            {judge && !(trackStyle === 'heaven' && /^(PERFECT|GREAT|GOOD|MISS)$/.test(judge.text)) && (   /* してみた動画の判定は、ゲーム機の画面の中に出る */
              <div key={judge.id} className={`judge-pop judge-t flex items-baseline gap-1.5 text-[1.7rem] md:text-4xl leading-none whitespace-nowrap ${judge.cls}`}>
                {judge.text}{judge.hint && <span className="text-xs md:text-sm text-white/90" style={{ WebkitTextStroke: '4px #1a0f3c' }}>{judge.hint}</span>}
              </div>
            )}
          </div>
          <div className="h-10 flex items-end justify-center">
            {comboFx && comboFx.n === combo && performance.now() - comboFx.id < 1100 ? (
              <div key={comboFx.id} className="combo-burst flex items-baseline gap-2 whitespace-nowrap">
                <span className="combo-num text-5xl md:text-6xl tabular-nums" style={{ color: '#ffe14d' }}>{comboFx.n}</span>
                <span className="combo-num text-2xl md:text-3xl" style={{ color: '#ff7ac2' }}>COMBO!</span>
              </div>
            ) : combo >= 3 && !(trackStyle === 'heaven' && (burnNotice || styleBanner || cutIn)) && (   /* ゲーム機の上はせまいので、お知らせと重ねない */
              <div className="flex items-baseline gap-1.5">
                <span key={combo} className="combo-num combo-pop text-4xl md:text-5xl tabular-nums">{combo}</span>
                <span className="combo-num text-xs md:text-sm" style={{ WebkitTextStrokeWidth: 5 }}>COMBO</span>
                <span className="combo-num text-base md:text-lg tabular-nums" style={{ color: '#ff9ad2', WebkitTextStrokeWidth: 5 }}>×{mul.toFixed(1)}</span>
              </div>
            )}
          </div>
        </div>

        {/* 譜面 */}
        <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: `calc(54% - ${trackH / 2}px)` }}>
          <Track getTime={getTime} notesRef={notesRef} burnsRef={burnsRef} flagsRef={flagsRef} scheduleRef={scheduleRef} height={trackH} action={actionWord} hitPosRef={hitPosRef} />
        </div>
        <BurnFx data={burnFx} textTop={A.top.y + A.top.h * 0.5} />
        {/* してみた動画（リズム天国風）：画面いっぱいに切り替わる舞台（背景・3D のきあきあとしあしあ・手前の飾り）。譜面より奥 */}
        {scheduleRef.current.some((sg) => sg.style === 'heaven') && (
          <div className="absolute inset-0 z-[19] pointer-events-none">
            {/* 横長の画面では、ゲーム機のまわりに今の場所がうっすら見える（止まった絵 1 枚なので軽い） */}
            {trackStyle === 'heaven' && !isMobile && <div className="absolute inset-0 bg-cover bg-center opacity-40" style={{ backgroundImage: `url("${new URL(`stage/${STAGES[stageK].id}l.webp`, document.baseURI).href}")` }} />}
            <HeavenStage getTime={getTime} notesRef={notesRef} burnsRef={burnsRef} scheduleRef={scheduleRef} visible={trackStyle === 'heaven'} band={{ y0: A.tTop, y1: A.tBot }} />
          </div>
        )}
        {/* 画面チェンジのお知らせ（画面の上に出す。下はゲームの画面にかぶるので） */}
        {styleBanner && !burnNotice && !cutIn && (
          <div key={styleBanner.id} className="absolute left-0 right-0 z-[46] pointer-events-none flex justify-center px-3" style={{ top: A.top.y }}>
            <div className="mode-change relative flex items-center gap-3 bg-[#1a1140] text-white rounded-2xl pl-3 pr-4 py-1.5 border-2 border-[#ffd24a] shadow-xl max-w-[min(94vw,520px)]">
              <span className="shrink-0 text-[10px] font-black bg-[#ffd24a] text-[#1a1140] rounded-md px-1.5 py-1 leading-tight text-center">画面<br />チェンジ</span>
              <span className="flex flex-col leading-tight min-w-0">
                <span className="font-black text-lg md:text-xl">{styleBanner.style === 'heaven' ? HEAVEN_GAMES[scheduleRef.current[styleBanner.id]?.sec?.game ?? 'milk'].title : styleBanner.style === 'lane' ? 'ラスト！ いつもの画面' : STYLE_INFO[styleBanner.style].label}</span>
                <span className="text-[11px] md:text-xs font-bold text-white/85">{STYLE_INFO[styleBanner.style].hint} {input === 'mic' ? `${nuNow ? '「ぬ」' : '「な」'}と言う` : styleBanner.style === 'heaven' ? '' : settings.tapMode === 'normal' ? 'そこをタップ' : isMobile ? 'タップ' : '押す'}</span>
              </span>
            </div>
          </div>
        )}
        <div className="absolute left-0 right-0 z-30" style={{ top: A.tBot + 6, display: styleBanner ? 'none' : undefined }}>
          <div className="flex justify-center gap-2 mt-1 pointer-events-none">
            {activeFx.length > 0 && trackStyle !== 'heaven' && activeFx.map((id) => (
              <span key={id} className="hud-box text-[10px] font-black text-white !rounded-full px-2 py-0.5">
                {id === 'bpmUp' ? 'BPM アップ中' : id === 'bpmDown' ? 'BPM ダウン中' : id === 'mirror' ? 'ミラー中' : id === 'nu' ? '「ぬ」しか言えない' : id === 'thumbnail' ? 'サムネ詐欺中' : id === 'godMic' ? '神マイク中' : id === 'superchat' ? 'スパチャ ×3' : ''}
              </span>
            ))}
          </div>
        </div>

        {/* 炎上の予告（始まる 6 秒前から上に小さく、3 拍前からまん中に大きく） */}
        {burnNotice && burnNotice.center && (() => {
          const info = BURN_INFO[burnNotice.pattern];
          return (
            <div className="absolute inset-0 z-[64] pointer-events-none flex items-center justify-center px-4">
              <div key={burnNotice.id} className="stamp-in w-full max-w-sm bg-[#b3121f] text-white rounded-3xl px-5 py-4 border-4 border-[#ffd24a] shadow-2xl text-center">
                <div className="text-sm font-black tracking-[0.3em] text-[#ffe08a]">炎上！</div>
                <div className="text-4xl font-black leading-tight mt-0.5">{info.title}</div>
                <div className="text-base font-bold text-white mt-1.5 leading-snug" style={{ textWrap: 'balance' as any }}>{info.how}</div>
                <div className="mt-3 flex items-center justify-center gap-3">
                  {[3, 2, 1].map((n) => (
                    <span key={n} className={`w-11 h-11 rounded-full flex items-center justify-center text-2xl font-black tabular-nums ${burnNotice.sec === n ? 'bg-[#ffd24a] text-[#b3121f] animate-impact' : 'bg-black/25 text-white/60'}`}>{n}</span>
                  ))}
                </div>
                <div className="text-[11px] font-bold text-[#ffe9b0] mt-2">カウントのあと 1 拍おいてスタート</div>
              </div>
            </div>
          );
        })()}
        {burnNotice && !burnNotice.center && (() => {
          const info = BURN_INFO[burnNotice.pattern];
          return (
            <div className="absolute left-0 right-0 z-[47] pointer-events-none flex justify-center px-3" style={{ top: A.top.y }}>
              <div key={burnNotice.id} className="mode-change flex items-center gap-3 bg-[#b3121f] text-white rounded-2xl pl-2 pr-4 py-1.5 border-2 border-[#ffd24a] shadow-xl max-w-[min(94vw,520px)]" style={{ animationDuration: '5.2s' }}>
                <span className="shrink-0 flex flex-col items-center justify-center w-11 h-11 rounded-xl bg-white text-[#b3121f] leading-none">
                  <span className="text-[9px] font-black">あと</span>
                  <span key={burnNotice.sec} className="text-2xl font-black tabular-nums animate-impact">{burnNotice.sec}</span>
                </span>
                <span className="flex flex-col leading-tight min-w-0">
                  <span className="font-black text-lg"><span className="text-[11px] text-[#ffe08a] mr-1.5">まもなく炎上</span>{info.title}</span>
                  <span className="text-[11px] font-bold text-white/95">{info.how}</span>
                </span>
              </div>
            </div>
          );
        })()}

        {/* 走りきった瞬間 */}
        {finishFx && (
          <div className="absolute inset-0 z-[66] pointer-events-none flex items-center justify-center overflow-hidden bg-[#0c0722]/45">
            {finishFx === 'clear' && <span className="finish-rays absolute w-[170vmax] h-[170vmax]" aria-hidden="true" />}
            <div className="finish-in relative text-center font-black leading-none whitespace-nowrap" style={{ color: finishFx === 'clear' ? '#ffe14d' : '#fff', WebkitTextStroke: '14px #2a1060', paintOrder: 'stroke fill' }}>
              <div className="text-[1.25rem] md:text-3xl text-white mb-2" style={{ WebkitTextStrokeWidth: 8 }}>{finishFx === 'clear' ? '登録者 ' + fmtSubs(subs) + '人' : finishFx === 'near' ? 'あと少し！' : '配信おわり'}</div>
              <div className="text-[3.4rem] md:text-8xl">{finishFx === 'clear' ? 'ノルマ達成！' : 'おつかれ！'}</div>
            </div>
          </div>
        )}
        {/* カウントダウン（曲のイントロで数える） */}
        {countdown && (
          <div className="absolute inset-x-0 z-40 pointer-events-none flex flex-col items-center" style={{ top: Math.max(A.top.y, A.tTop - 170) }}>
            <div key={countdown} className="animate-impact font-black text-white text-[6.5rem] md:text-[9rem] leading-none whitespace-nowrap" style={{ WebkitTextStroke: '14px #ff3f9b', paintOrder: 'stroke fill', fontSize: countdown.length > 3 ? '2.6rem' : undefined }}>{countdown}</div>
          </div>
        )}

        {/* special「な」 */}
        {specials.map((s) => (
          <button key={s.id} data-noinput data-nosfx onPointerDown={(e) => takeItem(s.id, e)}
            className="special-fly absolute z-[55] w-20 h-20 md:w-24 md:h-24 rounded-full flex flex-col items-center justify-center text-white font-black border-4 border-white shadow-2xl"
            style={{ top: `${s.top}%`, left: '100%', ['--dur' as any]: `${s.dur}ms`, background: 'conic-gradient(from 0deg,#f472b6,#a78bfa,#38bdf8,#4ade80,#facc15,#f472b6)' }}
            aria-label="special な">
            <span className="text-3xl md:text-4xl leading-none" style={{ WebkitTextStroke: '3px #7c3aed', paintOrder: 'stroke fill' }}>{hasFx('nu') ? 'ぬ' : 'な'}</span>
            <span className="text-[8px] md:text-[10px] tracking-widest bg-violet-700/80 rounded-full px-1.5 mt-0.5">special</span>
          </button>
        ))}
      </>
    );
  };

  const renderContent = () => {
    switch (gameState) {
      case 'READY': return renderReady();
      case 'CALIBRATE':
        return (
          <Calibration input={input} mic={input === 'mic' ? micRef.current : null} volume={settings.volume}
            onDone={(off, vis) => {
              patchOffsets({ [input]: off, ...(vis != null ? { vis } : {}), skip: false });
              bumpLife({ calibrated: true });
              checkAchievements(null, false);
              micRef.current.onOnset = () => handleInputRef.current('mic');
              setGameState(playerRef.current ? 'RULES' : 'READY');
            }}
            onCancel={() => {
              patchOffsets({ skip: true });      // 次からは聞かない。補正は、ブラウザの申告と遊んだ結果から自動で決める
              micRef.current.onOnset = () => handleInputRef.current('mic');
              setGameState(playerRef.current ? 'RULES' : 'READY');
            }} />
        );
      case 'RULES':
        return (
          <RulesCard assist={assist} mode={mode} difficulty={difficulty} input={input} onInputChange={TAP_ONLY ? undefined : async (m) => { const ok = await chooseInput(m); if (ok && offsetsRef.current[m] == null) setGameState('CALIBRATE'); }} ready={songReady} offsetMs={offsets[input] == null ? null : Math.round(offsets[input]! * 1000)}
            skip={skipRules} onSkipChange={(v) => { setSkipRules(v); try { localStorage.setItem(LS_KEYS.skipRules, v ? '1' : '0'); } catch { /* noop */ } }}
            onStart={startPlay} onCalibrate={() => setGameState('CALIBRATE')} onBack={() => { if (input === 'mic') stopMic(); setGameState('READY'); }} />
        );
      case 'PLAYING': return renderPlaying();
      case 'PAUSED':
        return (
          <>
            <div className="absolute inset-0 pointer-events-none">{renderPlaying()}</div>
            <div className="absolute inset-0 z-[70] flex items-center justify-center bg-[#0c0722]/75">
              <div className="flex flex-col items-center gap-3 w-64 text-white animate-[pop_0.22s_cubic-bezier(0.175,0.885,0.32,1.275)]">
                <h2 className="text-4xl font-black mb-2">一時停止</h2>
                <button onClick={resumeGame} className="w-full py-4 text-2xl font-black bg-[#ff3f9b] rounded-2xl border-[3px] border-white active:scale-95 transition-transform">続ける</button>
                <button onClick={() => { finishingRef.current = true; clearCuts(); startPlay(); }} className="w-full py-3.5 text-lg font-black text-[#1a1140] bg-[#ffd24a] rounded-2xl active:scale-95 transition-transform">はじめから</button>
                <button onClick={quitToTitle} className="w-full py-3.5 text-lg font-black bg-[#3a2c78] rounded-2xl active:scale-95 transition-transform">タイトルへもどる</button>
              </div>
            </div>
          </>
        );
      case 'ENDING':
        return ending ? <EndingScene ending={ending} isNew={endingIsNew} notFull={!luckyRef.current && runRef.current.mode !== 'FULL'} volume={settings.volume} audioCtx={playerRef.current?.ctx ?? null} onDone={() => { if (luckyRef.current) { luckyRef.current = false; setEnding(null); setGameState('READY'); if (replayRef.current) { replayRef.current = false; setShowBook(true); } } else setGameState('FINISHED'); }} /> : null;
      case 'FINISHED':
        return (
          <ResultScreen run={runRef.current} revealT={revealT} ending={ending} endingIsNew={endingIsNew} isNewRecord={isNewRecordRef.current}
            newlyIds={runUnlockedRef.current} highScores={highScores}
            timing={(() => { const a = [...dtsRef.current].sort((x, y) => x - y); return a.length >= 8 ? { ms: Math.round(a[a.length >> 1] * 1000), n: a.length } : null; })()}
            onApplyTiming={(ms) => { const k = runRef.current.input; setOffset(k, Math.round((effOffset(k) + ms / 1000) * 1000) / 1000); dtsRef.current = []; }}
            onTitle={() => setGameState('READY')}
            onRetry={async () => { prepareSong(); if (input === 'mic' && !(await ensureMic())) return; setGameState('RULES'); }}
            onBook={() => setShowBook(true)}
            autoTiming={settings.autoOffset !== false} failStreak={failStreak} assist={assist}
            onHelp={async (k) => { if (k === 'assist') setAssist(true); else setSettings({ difficulty: 'easy' }); prepareSong(); if (input === 'mic' && !(await ensureMic())) return; setGameState('RULES'); }}
            endSeen={countSeen(seenEndings)} endTotal={TOTAL_ENDINGS} vs={vsChal} stage={stageK} />
        );
    }
  };

  const playing = gameState === 'PLAYING';
  const inPlay = playing || gameState === 'PAUSED';
  /** 背景：遊んでいるあいだは今の場所、結果はたどりついた場所、タイトルはいままででいちばん上の場所 */
  const showStage = gameState !== 'ENDING' && !(inPlay && trackStyle === 'heaven');
  const bgStage = inPlay || gameState === 'FINISHED' ? stageK : gameState === 'READY' ? bestStage : 0;

  return (
    <div
      className={`w-full h-full flex items-center justify-center relative overflow-hidden bg-[#120b2c] select-none ${shake}`}
      style={{ touchAction: playing ? 'none' : undefined }}
      onPointerDown={playing && input === 'tap' ? (e) => { if ((e.target as HTMLElement).closest('[data-noinput]')) return; e.preventDefault(); pointersDownRef.current.add(e.pointerId); handleInputRef.current('tap', { x: e.clientX, y: e.clientY }, e.timeStamp); } : undefined}
    >
      <audio ref={menuBgmRef} loop preload="auto" src={ASSET_BASE + (MENU_BGMS.find((x) => x.id === settings.menuBgm) || MENU_BGMS[0]).file} />

      {/* 配信する場所。してみた動画のあいだは、ゲーム機が画面をおおうので描かない（軽くするため） */}
      {showStage && (
        <StageBackdrop key={inPlay ? 'play' : gameState} stage={bgStage} getTime={playing ? getTime : undefined} hitRef={hitRef} combo={playing ? combo : 0} buzz={buzz && playing} lite={lite} scrim={gameState !== 'READY'}
          className={gameState === 'READY' ? 'stage-title' : gameState === 'FINISHED' ? 'stage-dim' : ''} />
      )}
      {gameState === 'FINISHED' && runRef.current.cleared && revealT < 5600 && (
        <div className="absolute inset-0 z-[21] pointer-events-none overflow-hidden" aria-hidden="true">
          {Array.from({ length: 26 }).map((_, i) => <span key={i} className="confetti absolute top-0 block" style={{ left: `${(i * 37) % 100}%`, width: 8 + (i % 3) * 3, height: 12 + (i % 4) * 3, background: ['#ff3f9b', '#ffd24a', '#3fd8ff', '#a24bff', '#ffffff'][i % 5], animationDelay: `${(i % 9) * 0.16}s`, ['--dur' as any]: `${2.6 + (i % 5) * 0.4}s` }} />)}
        </div>
      )}
      {inPlay && trackStyle !== 'heaven' && <Crowd rows={Math.min(lite ? 2 : 3, STAGES[stageK].crowd)} buzz={buzz} mobile={isMobile} />}
      {inPlay && (
        <CommentStream active={playing && trackStyle !== 'heaven'} level={lite ? chaos * 0.5 : chaos} mood={commentMood} sparse={isMobile || lite}
          avoid={(() => { const h = trackHalf(trackStyle); return [((vp.h * 0.54 - h) / vp.h) * 100, ((vp.h * 0.54 + h) / vp.h) * 100] as [number, number]; })()} />
      )}
      <NaEffects particles={particles} onClickSpecial={() => {}} front={(playing && trackStyle !== 'lane') || gameState === 'READY'} />

      {renderContent()}

      {/* しあしあ（説明〜プレイ中は 1 体だけ。ステージのまん中に立つ。できごとのときは、その場で演じる） */}
      {stageVisible && (
        <div data-noinput onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-0 left-0 pointer-events-auto"
          style={{
            zIndex: 15, width: stageSize, height: stageSize,
            transform: `translate(${stand.x - stageSize / 2}px, ${-stand.y}px) scale(${stand.k})`,
            transformOrigin: '50% 100%',
            transition: 'transform 520ms cubic-bezier(0.34, 1.3, 0.64, 1)',
            // してみた動画のあいだは、ゲーム機の画面の中にキャラがいるので隠す
            visibility: playing && trackStyle === 'heaven' ? 'hidden' : undefined,
          }}>
          <div className="stage-disc" />
          <Shiashia3D getBeat={getBeat} hitRef={hitRef} mood={stageMood} intensity={Math.min(1, combo / 40)} size={stageSize}
            onPoke={handlePoke} withPartner partner={atCut && cutIn?.event === 'collab'} paused={playing && trackStyle === 'heaven'} snap="play" />
        </div>
      )}

      {playing && <EventCutIn data={cutIn} mobile={isMobile} y={playAreas().top.y} />}
      {wipe > 0 && <div key={wipe} className="wipe" aria-hidden="true"><i /><i /><i /><b>な</b></div>}
      {banFlash && playing && <div className="absolute inset-0 z-[58] bg-red-700/40 pointer-events-none flash-white" />}

      {gameState !== 'PLAYING' && <AchievementToasts toasts={toasts} compact={gameState === 'RULES' && vp.w < 768} />}
      {luckyFx && (
        <div className="fixed inset-0 z-[90] pointer-events-auto flex items-center justify-center bg-fuchsia-500/30">
          <div className="absolute inset-0 bg-white flash-white" />
          {['この子だれ？', '切り抜き、伸びてる', 'トレンド 1 位', '通知が止まらない'].map((c, i) => (
            <div key={i} className="absolute lucky-in bg-white text-slate-700 font-black text-sm rounded-2xl px-3 py-2 border-2 border-fuchsia-300 shadow-lg whitespace-nowrap"
              style={{ top: `${18 + i * 15}%`, left: `${i % 2 ? 46 : 8}%`, animationDelay: `${0.2 + i * 0.22}s`, opacity: 0 }}>{c}</div>
          ))}
          <div className="relative lucky-in text-5xl sm:text-6xl font-black text-fuchsia-600" style={{ WebkitTextStroke: '8px #fff', paintOrder: 'stroke fill', animationDelay: '0.1s', opacity: 0 }}>バズった！？</div>
        </div>
      )}
      {gameState === 'READY' && <NaBubbles volume={settings.volume} total={titlePops} disabled={kiaOn || deathOn || luckyFx} onBurst={spawnBalloonNa} onRare={startLucky}
        onPop={(n) => { const v = (lifeRef.current.titlePops ?? 0) + n; bumpLife({ titlePops: v }); setTitlePops(v); if (v >= 50 && v - n < 50) checkAchievements(null, false); }} />}
      {kiaOn && <KiaKiaPunch volume={settings.volume} onShout={() => doShake('shake-hard', 600)}
        onImpact={() => { const lv = Math.max(1, Math.min(3, kiaCountRef.current)); setCrackLevel(lv); setCrackSeed((Date.now() % 99991) + 1); doShake('shake-hard', 700 + 300 * (lv - 1)); if (lv >= 2) { se('glass_crash', { gain: 0.5 + 0.2 * lv, rate: 0.85, delay: 0.08 }); se('boom_low', { gain: 0.6 * lv }); } bumpLife({ screenBroken: true }); checkAchievements(null, false); }}
        onDone={() => {
          setKiaOn(false);
          const n = kiaCountRef.current;
          if (n >= 3) { setTimeout(() => setDeathOn(true), 250); return; }
          setTimeout(() => showReact(n === 2 ? 'つ、次はほんとに こわれちゃう…' : 'が、画面が…！', n === 2 ? 'fear' : 'surprise'), 200);
        }} />}
      {deathOn && <ScreenDeath volume={settings.volume}
        achievement={unlockedRef.current.kia_gameover ? null : achievementById('kia_gameover') ?? null}
        onRestore={() => { setCrackSeed(null); setCrackFixing(false); kiaCountRef.current = 0; titlePokeRef.current.n = 0; bumpLife({ screenDead: true }); checkAchievements(null, true); }}
        onDone={() => { setDeathOn(false); setTimeout(() => showReact('ピカピカの 新しい画面！', 'jump'), 150); }} />}
      {crackSeed && gameState === 'READY' && (
        <GlassCrack key={crackSeed} seed={crackSeed} level={crackLevel} impact={{ x: vp.w * [0.5, 0.42, 0.56][crackLevel - 1], y: vp.h * [0.46, 0.42, 0.5][crackLevel - 1] }} volume={settings.volume} lite={lite} fixing={crackFixing}
          onFixed={() => { setCrackSeed(null); setCrackFixing(false); showReact('直った！', 'jump'); }} />
      )}
      {crackSeed && gameState === 'READY' && !kiaOn && !deathOn && !crackFixing && (
        <button data-nosfx onClick={() => { setCrackFixing(true); se('rewind', { rate: 0.8 }); se('glass_small', { rate: 2.2, delay: 0.25, gain: 0.5 }); se('fix', { delay: 0.6 }); }}
          style={{ top: 'max(10px, env(safe-area-inset-top))' }}
          className="fixed z-[86] right-3 bg-slate-900/85 text-white font-black text-sm px-5 py-2.5 rounded-full border-2 border-white shadow-xl active:scale-95 transition-transform">
          画面を直す
        </button>
      )}
      {showSettings && gameState === 'READY' && (
        <div className="fixed inset-0 z-[80] bg-[#0c0722]/70 flex items-end md:items-center justify-center" onClick={() => setShowSettings(false)}>
          <div className="sheet-in w-full max-w-lg max-h-[88%] flex flex-col bg-[#170f3a] text-white rounded-t-[1.75rem] md:rounded-[1.75rem] md:border-[3px] md:border-white overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="shrink-0 flex items-center justify-between pl-5 pr-4 pt-4 pb-3">
              <span className="font-black text-2xl">せってい</span>
              <button data-sfx="ui_close" onClick={() => setShowSettings(false)} className="bg-white text-[#1a1140] font-black text-sm rounded-full px-5 py-2.5 active:scale-95 transition-transform">とじる</button>
            </div>
            <div className="overflow-y-auto overscroll-contain pb-[max(20px,env(safe-area-inset-bottom))]">{renderSettings()}</div>
          </div>
        </div>
      )}
      {showFortune && <FortuneCard volume={settings.volume} onClose={() => setShowFortune(false)} />}
      {showBook && <CollectionBook unlocked={unlocked} seenEndings={seenEndings} itemsSeen={lifeRef.current.itemsSeen} onClose={() => setShowBook(false)}
        onReplay={(e) => { setShowBook(false); luckyRef.current = true; replayRef.current = true; preloadBackdrop(endingArt(e.scene)); setEnding(e); setEndingIsNew(false); setGameState('ENDING'); }} />}
    </div>
  );
};

export default Game;
