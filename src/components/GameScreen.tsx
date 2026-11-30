import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gbAudio } from '../audio/gbAudio';
import type {
  ChartNote,
  JudgmentPopup,
  JudgmentType,
  MeasureData,
  PlayResult,
  RankGrade,
  StageDefinition,
} from '../types/game';
import { PixelHeart, PixelMenuIcon } from './PixelNotes';
import { RhythmSheet } from './RhythmSheet';

interface GameScreenProps {
  stage: StageDefinition;
  measures: MeasureData[];
  bestScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onFinish: (result: PlayResult) => void;
  onExit: () => void;
  onRetry: () => void;
}

const COUNT_IN_BEATS = 4;
const PERFECT_WINDOW_SEC = 0.072;
const GOOD_WINDOW_SEC = 0.138;
const EARLY_MISS_WINDOW_SEC = 0.19;
const LATE_MISS_SEC = 0.148;
const MAX_HP = 6; // 3 hearts x 2 half-hearts

function computeRank(accuracy: number, cleared: boolean): RankGrade {
  if (!cleared) return 'D';
  if (accuracy >= 95) return 'S';
  if (accuracy >= 85) return 'A';
  if (accuracy >= 70) return 'B';
  return 'C';
}

function buildChartNotes(measures: MeasureData[], bpm: number): ChartNote[] {
  const stepSec = 60 / bpm / 4;
  const list: ChartNote[] = [];
  let id = 0;
  measures.forEach((measure, measureIndex) => {
    ([0, 1] as const).forEach((beatInMeasure) => {
      const mask = measure.beats[beatInMeasure];
      ([0, 1, 2, 3] as const).forEach((subInBeat) => {
        if (mask[subInBeat] === '1') {
          const stepIndex = measureIndex * 8 + beatInMeasure * 4 + subInBeat;
          list.push({
            id: id++,
            stepIndex,
            measureIndex,
            beatInMeasure,
            subInBeat,
            targetTimeSec: stepIndex * stepSec,
            status: 'upcoming',
          });
        }
      });
    });
  });
  return list;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  stage,
  measures,
  bestScore,
  muted,
  onToggleMute,
  onFinish,
  onExit,
  onRetry,
}) => {
  const stepSec = 60 / stage.bpm / 4;
  const beatSec = 60 / stage.bpm;
  const totalMeasures = measures.length;
  const totalSteps = totalMeasures * 8;

  // Mutable gameplay state stored in refs for ultra-low-latency 60fps loop & audio sync
  const notesRef = useRef<ChartNote[]>(buildChartNotes(measures, stage.bpm));
  const songStartAudioTimeRef = useRef<number>(0);
  const nextScheduleStepRef = useRef<number>(-COUNT_IN_BEATS * 4);
  const pausedRef = useRef<boolean>(false);
  const pausedElapsedRef = useRef<number>(0);
  const endedRef = useRef<boolean>(false);
  const popupIdRef = useRef<number>(1);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const hpRef = useRef(MAX_HP);
  const perfectRef = useRef(0);
  const goodRef = useRef(0);
  const missRef = useRef(0);

  // React UI state
  const [hp, setHp] = useState(MAX_HP);
  const [currentStepFloat, setCurrentStepFloat] = useState(-COUNT_IN_BEATS * 4);
  const [noteVersion, setNoteVersion] = useState(0);
  const [recentSparkStep, setRecentSparkStep] = useState<number | null>(null);
  const [popups, setPopups] = useState<JudgmentPopup[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isTapPressed, setIsTapPressed] = useState(false);
  const [tapRipple, setTapRipple] = useState(false);
  const [metronomeClickOn, setMetronomeClickOn] = useState(false);
  const metronomeClickRef = useRef(false);

  useEffect(() => {
    metronomeClickRef.current = metronomeClickOn;
  }, [metronomeClickOn]);

  // Quick lookup Map rebuilt when note statuses update
  const noteByStep = useMemo(() => {
    const map = new Map<number, ChartNote>();
    for (const n of notesRef.current) {
      map.set(n.stepIndex, n);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteVersion]);

  const spawnPopup = useCallback((text: JudgmentType, stepIndex: number) => {
    const localStepInPage = ((stepIndex % 64) + 64) % 64;
    const row: 0 | 1 = localStepInPage < 32 ? 0 : 1;
    const blockIndex = Math.floor(stepIndex / 32);
    const stepInRow = localStepInPage % 32;
    const xPercent = ((stepInRow + 0.5) / 32) * 100;
    const id = popupIdRef.current++;
    const now = performance.now();

    setPopups((prev) => [
      ...prev.filter((p) => now - p.createdAt < 450),
      { id, text, row, blockIndex, xPercent, createdAt: now },
    ]);
  }, []);

  const concludeGame = useCallback(
    (cleared: boolean) => {
      if (endedRef.current) return;
      endedRef.current = true;

      if (cleared) {
        gbAudio.playClearFanfare();
      } else {
        gbAudio.playGameOverJingle();
      }

      const totalNotes = notesRef.current.length;
      const pCount = perfectRef.current;
      const gCount = goodRef.current;
      const mCount = totalNotes - pCount - gCount;
      const accuracy =
        totalNotes > 0 ? Math.round(((pCount + gCount * 0.65) / totalNotes) * 100) : 100;
      const finalScore = scoreRef.current;
      const rank = computeRank(accuracy, cleared);

      window.setTimeout(() => {
        onFinish({
          mode: 'STAGE',
          stageId: stage.id,
          stageCode: stage.code,
          stageTitle: stage.title,
          bpm: stage.bpm,
          cleared,
          score: finalScore,
          maxCombo: maxComboRef.current,
          perfectCount: pCount,
          goodCount: gCount,
          missCount: Math.max(0, mCount),
          totalNotes,
          accuracy,
          rank,
          isNewRecord: cleared && finalScore > bestScore,
        });
      }, 620);
    },
    [bestScore, onFinish, stage.bpm, stage.code, stage.id, stage.title]
  );

  // Start audio engine & game loop on mount
  useEffect(() => {
    const ctx = gbAudio.ensureContext();
    notesRef.current = buildChartNotes(measures, stage.bpm);
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    hpRef.current = MAX_HP;
    perfectRef.current = 0;
    goodRef.current = 0;
    missRef.current = 0;
    endedRef.current = false;
    pausedRef.current = false;

    const startOffset = 0.14 + COUNT_IN_BEATS * beatSec;
    songStartAudioTimeRef.current = ctx.currentTime + startOffset;
    nextScheduleStepRef.current = -COUNT_IN_BEATS * 4;

    // Lookahead audio scheduler (25ms interval, 120ms lookahead)
    const schedulerId = window.setInterval(() => {
      if (pausedRef.current || endedRef.current) return;
      const now = ctx.currentTime;
      const lookaheadEnd = now + 0.12;

      while (nextScheduleStepRef.current < totalSteps) {
        const step = nextScheduleStepRef.current;
        const when = songStartAudioTimeRef.current + step * stepSec;
        if (when > lookaheadEnd) break;

        if (when >= now - 0.04) {
          if (step < 0) {
            // Count-in metronome clicks on quarter beats (-16, -12, -8, -4)
            if (((step % 4) + 4) % 4 === 0) {
              const beatNum = Math.floor(step / 4);
              gbAudio.playMetronomeClick(when, beatNum === -4 || beatNum === -2);
            }
          } else {
            gbAudio.scheduleMusicStep(stage.music, step, when, stepSec);
            if (metronomeClickRef.current && step % 4 === 0) {
              gbAudio.playMetronomeClick(when, step % 8 === 0);
            }
          }
        }
        nextScheduleStepRef.current++;
      }
    }, 25);

    // 60fps visual playhead & miss detector synced directly to AudioContext clock
    let rafId = 0;
    const tick = () => {
      if (!pausedRef.current && !endedRef.current) {
        const elapsed = ctx.currentTime - songStartAudioTimeRef.current;
        const stepFloat = elapsed / stepSec;
        setCurrentStepFloat(stepFloat);

        // Detect missed notes whose timing window has passed
        let missedAny = false;
        for (const note of notesRef.current) {
          if (note.status === 'upcoming' && elapsed - note.targetTimeSec > LATE_MISS_SEC) {
            note.status = 'miss';
            missRef.current++;
            comboRef.current = 0;
            hpRef.current = Math.max(0, hpRef.current - 1);
            missedAny = true;
            spawnPopup('MISS', note.stepIndex);
          }
        }

        if (missedAny) {
          setHp(hpRef.current);
          setNoteVersion((v) => v + 1);
          if (hpRef.current <= 0) {
            concludeGame(false);
          }
        }

        // Check song completion (after last measure finishes + short tail)
        if (!endedRef.current && elapsed >= totalSteps * stepSec + 0.45) {
          concludeGame(true);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(schedulerId);
      window.cancelAnimationFrame(rafId);
    };
  }, [beatSec, concludeGame, measures, spawnPopup, stage.bpm, stage.music, stepSec, totalSteps]);

  // Core 1-Tap rhythm input handler (pointer down + keyboard)
  const handleTap = useCallback(() => {
    if (pausedRef.current || endedRef.current) return;

    const ctx = gbAudio.ensureContext();
    setIsTapPressed(true);
    setTapRipple(true);
    window.setTimeout(() => setTapRipple(false), 140);

    const elapsed = ctx.currentTime - songStartAudioTimeRef.current;

    // Ignore scoring penalties during count-in, just give soft tactile click
    if (elapsed < -EARLY_MISS_WINDOW_SEC) {
      gbAudio.playTapFeedback('NEUTRAL');
      return;
    }

    // Find closest upcoming note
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
      // Tapped during an empty rest: gentle feedback without harsh heart drain
      gbAudio.playTapFeedback('NEUTRAL');
      return;
    }

    if (bestAbsDiff <= PERFECT_WINDOW_SEC) {
      bestNote.status = 'perfect';
      bestNote.hitDeltaMs = Math.round((elapsed - bestNote.targetTimeSec) * 1000);
      perfectRef.current++;
      comboRef.current++;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      scoreRef.current += 300 + comboRef.current * 15;
      if (comboRef.current % 12 === 0 && hpRef.current < MAX_HP) {
        hpRef.current = Math.min(MAX_HP, hpRef.current + 1);
        setHp(hpRef.current);
      }

      gbAudio.playTapFeedback('PERFECT!');
      setRecentSparkStep(bestNote.stepIndex);
      setNoteVersion((v) => v + 1);
      spawnPopup('PERFECT!', bestNote.stepIndex);
      window.setTimeout(() => {
        setRecentSparkStep((curr) => (curr === bestNote?.stepIndex ? null : curr));
      }, 220);
    } else if (bestAbsDiff <= GOOD_WINDOW_SEC) {
      bestNote.status = 'good';
      bestNote.hitDeltaMs = Math.round((elapsed - bestNote.targetTimeSec) * 1000);
      goodRef.current++;
      comboRef.current++;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      scoreRef.current += 150 + comboRef.current * 5;
      if (comboRef.current % 12 === 0 && hpRef.current < MAX_HP) {
        hpRef.current = Math.min(MAX_HP, hpRef.current + 1);
        setHp(hpRef.current);
      }

      gbAudio.playTapFeedback('GOOD!');
      setRecentSparkStep(bestNote.stepIndex);
      setNoteVersion((v) => v + 1);
      spawnPopup('GOOD!', bestNote.stepIndex);
      window.setTimeout(() => {
        setRecentSparkStep((curr) => (curr === bestNote?.stepIndex ? null : curr));
      }, 220);
    } else {
      // Early miss (tapped way too early on an upcoming note)
      bestNote.status = 'miss';
      missRef.current++;
      comboRef.current = 0;
      hpRef.current = Math.max(0, hpRef.current - 1);

      gbAudio.playTapFeedback('MISS');
      setHp(hpRef.current);
      setNoteVersion((v) => v + 1);
      spawnPopup('MISS', bestNote.stepIndex);
      if (hpRef.current <= 0) {
        concludeGame(false);
      }
    }
  }, [concludeGame, spawnPopup]);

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
      nextScheduleStepRef.current = Math.max(
        -COUNT_IN_BEATS * 4,
        Math.ceil(pausedElapsedRef.current / stepSec)
      );
      pausedRef.current = false;
      setIsPaused(false);
      gbAudio.playUiBlip(true);
    }
  }, [stepSec]);

  // Keyboard shortcuts: Space / Z / J / Enter to TAP, Escape / P to Pause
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

  // Derived display values:
  // - When top row is active (M1-4, M9-12): bottom row immediately shows the next 4 measures (M5-8, M13-16).
  // - When bottom row is active (M5-8): entering M8 preloads M9-12 on the top row.
  const clampedMeasureIdx = Math.min(
    totalMeasures - 1,
    Math.max(0, Math.floor(Math.max(0, currentStepFloat) / 8))
  );
  const activeBlock = Math.floor(clampedMeasureIdx / 4);
  const isLastMeasureOfBlock = clampedMeasureIdx % 4 === 3;
  const hasNextBlock = (activeBlock + 1) * 4 < totalMeasures;

  let topBlock: number;
  let bottomBlock: number;
  let topIsNextPreview = false;

  if (activeBlock % 2 === 0) {
    topBlock = activeBlock;
    bottomBlock = hasNextBlock ? activeBlock + 1 : Math.max(0, activeBlock - 1);
  } else {
    bottomBlock = activeBlock;
    if (isLastMeasureOfBlock && hasNextBlock) {
      topBlock = activeBlock + 1;
      topIsNextPreview = true;
    } else {
      topBlock = activeBlock - 1;
    }
  }

  const topRow = {
    startMeasure: topBlock * 4,
    measures: measures.slice(topBlock * 4, topBlock * 4 + 4),
    isNextPreview: topIsNextPreview,
  };
  const bottomRow = {
    startMeasure: bottomBlock * 4,
    measures: measures.slice(bottomBlock * 4, bottomBlock * 4 + 4),
    isNextPreview: false,
  };

  // Count-in label ("READY", "3", "2", "1")
  let countInLabel: string | null = null;
  if (currentStepFloat < 0) {
    const beatsLeft = Math.ceil(-currentStepFloat / 4);
    if (beatsLeft >= 4) countInLabel = 'READY';
    else if (beatsLeft >= 1) countInLabel = String(beatsLeft);
  }

  // Build 3 heart states from 6 half-hearts
  const heartStates: ('full' | 'half' | 'empty')[] = [0, 1, 2].map((idx) => {
    const rem = hp - idx * 2;
    if (rem >= 2) return 'full';
    if (rem === 1) return 'half';
    return 'empty';
  });

  return (
    <div className="relative w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* ==================== 1. MINIMAL TOP BAR (MENU ICON LEFT) ==================== */}
      <header className="shrink-0 flex items-center justify-start px-3 pt-2.5 pb-1">
        <button
          type="button"
          onClick={togglePause}
          aria-label="メニューを開く"
          className="w-10 h-10 border-[3px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] flex items-center justify-center cursor-pointer"
        >
          <PixelMenuIcon className="w-5 h-5" />
        </button>
      </header>

      {/* ==================== 2. CENTER BPM + 8-MEASURE RHYTHM SHEET ==================== */}
      <RhythmSheet
        topRow={topRow}
        bottomRow={bottomRow}
        noteByStep={noteByStep}
        currentStepFloat={currentStepFloat}
        recentSparkStep={recentSparkStep}
        popups={popups}
        countInLabel={countInLabel}
        bpm={stage.bpm}
      />

      {/* ==================== 3. HEARTS RIGHT ABOVE TAP PAD (LEFT-ALIGNED) ==================== */}
      <div
        className="shrink-0 flex items-center justify-start gap-2 px-3 pb-2 pt-0.5"
        aria-label={`ライフ ${hp} / ${MAX_HP}`}
      >
        {heartStates.map((st, idx) => (
          <PixelHeart key={idx} state={st} className="w-6 h-6 sm:w-7 sm:h-7" />
        ))}
      </div>

      {/* ==================== 4. SINGLE BOTTOM TAP PAD (Matches Edition 2) ==================== */}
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
          {/* Chunky beveled inner Game Boy pixel border + corner dither accents */}
          <div className="pointer-events-none absolute inset-1.5 border-[3px] border-[#0f380f] overflow-hidden">
            {/* Halftone pixel dither corners matching Edition 2 */}
            <div className="absolute top-0 left-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute top-0 right-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute bottom-0 left-0 w-10 h-10 gb-dither-light opacity-90" />
            <div className="absolute bottom-0 right-0 w-10 h-10 gb-dither-light opacity-90" />
          </div>

          {/* Concentric retro pixel rhythm ring + bold TAP text */}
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

      {/* ==================== MENU / PAUSE OVERLAY MODAL ==================== */}
      {isPaused && (
        <div className="absolute inset-0 z-40 bg-[#0f380f]/80 flex items-center justify-center p-5">
          <div className="w-full max-w-[280px] bg-[#9bbc0f] border-4 border-[#0f380f] p-1 shadow-[6px_6px_0_#0f380f]">
            <div className="border-2 border-[#0f380f] p-4 flex flex-col gap-3">
              <div className="text-center font-gb text-sm tracking-wider pb-2 border-b-2 border-[#0f380f]">
                MENU
              </div>
              <button
                type="button"
                onClick={togglePause}
                className="w-full min-h-[44px] border-[3px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] font-gb text-xs hover:bg-[#306230] cursor-pointer"
              >
                RESUME
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`min-h-[40px] border-[3px] border-[#0f380f] font-gb text-[10px] cursor-pointer ${
                    muted ? 'bg-[#8bac0f] text-[#0f380f]' : 'bg-[#9bbc0f] text-[#0f380f]'
                  }`}
                >
                  {muted ? 'SFX:OFF' : 'SFX:ON'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMetronomeClickOn((prev) => !prev);
                    gbAudio.playUiBlip(true);
                  }}
                  className={`min-h-[40px] border-[3px] border-[#0f380f] font-gb text-[10px] cursor-pointer ${
                    metronomeClickOn ? 'bg-[#8bac0f] text-[#0f380f]' : 'bg-[#9bbc0f] text-[#0f380f]'
                  }`}
                >
                  {metronomeClickOn ? 'CLK:ON' : 'CLK:OFF'}
                </button>
              </div>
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
                STAGE SELECT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
