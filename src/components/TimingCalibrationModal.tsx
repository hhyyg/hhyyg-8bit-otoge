import React, { useCallback, useEffect, useRef, useState } from 'react';
import { gbAudio } from '../audio/gbAudio';

interface TimingCalibrationModalProps {
  audioOffsetMs: number;
  onChangeAudioOffsetMs: (nextMs: number) => void;
  onClose: () => void;
}

const CALIBRATION_BPM = 100;
const BEAT_SEC = 60 / CALIBRATION_BPM; // 0.600s (600ms per beat)
const TARGET_TAPS = 8;
const MIN_TAP_INTERVAL_SEC = 0.25;
// Asymmetric wrap window [-200ms, +400ms] so high Bluetooth delays (+150..+350ms) never wrap negative
const MAX_POSITIVE_PHASE_SEC = 0.4;

function formatOffset(ms: number): string {
  return ms > 0 ? `+${ms}ms` : `${ms}ms`;
}

export const TimingCalibrationModal: React.FC<TimingCalibrationModalProps> = ({
  audioOffsetMs,
  onChangeAudioOffsetMs,
  onClose,
}) => {
  const [phase, setPhase] = useState<'MEASURING' | 'DONE'>('MEASURING');
  const [tapCount, setTapCount] = useState(0);
  const [measuredMs, setMeasuredMs] = useState<number | null>(null);
  const [isTapPressed, setIsTapPressed] = useState(false);
  const [tapPulse, setTapPulse] = useState(false);
  const [sessionId, setSessionId] = useState(1);

  const startTimeRef = useRef<number>(0);
  const nextBeatIndexRef = useRef<number>(0);
  const samplesMsRef = useRef<number[]>([]);
  const lastTapTimeRef = useRef<number>(-1);
  const readyAfterRef = useRef<number>(0);
  const phaseRef = useRef<'MEASURING' | 'DONE'>('MEASURING');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Run steady Web Audio metronome while measuring
  useEffect(() => {
    if (phase !== 'MEASURING') return;

    const ctx = gbAudio.ensureContext();
    const now = ctx.currentTime;
    startTimeRef.current = now + 0.35;
    readyAfterRef.current = now + 0.3;
    nextBeatIndexRef.current = 0;
    samplesMsRef.current = [];
    lastTapTimeRef.current = -1;
    setTapCount(0);

    const schedulerId = window.setInterval(() => {
      if (phaseRef.current !== 'MEASURING') return;
      const cur = ctx.currentTime;
      const lookaheadEnd = cur + 0.14;

      while (true) {
        const beatIdx = nextBeatIndexRef.current;
        const when = startTimeRef.current + beatIdx * BEAT_SEC;
        if (when > lookaheadEnd) break;
        if (when >= cur - 0.03) {
          gbAudio.playMetronomeClick(when, beatIdx % 4 === 0);
        }
        nextBeatIndexRef.current++;
      }
    }, 25);

    return () => {
      window.clearInterval(schedulerId);
    };
  }, [phase, sessionId]);

  const handleCalibrateTap = useCallback(() => {
    if (phaseRef.current !== 'MEASURING') return;

    const ctx = gbAudio.ensureContext();
    const tapTime = ctx.currentTime;

    setIsTapPressed(true);
    setTapPulse(true);
    window.setTimeout(() => setTapPulse(false), 120);

    // Ignore accidental tap before first beat starts or ultra-fast bounce
    if (tapTime < readyAfterRef.current) return;
    if (lastTapTimeRef.current > 0 && tapTime - lastTapTimeRef.current < MIN_TAP_INTERVAL_SEC) {
      return;
    }
    lastTapTimeRef.current = tapTime;

    // Measure signed offset against nearest beat in [-200ms, +400ms]
    const rel = tapTime - startTimeRef.current;
    let phaseSec = ((rel % BEAT_SEC) + BEAT_SEC) % BEAT_SEC;
    if (phaseSec > MAX_POSITIVE_PHASE_SEC) {
      phaseSec -= BEAT_SEC;
    }
    const deltaMs = phaseSec * 1000;

    samplesMsRef.current.push(deltaMs);
    const nextCount = samplesMsRef.current.length;
    setTapCount(nextCount);

    if (nextCount >= TARGET_TAPS) {
      // Trimmed mean (drop 1 lowest and 1 highest outlier) rounded to nearest 5ms
      const sorted = [...samplesMsRef.current].sort((a, b) => a - b);
      const trimmed = sorted.length >= 4 ? sorted.slice(1, -1) : sorted;
      const avg = trimmed.reduce((sum, v) => sum + v, 0) / trimmed.length;
      const rounded = Math.round(avg / 5) * 5;
      const clamped = Math.max(-150, Math.min(350, rounded));

      phaseRef.current = 'DONE';
      setMeasuredMs(clamped);
      setPhase('DONE');
      onChangeAudioOffsetMs(clamped);
      gbAudio.playUiBlip(true);
    }
  }, [onChangeAudioOffsetMs]);

  const handleTapRelease = useCallback(() => {
    setIsTapPressed(false);
  }, []);

  const handleRestart = useCallback(() => {
    gbAudio.ensureContext();
    gbAudio.playUiBlip(true);
    setMeasuredMs(null);
    setTapCount(0);
    setPhase('MEASURING');
    setSessionId((s) => s + 1);
  }, []);

  // Any playable keyboard key taps during calibration; Escape closes modal
  useEffect(() => {
    const pressedKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (phaseRef.current !== 'MEASURING') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Meta' ||
        e.key === 'OS' ||
        e.key === 'CapsLock' ||
        e.key === 'NumLock' ||
        e.key === 'ScrollLock' ||
        /^F([1-9]|1[0-2])$/.test(e.key)
      ) {
        return;
      }
      e.preventDefault();
      pressedKeys.add(e.code || e.key);
      handleCalibrateTap();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const id = e.code || e.key;
      if (pressedKeys.delete(id) && pressedKeys.size === 0) {
        handleTapRelease();
      }
    };
    const onBlur = () => {
      pressedKeys.clear();
      handleTapRelease();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleCalibrateTap, handleTapRelease, onClose]);

  return (
    <div className="absolute inset-0 z-50 bg-[#0f380f]/85 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Timing Calibration"
        className="w-full max-w-[320px] bg-[#9bbc0f] border-[4px] border-[#0f380f] p-1 shadow-[6px_6px_0_#0f380f]"
      >
        <div className="border-[2px] border-[#0f380f] p-3.5 flex flex-col gap-3">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b-2 border-[#0f380f]">
            <span className="font-gb text-xs tracking-wider text-[#0f380f]">TIMING SYNC</span>
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(false);
                onClose();
              }}
              aria-label="Close timing sync"
              className="w-7 h-7 border-[2px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[10px] text-[#0f380f] flex items-center justify-center cursor-pointer"
            >
              X
            </button>
          </div>

          {/* Current Saved Offset Readout */}
          <div className="border-[2px] border-[#0f380f] bg-[#8bac0f]/25 px-3 py-2.5 flex items-center justify-between">
            <span className="font-gb text-[9px] text-[#306230]">OFFSET</span>
            <span className="font-gb text-base text-[#0f380f] leading-none">
              {formatOffset(audioOffsetMs)}
            </span>
          </div>

          {phase === 'MEASURING' ? (
            <>
              {/* Instruction & 8-Tap Progress Pips (No visual beat flash so user calibrates by ear!) */}
              <div className="text-center py-1 flex flex-col items-center gap-2.5">
                <div className="font-gb text-[9px] leading-relaxed text-[#306230]">
                  LISTEN &amp; TAP ON BEAT
                </div>
                <div
                  className="flex items-center justify-center gap-1.5"
                  aria-label={`${tapCount} of ${TARGET_TAPS} taps`}
                >
                  {Array.from({ length: TARGET_TAPS }).map((_, idx) => {
                    const filled = idx < tapCount;
                    return (
                      <span
                        key={idx}
                        className={`w-4 h-4 border-[2px] border-[#0f380f] transition-colors ${
                          filled ? 'bg-[#0f380f]' : 'bg-[#9bbc0f]'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="font-gb text-[10px] text-[#0f380f]">
                  {tapCount} / {TARGET_TAPS}
                </div>
              </div>

              {/* Large Calibration TAP Pad */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCalibrateTap();
                }}
                onPointerUp={handleTapRelease}
                onPointerCancel={handleTapRelease}
                onPointerLeave={handleTapRelease}
                style={{ touchAction: 'manipulation' }}
                className={`w-full min-h-[112px] border-[4px] border-[#0f380f] flex flex-col items-center justify-center gap-1.5 cursor-pointer outline-none transition-transform duration-75 ${
                  isTapPressed || tapPulse
                    ? 'translate-y-1 bg-[#8bac0f] shadow-[inset_0_3px_0_#306230]'
                    : 'bg-[#9bbc0f] shadow-[0_4px_0_#306230]'
                }`}
              >
                <span className="font-gb text-xl tracking-widest text-[#0f380f]">TAP</span>
              </button>
            </>
          ) : (
            <>
              {/* Auto-Saved Result Summary */}
              <div className="border-[2px] border-dashed border-[#306230] bg-[#8bac0f]/20 py-4 px-3 text-center flex flex-col items-center gap-2">
                <div className="font-gb text-[9px] tracking-widest text-[#306230]">AUTO SAVED!</div>
                <div className="font-gb text-2xl leading-none text-[#0f380f]">
                  {formatOffset(measuredMs ?? audioOffsetMs)}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[42px] border-[3px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[10px] text-[#0f380f] cursor-pointer"
                >
                  RETRY
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gbAudio.playUiBlip(true);
                    onClose();
                  }}
                  className="min-h-[42px] border-[3px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] active:bg-[#306230] font-gb text-[10px] cursor-pointer"
                >
                  DONE
                </button>
              </div>
            </>
          )}

          {/* Fine-Tune & Reset Row */}
          <div className="pt-2 border-t border-dashed border-[#306230] grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(false);
                onChangeAudioOffsetMs(audioOffsetMs - 10);
              }}
              className="min-h-[34px] border-[2px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] text-[#0f380f] cursor-pointer"
            >
              -10ms
            </button>
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(false);
                onChangeAudioOffsetMs(0);
              }}
              className="min-h-[34px] border-[2px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] text-[#306230] cursor-pointer"
            >
              RESET
            </button>
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(true);
                onChangeAudioOffsetMs(audioOffsetMs + 10);
              }}
              className="min-h-[34px] border-[2px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] text-[#0f380f] cursor-pointer"
            >
              +10ms
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
