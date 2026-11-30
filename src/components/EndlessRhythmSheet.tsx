import React from 'react';
import type { ChartNote, JudgmentPopup, MeasureData } from '../types/game';
import {
  GB_COLORS,
  PixelBeatNotation,
  PixelJudgmentIcon,
  PixelSparkleStar,
  SHEET_GEOM,
} from './PixelNotes';

export interface EndlessSlotView {
  measureIndex: number;
  data: MeasureData;
  isNextPreview: boolean;
}

interface EndlessRhythmSheetProps {
  leftSlot: EndlessSlotView;
  rightSlot: EndlessSlotView;
  /** Map from global stepIndex -> ChartNote (pruned O(1) window). */
  noteByStep: Map<number, ChartNote>;
  /** Continuous song position in 16th-note steps (negative during count-in). */
  currentStepFloat: number;
  /** Most recently struck global stepIndex for starburst effect. */
  recentSparkStep: number | null;
  /** Escalation tier (0..3) for consecutive PERFECT hit sparks. */
  recentSparkTier?: 0 | 1 | 2 | 3;
  /** Active floating judgment popups (blockIndex stores measureIndex in Endless Mode). */
  popups: JudgmentPopup[];
  /** Count-in label ("READY", "3", "2", "1") */
  countInLabel: string | null;
  /** Current live BPM */
  liveBpm: number;
  /** True briefly whenever BPM rises by +5 (85, 90, 95...) */
  isBpmSparkling?: boolean;
  /** Monotonic key to restart sparkle animations cleanly */
  bpmSparkleKey?: number;
}

/** Full-width 2-measure viewBox so the 2 Endless measures display large and bold! */
const ENDLESS_VIEW_WIDTH = SHEET_GEOM.leftPad * 2 + SHEET_GEOM.measureWidth * 2; // 184

export const EndlessRhythmSheet: React.FC<EndlessRhythmSheetProps> = ({
  leftSlot,
  rightSlot,
  noteByStep,
  currentStepFloat,
  recentSparkStep,
  recentSparkTier = 0,
  popups,
  countInLabel,
  liveBpm,
  isBpmSparkling = false,
  bpmSparkleKey = 0,
}) => {
  const slots: { slotIdx: 0 | 1; slot: EndlessSlotView }[] = [
    { slotIdx: 0, slot: leftSlot },
    { slotIdx: 1, slot: rightSlot },
  ];

  // Playhead X across the large 2-measure sheet (0..184) with seamless wrap at right bar line
  let playheadX = SHEET_GEOM.leftPad + 0.5 * SHEET_GEOM.slotWidth;
  let playheadOpacity = 1;

  if (countInLabel !== null && currentStepFloat < -0.5) {
    playheadX = SHEET_GEOM.leftPad + 0.5 * SHEET_GEOM.slotWidth;
    playheadOpacity = 0.72;
  } else {
    const wrappedStep = (((currentStepFloat + 0.5) % 16) + 16) % 16 - 0.5;
    playheadX = SHEET_GEOM.leftPad + (wrappedStep + 0.5) * SHEET_GEOM.slotWidth;
  }

  const visiblePopups = popups.filter(
    (p) => p.blockIndex === leftSlot.measureIndex || p.blockIndex === rightSlot.measureIndex
  );

  return (
    <div className="relative flex-1 flex flex-col justify-center px-2 py-2 overflow-hidden">
      {/* Large Centered Current BPM above measure numbers (sparkles every +5 BPM!) */}
      <div className="shrink-0 text-center mb-8 sm:mb-10">
        <div
          key={isBpmSparkling ? `bpm-sparkle-${bpmSparkleKey}` : 'bpm-steady'}
          className={`relative inline-flex items-baseline gap-2 px-3 py-1 text-[#306230] ${
            isBpmSparkling ? 'animate-gb-bpm-flash' : ''
          }`}
          aria-label={`現在のBPM ${liveBpm}`}
        >
          {isBpmSparkling && (
            <>
              <span
                className="pointer-events-none absolute -top-2.5 -left-2 animate-gb-sparkle"
                style={{ animationDelay: '0ms' }}
              >
                <PixelSparkleStar className="w-4 h-4" color={GB_COLORS.darkest} />
              </span>
              <span
                className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 animate-gb-sparkle"
                style={{ animationDelay: '120ms' }}
              >
                <PixelSparkleStar className="w-3.5 h-3.5" color={GB_COLORS.dark} />
              </span>
              <span
                className="pointer-events-none absolute -top-2 -right-2.5 animate-gb-sparkle"
                style={{ animationDelay: '70ms' }}
              >
                <PixelSparkleStar className="w-4 h-4" color={GB_COLORS.darkest} />
              </span>
              <span
                className="pointer-events-none absolute -bottom-1.5 -left-3 animate-gb-sparkle"
                style={{ animationDelay: '180ms' }}
              >
                <PixelSparkleStar className="w-3 h-3" color={GB_COLORS.dark} />
              </span>
              <span
                className="pointer-events-none absolute -bottom-2 -right-2 animate-gb-sparkle"
                style={{ animationDelay: '220ms' }}
              >
                <PixelSparkleStar className="w-3.5 h-3.5" color={GB_COLORS.darkest} />
              </span>
            </>
          )}
          <span className="font-gb text-xs sm:text-sm leading-none tracking-wider">
            BPM
          </span>
          <span className="font-gb text-2xl sm:text-3xl leading-none tracking-tight">
            {liveBpm}
          </span>
        </div>
      </div>

      {/* Large Centered 2-Measure Ping-Pong Sheet */}
      <div className="relative w-full px-0.5">
        {/* Left & Right Measure Numbers (~80% scaled, constant #306230) */}
        <div className="grid grid-cols-2 px-1 mb-2">
          {slots.map(({ slotIdx, slot }) => (
            <div
              key={slotIdx}
              className={`flex items-center ${slotIdx === 0 ? 'justify-start' : 'justify-start pl-1'}`}
            >
              <span className="font-gb text-lg sm:text-[22px] leading-none tracking-tight whitespace-nowrap text-[#306230]">
                #{slot.measureIndex + 1}
              </span>
            </div>
          ))}
        </div>

        <div className="relative w-full">
          {/* Floating universal pixel judgment symbols (★ / ○ / |) */}
          {visiblePopups.map((popup) => (
            <div
              key={popup.id}
              style={{ left: `${Math.min(92, Math.max(8, popup.xPercent))}%` }}
              className="pointer-events-none absolute -top-3 z-20 animate-gb-pop"
            >
              <PixelJudgmentIcon type={popup.text} />
            </div>
          ))}

          <svg
            viewBox={`0 0 ${ENDLESS_VIEW_WIDTH} ${SHEET_GEOM.viewHeight}`}
            className="w-full h-auto block pixelated overflow-visible"
            role="img"
            aria-label={`エンドレス小節 ${leftSlot.measureIndex + 1} と ${rightSlot.measureIndex + 1}`}
          >
            {/* 3 vertical measure bar lines dividing Left and Right measures */}
            {[0, 1, 2].map((barIdx) => {
              const bx = SHEET_GEOM.leftPad + barIdx * SHEET_GEOM.measureWidth;
              return (
                <rect
                  key={barIdx}
                  x={bx - 1}
                  y={SHEET_GEOM.barTop}
                  width={2}
                  height={SHEET_GEOM.barBottom - SHEET_GEOM.barTop}
                  fill={GB_COLORS.darkest}
                />
              );
            })}

            {/* Large full-width 2-measure notation */}
            {slots.map(({ slotIdx, slot }) => {
              return ([0, 1] as const).map((beatIdx) => {
                const beatStartStep = slot.measureIndex * 8 + beatIdx * 4;
                const subStatuses = [0, 1, 2, 3].map(
                  (sub) => noteByStep.get(beatStartStep + sub)?.status
                );
                let sparkSub: number | null = null;
                if (
                  recentSparkStep !== null &&
                  recentSparkStep >= beatStartStep &&
                  recentSparkStep < beatStartStep + 4
                ) {
                  sparkSub = recentSparkStep - beatStartStep;
                }
                const isPastBeat = currentStepFloat > beatStartStep + 3.4;

                return (
                  <PixelBeatNotation
                    key={`${slotIdx}-${slot.measureIndex}-${beatIdx}`}
                    mask={slot.data.beats[beatIdx]}
                    measureInRow={slotIdx}
                    beatInMeasure={beatIdx}
                    subStatuses={subStatuses}
                    sparkSub={sparkSub}
                    sparkTier={recentSparkTier}
                    isPastBeat={isPastBeat}
                  />
                );
              });
            })}

            {/* Vertical Timeline Playhead Bar */}
            <g transform={`translate(${playheadX}, 0)`} opacity={playheadOpacity}>
              <polygon points="-3.5,2 3.5,2 0,7" fill={GB_COLORS.darkest} />
              <rect
                x={-2}
                y={10}
                width={4}
                height={54}
                fill={GB_COLORS.light}
                fillOpacity={0.62}
                stroke={GB_COLORS.darkest}
                strokeWidth={1.3}
              />
              <rect x={-0.5} y={12} width={1} height={50} fill={GB_COLORS.dark} />
              <polygon points="-3.5,72 3.5,72 0,67" fill={GB_COLORS.darkest} />
            </g>
          </svg>
        </div>
      </div>

      {/* Count-in overlay */}
      {countInLabel && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
          <div className="bg-[#9bbc0f] border-4 border-[#0f380f] px-5 py-2.5 shadow-[4px_4px_0_#0f380f]">
            <div className="font-gb text-lg sm:text-xl text-[#0f380f] tracking-wider text-center">
              {countInLabel}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
