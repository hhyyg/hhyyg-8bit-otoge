import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gbAudio } from '../audio/gbAudio';
import {
  ENDLESS_MUSIC_LOOP,
  ENDLESS_START_BPM,
  generateEndlessMeasure,
  getEndlessBpm,
  getEndlessSoundLevel,
  SOUND_LAYER_NAMES,
} from '../data/endless';
import type {
  ChartNote,
  JudgmentPopup,
  JudgmentType,
  MeasureData,
  PlayResult,
  RankGrade,
} from '../types/game';
import { EndlessRhythmSheet } from './EndlessRhythmSheet';
import { PixelHeart, PixelMetronome } from './PixelNotes';

interface EndlessGameScreenProps {
  bestScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onFinish: (result: PlayResult) => void;
  onExit: () => void;
  onRetry: () => void;
}

interface EndlessMeasureRuntime {
  measureIndex: number;
  data: MeasureData;
  bpm: number;
  stepSec: number;
  startTimeSec: number;
  endTimeSec: number;
}

const COUNT_IN_BEATS = 4;
const PERFECT_WINDOW_SEC = 0.072;
const GOOD_WINDOW_SEC = 0.138;
const EARLY_MISS_WINDOW_SEC = 0.19;
const LATE_MISS_SEC = 0.148;
const MAX_HP = 6; // 3 full hearts

function computeEndlessRank(measuresReached: number, accuracy: number): RankGrade {
  if (measuresReached >= 32 && accuracy >= 88) return 'S';
  if (measuresReached >= 20 && accuracy >= 78) return 'A';
  if (measuresReached >= 12) return 'B';
  if (measuresReached >= 6) return 'C';
  return 'D';
}

export const EndlessGameScreen: React.FC<EndlessGameScreenProps> = ({
  bestScore,
  muted,
  onToggleMute,
  onFinish,
  onExit,
  onRetry,
}) => {
  // O(1) bounded sliding-window storage for infinite measures & notes
  const measureMapRef = useRef<Map<number, EndlessMeasureRuntime>>(new Map());
  const nextMeasureToGenRef = useRef<number>(0);
  const nextMeasureStartSecRef = useRef<number>(0);
  const nextNoteIdRef = useRef<number>(1);
  const notesRef = useRef<ChartNote[]>([]);

  // Drift-free audio scheduling state
  const songStartAudioTimeRef = useRef<number>(0);
  const nextScheduleStepRef = useRef<number>(-COUNT_IN_BEATS * 4);
  const pausedRef = useRef<boolean>(false);
  const pausedElapsedRef = useRef<number>(0);
  const endedRef = useRef<boolean>(false);
  const popupIdRef = useRef<number>(1);
  const lastAnnouncedPairRef = useRef<number>(0);
  const lastAnnouncedSoundLvRef = useRef<number>(1);

  // Scoring refs
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const hpRef = useRef(MAX_HP);
  const perfectRef = useRef(0);
  const goodRef = useRef(0);
  const missRef = useRef(0);
  const totalNotesEncounteredRef = useRef(0);
  const currentMeasureRef = useRef(0);

  // React UI state
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hp, setHp] = useState(MAX_HP);
  const [currentMeasure, setCurrentMeasure] = useState(0);
  const [currentStepFloat, setCurrentStepFloat] = useState(-COUNT_IN_BEATS * 4);
  const [noteVersion, setNoteVersion] = useState(0);
  const [recentSparkStep, setRecentSparkStep] = useState<number | null>(null);
  const [popups, setPopups] = useState<JudgmentPopup[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isTapPressed, setIsTapPressed] = useState(false);
  const [tapRipple, setTapRipple] = useState(false);
  const [metronomeClickOn, setMetronomeClickOn] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const metronomeClickRef = useRef(false);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    metronomeClickRef.current = metronomeClickOn;
  }, [metronomeClickOn]);

  const showBanner = useCallback((text: string) => {
    setEventBanner(text);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setEventBanner(null);
    }, 1500);
  }, []);

  /**
   * Ensure measures exist up to `targetMeasure` and evict old measures/notes
   * so memory usage stays strictly O(1) no matter how long the session runs.
   */
  const ensureMeasuresBuffered = useCallback((upToMeasure: number, activeMeasure: number) => {
    while (nextMeasureToGenRef.current <= upToMeasure) {
      const mIdx = nextMeasureToGenRef.current;
      const bpm = getEndlessBpm(mIdx);
      const stepSec = 60 / bpm / 4;
      const startTimeSec = nextMeasureStartSecRef.current;
      const endTimeSec = startTimeSec + 8 * stepSec;
      const data = generateEndlessMeasure(mIdx);

      measureMapRef.current.set(mIdx, {
        measureIndex: mIdx,
        data,
        bpm,
        stepSec,
        startTimeSec,
        endTimeSec,
      });

      // Populate ChartNotes for this measure (supports both 16th-note and triplet beats)
      ([0, 1] as const).forEach((beatInMeasure) => {
        const mask = data.beats[beatInMeasure];
        if (mask === 'T111' || mask === 'T101') {
          const tripletSubs: (0 | 1 | 2)[] = mask === 'T111' ? [0, 1, 2] : [0, 2];
          tripletSubs.forEach((k) => {
            const stepInMeasureFloat = beatInMeasure * 4 + k * (4 / 3);
            const stepIndex = mIdx * 8 + beatInMeasure * 4 + k;
            notesRef.current.push({
              id: nextNoteIdRef.current++,
              stepIndex,
              stepInMeasureFloat,
              measureIndex: mIdx,
              beatInMeasure,
              subInBeat: k,
              targetTimeSec: startTimeSec + stepInMeasureFloat * stepSec,
              status: 'upcoming',
            });
            totalNotesEncounteredRef.current++;
          });
        } else {
          ([0, 1, 2, 3] as const).forEach((subInBeat) => {
            if (mask[subInBeat] === '1') {
              const slotInMeasure = beatInMeasure * 4 + subInBeat;
              const stepIndex = mIdx * 8 + slotInMeasure;
              notesRef.current.push({
                id: nextNoteIdRef.current++,
                stepIndex,
                stepInMeasureFloat: slotInMeasure,
                measureIndex: mIdx,
                beatInMeasure,
                subInBeat,
                targetTimeSec: startTimeSec + slotInMeasure * stepSec,
                status: 'upcoming',
              });
              totalNotesEncounteredRef.current++;
            }
          });
        }
      });

      nextMeasureStartSecRef.current = endTimeSec;
      nextMeasureToGenRef.current++;
    }

    // Evict measures & notes strictly older than activeMeasure - 1 (O(1) constant memory)
    const minKeepMeasure = activeMeasure - 1;
    let pruned = false;
    for (const key of measureMapRef.current.keys()) {
      if (key < minKeepMeasure) {
        measureMapRef.current.delete(key);
        pruned = true;
      }
    }
    if (pruned) {
      notesRef.current = notesRef.current.filter((n) => n.measureIndex >= minKeepMeasure);
    }
  }, []);

  // Pre-seed initial 4 measures synchronously before first render
  if (measureMapRef.current.size === 0) {
    ensureMeasuresBuffered(3, 0);
  }

  const noteByStep = useMemo(() => {
    const map = new Map<number, ChartNote>();
    for (const n of notesRef.current) {
      map.set(n.stepIndex, n);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteVersion]);

  const spawnPopup = useCallback(
    (text: JudgmentType, stepIndex: number, stepInMeasureFloat?: number) => {
      const measureIndex = Math.floor(stepIndex / 8);
      const slotInPair = measureIndex % 2; // 0 = left measure, 1 = right measure
      const stepInMeasure =
        stepInMeasureFloat !== undefined ? stepInMeasureFloat : ((stepIndex % 8) + 8) % 8;
      const xPercent = ((slotInPair * 8 + stepInMeasure + 0.5) / 16) * 100;
      const id = popupIdRef.current++;
      const now = performance.now();

      setPopups((prev) => [
        ...prev.filter((p) => now - p.createdAt < 450),
        { id, text, row: 0, blockIndex: measureIndex, xPercent, createdAt: now },
      ]);
    },
    []
  );

  const concludeEndless = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    gbAudio.playGameOverJingle();

    const pCount = perfectRef.current;
    const gCount = goodRef.current;
    const mCount = missRef.current;
    const resolvedTotal = pCount + gCount + mCount;
    const accuracy =
      resolvedTotal > 0 ? Math.round(((pCount + gCount * 0.65) / resolvedTotal) * 100) : 0;
    // Number of fully cleared measures before game over
    const measuresCleared = currentMeasureRef.current;
    const maxBpmReached = getEndlessBpm(currentMeasureRef.current);
    const maxSoundLevel = getEndlessSoundLevel(currentMeasureRef.current);
    const finalScore = scoreRef.current;
    const rank = computeEndlessRank(measuresCleared, accuracy);

    window.setTimeout(() => {
      onFinish({
        mode: 'ENDLESS',
        stageId: 'endless',
        stageCode: 'ENDLESS',
        stageTitle: 'INFINITE 16TH',
        bpm: maxBpmReached,
        cleared: true,
        score: finalScore,
        maxCombo: maxComboRef.current,
        perfectCount: pCount,
        goodCount: gCount,
        missCount: mCount,
        totalNotes: resolvedTotal,
        accuracy,
        rank,
        isNewRecord: finalScore > bestScore,
        measuresReached: measuresCleared,
        maxBpmReached,
        maxSoundLevel,
      });
    }, 600);
  }, [bestScore, onFinish]);

  // Helper to get exact song-relative timestamp & stepSec for any global step (including count-in)
  const getStepTiming = useCallback(
    (step: number): { timeSec: number; stepSec: number; measureIndex: number } => {
      const startStepSec = 60 / ENDLESS_START_BPM / 4;
      if (step < 0) {
        return { timeSec: step * startStepSec, stepSec: startStepSec, measureIndex: -1 };
      }
      const mIdx = Math.floor(step / 8);
      ensureMeasuresBuffered(mIdx + 3, currentMeasureRef.current);
      const m = measureMapRef.current.get(mIdx)!;
      const slot = step % 8;
      return {
        timeSec: m.startTimeSec + slot * m.stepSec,
        stepSec: m.stepSec,
        measureIndex: mIdx,
      };
    },
    [ensureMeasuresBuffered]
  );

  // Main Web Audio scheduler + 60fps playhead loop
  useEffect(() => {
    const ctx = gbAudio.ensureContext();

    // Reset fresh endless session
    measureMapRef.current.clear();
    nextMeasureToGenRef.current = 0;
    nextMeasureStartSecRef.current = 0;
    notesRef.current = [];
    nextNoteIdRef.current = 1;
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    hpRef.current = MAX_HP;
    perfectRef.current = 0;
    goodRef.current = 0;
    missRef.current = 0;
    totalNotesEncounteredRef.current = 0;
    currentMeasureRef.current = 0;
    lastAnnouncedPairRef.current = 0;
    lastAnnouncedSoundLvRef.current = 1;
    endedRef.current = false;
    pausedRef.current = false;

    ensureMeasuresBuffered(3, 0);
    setNoteVersion((v) => v + 1);

    const initialBeatSec = 60 / ENDLESS_START_BPM;
    songStartAudioTimeRef.current = ctx.currentTime + 0.14 + COUNT_IN_BEATS * initialBeatSec;
    nextScheduleStepRef.current = -COUNT_IN_BEATS * 4;

    // Lookahead audio scheduler (variable BPM, 6 progressive music layers, O(1) memory)
    const schedulerId = window.setInterval(() => {
      if (pausedRef.current || endedRef.current) return;
      const now = ctx.currentTime;
      const lookaheadEnd = now + 0.13;

      while (true) {
        const step = nextScheduleStepRef.current;
        const { timeSec, stepSec, measureIndex } = getStepTiming(step);
        const when = songStartAudioTimeRef.current + timeSec;
        if (when > lookaheadEnd) break;

        if (when >= now - 0.04) {
          if (step < 0) {
            if (((step % 4) + 4) % 4 === 0) {
              const beatNum = Math.floor(step / 4);
              gbAudio.playMetronomeClick(when, beatNum === -4 || beatNum === -2);
            }
          } else {
            const soundLv = getEndlessSoundLevel(measureIndex);
            gbAudio.scheduleEndlessStep(ENDLESS_MUSIC_LOOP, step, soundLv, when, stepSec);
            if (step % 32 === 0 && measureIndex > 0 && soundLv > getEndlessSoundLevel(measureIndex - 1)) {
              gbAudio.playLevelUpChime(when);
            }
            if (metronomeClickRef.current && step % 4 === 0) {
              gbAudio.playMetronomeClick(when, step % 8 === 0);
            }
          }
        }
        nextScheduleStepRef.current++;
      }
    }, 25);

    // 60fps visual playhead + sliding window maintenance + miss detection
    let rafId = 0;
    const tick = () => {
      if (!pausedRef.current && !endedRef.current) {
        const elapsed = ctx.currentTime - songStartAudioTimeRef.current;

        if (elapsed < 0) {
          const startStepSec = 60 / ENDLESS_START_BPM / 4;
          setCurrentStepFloat(elapsed / startStepSec);
        } else {
          // Advance activeMeasure cleanly through variable-BPM measure boundaries
          let activeM = currentMeasureRef.current;
          ensureMeasuresBuffered(activeM + 3, activeM);

          let mObj = measureMapRef.current.get(activeM);
          while (mObj && elapsed >= mObj.endTimeSec) {
            activeM++;
            ensureMeasuresBuffered(activeM + 3, activeM);
            mObj = measureMapRef.current.get(activeM);
          }

          if (activeM !== currentMeasureRef.current) {
            currentMeasureRef.current = activeM;
            setCurrentMeasure(activeM);
            setNoteVersion((v) => v + 1);

            const soundLv = getEndlessSoundLevel(activeM);
            const pairIdx = Math.floor(activeM / 2);
            if (soundLv > lastAnnouncedSoundLvRef.current) {
              lastAnnouncedSoundLvRef.current = soundLv;
              lastAnnouncedPairRef.current = pairIdx;
              showBanner(`SOUND LV.${soundLv}!`);
            } else if (pairIdx > lastAnnouncedPairRef.current) {
              lastAnnouncedPairRef.current = pairIdx;
              const newBpm = getEndlessBpm(activeM);
              if (newBpm > getEndlessBpm(activeM - 1)) {
                showBanner(`BPM UP! ${newBpm}`);
              }
            }
          }

          if (mObj) {
            const frac = (elapsed - mObj.startTimeSec) / (mObj.endTimeSec - mObj.startTimeSec);
            setCurrentStepFloat(activeM * 8 + frac * 8);
          }
        }

        // Detect missed notes
        let missedAny = false;
        for (const note of notesRef.current) {
          if (note.status === 'upcoming' && elapsed - note.targetTimeSec > LATE_MISS_SEC) {
            note.status = 'miss';
            missRef.current++;
            comboRef.current = 0;
            hpRef.current = Math.max(0, hpRef.current - 1);
            missedAny = true;
            spawnPopup('MISS', note.stepIndex, note.stepInMeasureFloat);
          }
        }

        if (missedAny) {
          setCombo(0);
          setHp(hpRef.current);
          setNoteVersion((v) => v + 1);
          if (hpRef.current <= 0) {
            concludeEndless();
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(schedulerId);
      window.cancelAnimationFrame(rafId);
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, [concludeEndless, ensureMeasuresBuffered, getStepTiming, showBanner, spawnPopup]);

  // 1-Tap rhythm input handler
  const handleTap = useCallback(() => {
    if (pausedRef.current || endedRef.current) return;

    const ctx = gbAudio.ensureContext();
    setIsTapPressed(true);
    setTapRipple(true);
    window.setTimeout(() => setTapRipple(false), 140);

    const elapsed = ctx.currentTime - songStartAudioTimeRef.current;
    if (elapsed < -EARLY_MISS_WINDOW_SEC) {
      gbAudio.playTapFeedback('NEUTRAL');
      return;
    }

    let bestNote: ChartNote | null = null;
    let bestAbsDiff = Infinity;
    for (const note of notesRef.current) {
      if (note.status !== 'upcoming') continue;
      const diff = Math.abs(elapsed - note.targetTimeSec);
      if (diff < bestAbsDiff) {
        bestAbsDiff = diff;
        bestNote = note;
      }
    }

    if (!bestNote || bestAbsDiff > EARLY_MISS_WINDOW_SEC) {
      gbAudio.playTapFeedback('NEUTRAL');
      return;
    }

    if (bestAbsDiff <= PERFECT_WINDOW_SEC) {
      bestNote.status = 'perfect';
      perfectRef.current++;
      comboRef.current++;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      scoreRef.current += 300 + comboRef.current * 15;
      if (comboRef.current % 12 === 0 && hpRef.current < MAX_HP) {
        hpRef.current = Math.min(MAX_HP, hpRef.current + 1);
        setHp(hpRef.current);
      }
      gbAudio.playTapFeedback('PERFECT!');
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setRecentSparkStep(bestNote.stepIndex);
      setNoteVersion((v) => v + 1);
      spawnPopup('PERFECT!', bestNote.stepIndex, bestNote.stepInMeasureFloat);
      window.setTimeout(() => {
        setRecentSparkStep((curr) => (curr === bestNote?.stepIndex ? null : curr));
      }, 220);
    } else if (bestAbsDiff <= GOOD_WINDOW_SEC) {
      bestNote.status = 'good';
      goodRef.current++;
      comboRef.current++;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      scoreRef.current += 150 + comboRef.current * 5;
      if (comboRef.current % 12 === 0 && hpRef.current < MAX_HP) {
        hpRef.current = Math.min(MAX_HP, hpRef.current + 1);
        setHp(hpRef.current);
      }
      gbAudio.playTapFeedback('GOOD!');
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setRecentSparkStep(bestNote.stepIndex);
      setNoteVersion((v) => v + 1);
      spawnPopup('GOOD!', bestNote.stepIndex, bestNote.stepInMeasureFloat);
      window.setTimeout(() => {
        setRecentSparkStep((curr) => (curr === bestNote?.stepIndex ? null : curr));
      }, 220);
    } else {
      bestNote.status = 'miss';
      missRef.current++;
      comboRef.current = 0;
      hpRef.current = Math.max(0, hpRef.current - 1);
      gbAudio.playTapFeedback('MISS');
      setCombo(0);
      setHp(hpRef.current);
      setNoteVersion((v) => v + 1);
      spawnPopup('MISS', bestNote.stepIndex, bestNote.stepInMeasureFloat);
      if (hpRef.current <= 0) {
        concludeEndless();
      }
    }
  }, [concludeEndless, spawnPopup]);

  const handleTapRelease = useCallback(() => {
    setIsTapPressed(false);
  }, []);

  const togglePause = useCallback(() => {
    if (endedRef.current) return;
    const ctx = gbAudio.ensureContext();
    if (!pausedRef.current) {
      pausedRef.current = true;
      pausedElapsedRef.current = ctx.currentTime - songStartAudioTimeRef.current;
      setIsPaused(true);
      gbAudio.playUiBlip(false);
    } else {
      songStartAudioTimeRef.current = ctx.currentTime - pausedElapsedRef.current + 0.08;
      // Re-sync nextScheduleStep to the first step at or after pausedElapsedRef
      if (pausedElapsedRef.current < 0) {
        const startStepSec = 60 / ENDLESS_START_BPM / 4;
        nextScheduleStepRef.current = Math.max(
          -COUNT_IN_BEATS * 4,
          Math.ceil(pausedElapsedRef.current / startStepSec)
        );
      } else {
        const m = measureMapRef.current.get(currentMeasureRef.current);
        if (m) {
          const slotInM = Math.ceil((pausedElapsedRef.current - m.startTimeSec) / m.stepSec);
          nextScheduleStepRef.current = m.measureIndex * 8 + Math.max(0, slotInM);
        }
      }
      pausedRef.current = false;
      setIsPaused(false);
      gbAudio.playUiBlip(true);
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ' || e.code === 'Enter') {
        if (!pausedRef.current) {
          e.preventDefault();
          handleTap();
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        togglePause();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ' || e.code === 'Enter') {
        handleTapRelease();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleTap, handleTapRelease, togglePause]);

  // Ping-pong slot assignment:
  // - When playing Left (even measure m): Left = m (active), Right = m + 1 (NEXT preview!)
  // - When playing Right (odd measure m): Right = m (active), Left = m + 1 (NEXT preview!)
  const isPlayingLeft = currentMeasure % 2 === 0;
  const leftMeasureIdx = isPlayingLeft ? currentMeasure : currentMeasure + 1;
  const rightMeasureIdx = isPlayingLeft ? currentMeasure + 1 : currentMeasure;

  ensureMeasuresBuffered(Math.max(leftMeasureIdx, rightMeasureIdx) + 1, currentMeasure);

  const fallbackMeasure: MeasureData = { beats: ['1000', '1000'] };
  const leftSlot = {
    measureIndex: leftMeasureIdx,
    data: measureMapRef.current.get(leftMeasureIdx)?.data ?? fallbackMeasure,
    isNextPreview: !isPlayingLeft,
  };
  const rightSlot = {
    measureIndex: rightMeasureIdx,
    data: measureMapRef.current.get(rightMeasureIdx)?.data ?? fallbackMeasure,
    isNextPreview: isPlayingLeft,
  };

  let countInLabel: string | null = null;
  if (currentStepFloat < 0) {
    const beatsLeft = Math.ceil(-currentStepFloat / 4);
    if (beatsLeft >= 4) countInLabel = 'READY';
    else if (beatsLeft >= 1) countInLabel = String(beatsLeft);
  }

  const quarterBeatIndex = Math.floor(currentStepFloat / 4);
  const beatSide: 'left' | 'right' | 'center' = isPaused
    ? 'center'
    : ((quarterBeatIndex % 2) + 2) % 2 === 0
      ? 'left'
      : 'right';

  const heartStates: ('full' | 'half' | 'empty')[] = [0, 1, 2].map((idx) => {
    const rem = hp - idx * 2;
    if (rem >= 2) return 'full';
    if (rem === 1) return 'half';
    return 'empty';
  });

  const liveBpm = getEndlessBpm(currentMeasure);
  const soundLevel = getEndlessSoundLevel(currentMeasure);
  const soundLayerName = SOUND_LAYER_NAMES[soundLevel] ?? 'FULL 8-BIT!';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* ==================== 1. TOP GAME BOY HUD BAR ==================== */}
      <header className="shrink-0 p-1.5 pb-1 bg-[#9bbc0f]">
        <div className="relative border-[3px] border-[#0f380f] bg-[#9bbc0f] p-0.5">
          <span className="absolute -top-0.5 -left-0.5 w-2 h-2 bg-[#0f380f]" />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-[#0f380f]" />
          <span className="absolute -bottom-0.5 -left-0.5 w-2 h-2 bg-[#0f380f]" />
          <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#0f380f]" />

          <div className="border-2 border-[#0f380f] px-2 py-1.5 grid grid-cols-[1.15fr_1fr_0.9fr] items-center gap-1">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-gb text-[10px] sm:text-[11px] leading-none tracking-tight truncate">
                ENDLESS
              </span>
              <span className="font-gb text-[10px] sm:text-[11px] leading-none tracking-tight">
                BPM {liveBpm}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1 min-w-0">
              <span className="font-gb text-[10px] sm:text-[11px] leading-none tracking-tight">
                SCORE
              </span>
              <span className="font-gb text-[10px] sm:text-[11px] leading-none tracking-tight">
                {String(score).padStart(6, '0')}
              </span>
            </div>

            <div className="flex flex-col items-end gap-1 min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-gb text-[9px] sm:text-[10px] leading-none">CMB</span>
                <span className="font-gb text-[10px] sm:text-[11px] leading-none">
                  {String(combo).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-1" aria-label={`ライフ ${hp} / ${MAX_HP}`}>
                {heartStates.map((st, idx) => (
                  <PixelHeart key={idx} state={st} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ==================== 2. MEASURE SUB-HEADER + METRONOME BOX ==================== */}
      <div className="shrink-0 flex items-stretch justify-between gap-1.5 px-1.5 pt-0.5">
        <div className="flex-1 flex items-center justify-between border-[3px] border-[#0f380f] bg-[#9bbc0f] px-2.5 py-1.5">
          <div className="font-gb text-[10px] sm:text-xs leading-none tracking-tight whitespace-nowrap">
            MEASURE {String(currentMeasure + 1).padStart(3, '0')}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'サウンドをオンにする' : 'サウンドをミュートする'}
              className="min-w-[32px] min-h-[28px] px-1.5 border-2 border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] flex items-center justify-center cursor-pointer"
            >
              {muted ? 'MUTE' : 'SFX'}
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label="一時停止"
              className="min-w-[32px] min-h-[28px] px-1.5 border-2 border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] flex items-center justify-center cursor-pointer"
            >
              II
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setMetronomeClickOn((prev) => !prev);
            gbAudio.playUiBlip(true);
          }}
          aria-label={metronomeClickOn ? 'メトロノーム音をオフにする' : 'メトロノーム音をオンにする'}
          className={`shrink-0 w-12 h-12 border-[3px] border-[#0f380f] flex flex-col items-center justify-center cursor-pointer transition-colors ${
            metronomeClickOn ? 'bg-[#8bac0f]' : 'bg-[#9bbc0f]'
          }`}
        >
          <PixelMetronome beatSide={beatSide} className="w-9 h-9" />
        </button>
      </div>

      {/* ==================== 3. CENTER 2-MEASURE ENDLESS SHEET ==================== */}
      <EndlessRhythmSheet
        leftSlot={leftSlot}
        rightSlot={rightSlot}
        activeMeasureIndex={currentMeasure}
        noteByStep={noteByStep}
        currentStepFloat={currentStepFloat}
        recentSparkStep={recentSparkStep}
        popups={popups}
        countInLabel={countInLabel}
        eventBanner={eventBanner}
        liveBpm={liveBpm}
        soundLevel={soundLevel}
        soundLayerName={soundLayerName}
      />

      {/* ==================== 4. SINGLE BOTTOM TAP PAD ==================== */}
      <div className="shrink-0 h-[36%] min-h-[168px] max-h-[260px] bg-[#0f380f] p-3 flex items-stretch justify-center border-t-4 border-[#0f380f]">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleTap();
          }}
          onPointerUp={handleTapRelease}
          onPointerCancel={handleTapRelease}
          onPointerLeave={handleTapRelease}
          style={{ touchAction: 'manipulation' }}
          aria-label="リズムに合わせてタップ"
          className={`relative w-full h-full border-[4px] border-[#8bac0f] bg-[#9bbc0f] flex items-center justify-center cursor-pointer outline-none focus-visible:ring-4 focus-visible:ring-[#8bac0f] transition-transform duration-75 ${
            isTapPressed
              ? 'translate-y-1 bg-[#8bac0f] shadow-[inset_0_4px_0_#306230]'
              : 'translate-y-0 shadow-[0_5px_0_#306230]'
          }`}
        >
          <div className="pointer-events-none absolute inset-1.5 border-[3px] border-[#0f380f] overflow-hidden">
            <div className="absolute top-0 left-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute top-0 right-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute bottom-0 left-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute bottom-0 right-0 w-10 h-10 gb-dither-light opacity-90" />
          </div>

          <div
            className={`pointer-events-none relative w-32 h-32 sm:w-36 sm:h-36 rounded-full border-[5px] flex items-center justify-center transition-transform duration-100 ${
              tapRipple
                ? 'border-[#0f380f] scale-105 bg-[#8bac0f]/45'
                : 'border-[#8bac0f] scale-100'
            }`}
          >
            <div
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full border-[3px] flex items-center justify-center ${
                tapRipple ? 'border-[#0f380f]' : 'border-[#8bac0f]'
              }`}
            >
              <span className="font-gb text-2xl sm:text-3xl tracking-wider text-[#0f380f]">
                TAP
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* ==================== PAUSE OVERLAY MODAL ==================== */}
      {isPaused && (
        <div className="absolute inset-0 z-40 bg-[#0f380f]/80 flex items-center justify-center p-5">
          <div className="w-full max-w-[280px] bg-[#9bbc0f] border-4 border-[#0f380f] p-1 shadow-[6px_6px_0_#0f380f]">
            <div className="border-2 border-[#0f380f] p-4 flex flex-col gap-3">
              <div className="text-center font-gb text-sm tracking-wider pb-2 border-b-2 border-[#0f380f]">
                PAUSED
              </div>
              <button
                type="button"
                onClick={togglePause}
                className="w-full min-h-[44px] border-[3px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] font-gb text-xs hover:bg-[#306230] cursor-pointer"
              >
                RESUME
              </button>
              <button
                type="button"
                onClick={() => {
                  gbAudio.playUiBlip(true);
                  onRetry();
                }}
                className="w-full min-h-[44px] border-[3px] border-[#0f380f] bg-[#9bbc0f] text-[#0f380f] font-gb text-xs hover:bg-[#8bac0f] cursor-pointer"
              >
                RETRY
              </button>
              <button
                type="button"
                onClick={() => {
                  gbAudio.playUiBlip(false);
                  onExit();
                }}
                className="w-full min-h-[44px] border-[3px] border-[#0f380f] bg-[#9bbc0f] text-[#0f380f] font-gb text-xs hover:bg-[#8bac0f] cursor-pointer"
              >
                TITLE MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
