import React from 'react';
import type { ChartNote, JudgmentPopup, MeasureData } from '../types/game';
import { GB_COLORS, PixelBeatNotation, PixelJudgmentIcon, SHEET_GEOM } from './PixelNotes';

export interface SheetRowData {
  startMeasure: number;
  measures: MeasureData[];
  isNextPreview?: boolean;
}

interface RhythmSheetProps {
  /** Top row (4 measures) and bottom row (4 measures), allowing lookahead preloading. */
  topRow: SheetRowData;
  bottomRow: SheetRowData;
  /** Map from global stepIndex -> ChartNote */
  noteByStep: Map<number, ChartNote>;
  /** Continuous song position in 16th-note steps (can be negative during count-in). */
  currentStepFloat: number;
  /** Global stepIndex of the most recently hit note for spark effect. */
  recentSparkStep: number | null;
  /** Active floating judgment popups (PERFECT!, GOOD!, MISS). */
  popups: JudgmentPopup[];
  /** Optional count-in display text ("READY", "3", "2", "1") */
  countInLabel: string | null;
  /** Current stage BPM displayed centered above the sheet */
  bpm: number;
}

/**
 * 8-Measure (2 rows x 4 measures) Game Boy rhythm sheet:
 * - Vertical measure bar lines ONLY (no horizontal staff line).
 * - Perfectly aligned note baselines across every measure.
 * - Independent row preloading so the upcoming 4 measures appear before a row transition.
 * - Smooth left-to-right vertical timeline playhead bar with top/bottom pixel triangles.
 */
export const RhythmSheet: React.FC<RhythmSheetProps> = ({
  topRow,
  bottomRow,
  noteByStep,
  currentStepFloat,
  recentSparkStep,
  popups,
  countInLabel,
  bpm,
}) => {
  const rowConfigs: { rowIndex: 0 | 1; data: SheetRowData }[] = [
    { rowIndex: 0, data: topRow },
    { rowIndex: 1, data: bottomRow },
  ];

  return (
    <div className="relative flex-1 flex flex-col justify-center gap-3 px-2 py-2 overflow-hidden">
      {/* Large Centered Current BPM above measure numbers */}
      <div className="shrink-0 text-center mb-4 sm:mb-5">
        <div
          className="inline-flex items-baseline gap-2 text-[#306230]"
          aria-label={`現在のBPM ${bpm}`}
        >
          <span className="font-gb text-xs sm:text-sm leading-none tracking-wider">
            BPM
          </span>
          <span className="font-gb text-2xl sm:text-3xl leading-none tracking-tight">
            {bpm}
          </span>
        </div>
      </div>

      {rowConfigs.map(({ rowIndex, data }) => {
        const rowStartMeasure = data.startMeasure;
        const rowStartStep = rowStartMeasure * 8;
        const rowEndStep = rowStartStep + 32;
        const rowMeasures = data.measures;

        // Determine if playhead is currently sweeping across this row
        const isPlayheadInRow =
          currentStepFloat >= rowStartStep - 0.5 && currentStepFloat < rowEndStep - 0.5;
        const localStep = currentStepFloat - rowStartStep;
        const playheadX = SHEET_GEOM.leftPad + (localStep + 0.5) * SHEET_GEOM.slotWidth;

        // Also show playhead parked cleanly at the start of row 0 during count-in
        const showParkedPlayhead =
          rowIndex === 0 && countInLabel !== null && currentStepFloat < rowStartStep - 0.5;
        const parkedX = SHEET_GEOM.leftPad + 0.5 * SHEET_GEOM.slotWidth;

        const rowBlockIndex = Math.floor(rowStartMeasure / 4);
        const rowPopups = popups.filter(
          (p) => p.row === rowIndex && p.blockIndex === rowBlockIndex
        );

        return (
          <div key={rowIndex} className="relative w-full">
            {/* Simple static measure numbers (#1, #2, ...) above each measure */}
            <div className="grid grid-cols-4 px-1 mb-1.5">
              {rowMeasures.map((_, mInRow) => {
                const mNum = rowStartMeasure + mInRow + 1;
                return (
                  <span
                    key={mNum}
                    className="font-gb text-sm sm:text-base leading-none tracking-tight whitespace-nowrap text-[#306230]"
                  >
                    #{mNum}
                  </span>
                );
              })}
            </div>

            {/* Floating universal pixel judgment symbols (★ / ○ / ✕) */}
            {rowPopups.map((popup) => (
              <div
                key={popup.id}
                style={{ left: `${Math.min(92, Math.max(8, popup.xPercent))}%` }}
                className="pointer-events-none absolute -top-3 z-20 animate-gb-pop"
              >
                <PixelJudgmentIcon type={popup.text} />
              </div>
            ))}

            <svg
              viewBox={`0 0 ${SHEET_GEOM.viewWidth} ${SHEET_GEOM.viewHeight}`}
              className="w-full h-auto block pixelated overflow-visible"
              role="img"
              aria-label={`小節 ${rowStartMeasure + 1} から ${rowStartMeasure + 4}`}
            >
              {/* 5 vertical measure bar lines dividing 4 measures (NO horizontal line!) */}
              {[0, 1, 2, 3, 4].map((barIdx) => {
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

              {/* Render all 4 measures in this row (2 quarter-note beats per measure) */}
              {rowMeasures.map((measure, mInRow) => {
                const globalMeasure = rowStartMeasure + mInRow;
                return ([0, 1] as const).map((beatIdx) => {
                  const beatStartStep = globalMeasure * 8 + beatIdx * 4;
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
                      key={`${mInRow}-${beatIdx}`}
                      mask={measure.beats[beatIdx]}
                      measureInRow={mInRow}
                      beatInMeasure={beatIdx}
                      subStatuses={subStatuses}
                      sparkSub={sparkSub}
                      isPastBeat={isPastBeat}
                    />
                  );
                });
              })}

              {/* Vertical Timeline Playhead Bar (moves left -> right, matching Edition 2) */}
              {(isPlayheadInRow || showParkedPlayhead) && (
                <g
                  transform={`translate(${isPlayheadInRow ? playheadX : parkedX}, 0)`}
                  opacity={showParkedPlayhead ? 0.72 : 1}
                >
                  {/* Top downward pixel triangle */}
                  <polygon points="-4,2 4,2 0,7" fill={GB_COLORS.darkest} />
                  {/* Playhead vertical bar with dark pixel border & sage-green fill */}
                  <rect
                    x={-2.5}
                    y={10}
                    width={5}
                    height={54}
                    fill={GB_COLORS.light}
                    fillOpacity={0.62}
                    stroke={GB_COLORS.darkest}
                    strokeWidth={1.5}
                  />
                  {/* Center hairline indicator */}
                  <rect x={-0.5} y={12} width={1} height={50} fill={GB_COLORS.dark} />
                  {/* Bottom upward pixel triangle */}
                  <polygon points="-4,72 4,72 0,67" fill={GB_COLORS.darkest} />
                </g>
              )}
            </svg>
          </div>
        );
      })}

      {/* Count-in overlay banner (non-blocking, crisp Game Boy style) */}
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
