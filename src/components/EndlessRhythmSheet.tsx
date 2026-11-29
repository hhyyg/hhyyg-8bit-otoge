import React from 'react';
import type { ChartNote, JudgmentPopup, MeasureData } from '../types/game';
import { GB_COLORS, PixelBeatNotation, SHEET_GEOM } from './PixelNotes';

export interface EndlessSlotView {
  measureIndex: number;
  data: MeasureData;
  isNextPreview: boolean;
}

interface EndlessRhythmSheetProps {
  leftSlot: EndlessSlotView;
  rightSlot: EndlessSlotView;
  /** Active measure index currently being played (0, 1, 2, ...). */
  activeMeasureIndex: number;
  /** Map from global stepIndex -> ChartNote (pruned O(1) window). */
  noteByStep: Map<number, ChartNote>;
  /** Continuous song position in 16th-note steps (negative during count-in). */
  currentStepFloat: number;
  /** Most recently struck global stepIndex for starburst effect. */
  recentSparkStep: number | null;
  /** Active floating judgment popups (blockIndex stores measureIndex in Endless Mode). */
  popups: JudgmentPopup[];
  /** Count-in label ("READY", "3", "2", "1") */
  countInLabel: string | null;
  /** Temporary speed-up or sound-layer-up banner */
  eventBanner: string | null;
  /** Current live BPM */
  liveBpm: number;
  /** Current sound arrangement level (1..6) and name */
  soundLevel: number;
  soundLayerName: string;
}

/** Full-width 2-measure viewBox so the 2 Endless measures display large and bold! */
const ENDLESS_VIEW_WIDTH = SHEET_GEOM.leftPad * 2 + SHEET_GEOM.measureWidth * 2; // 184

export const EndlessRhythmSheet: React.FC<EndlessRhythmSheetProps> = ({
  leftSlot,
  rightSlot,
  activeMeasureIndex,
  noteByStep,
  currentStepFloat,
  recentSparkStep,
  popups,
  countInLabel,
  eventBanner,
  liveBpm,
  soundLevel,
  soundLayerName,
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
    <div className="relative flex-1 flex flex-col justify-between px-2 py-2 overflow-hidden">
      {/* Top status strip: Sound Layer Equalizer + Groove indicator / Event Banner */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-1 min-h-[24px]">
        <div className="flex items-center gap-1.5">
          <span className="font-gb text-[9px] text-[#306230]">
            LV.{soundLevel}
          </span>
          <div className="flex items-end gap-0.5 h-3" aria-label={`サウンドレベル ${soundLevel} / 6`}>
            {[1, 2, 3, 4, 5, 6].map((lv) => (
              <span
                key={lv}
                style={{ height: `${5 + lv * 1.2}px` }}
                className={`w-1.5 border border-[#0f380f] ${
                  lv <= soundLevel ? 'bg-[#0f380f]' : 'bg-[#9bbc0f]'
                }`}
              />
            ))}
          </div>
          <span className="font-gb text-[8px] sm:text-[9px] text-[#306230] hidden sm:inline">
            {soundLayerName}
          </span>
        </div>

        {eventBanner && (
          <div className="font-gb text-[9px] text-[#0f380f] bg-[#8bac0f] border-2 border-[#0f380f] px-1.5 py-0.5 animate-gb-blink whitespace-nowrap">
            {eventBanner}
          </div>
        )}
      </div>

      {/* Large Centered 2-Measure Ping-Pong Sheet */}
      <div className="relative w-full my-auto px-0.5">
        {/* Left & Right Measure Indicators */}
        <div className="grid grid-cols-2 px-1 mb-1">
          {slots.map(({ slotIdx, slot }) => {
            const isActive = slot.measureIndex === activeMeasureIndex && countInLabel === null;
            return (
              <div
                key={slotIdx}
                className={`flex items-center ${slotIdx === 0 ? 'justify-start' : 'justify-start pl-1'}`}
              >
                {slot.isNextPreview ? (
                  <span className="font-gb text-[8px] sm:text-[9px] tracking-tight text-[#306230] animate-gb-blink whitespace-nowrap">
                    NEXT #{String(slot.measureIndex + 1).padStart(2, '0')} ▶
                  </span>
                ) : (
                  <span
                    className={`font-gb text-[8px] sm:text-[9px] tracking-tight whitespace-nowrap ${
                      isActive ? 'text-[#0f380f]' : 'text-[#306230]'
                    }`}
                  >
                    #{String(slot.measureIndex + 1).padStart(2, '0')}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative w-full">
          {/* Floating pixel judgment text (consistent typography with Normal Mode) */}
          {visiblePopups.map((popup) => (
            <div
              key={popup.id}
              style={{ left: `${Math.min(86, Math.max(14, popup.xPercent))}%` }}
              className="pointer-events-none absolute -top-2 z-20 animate-gb-pop font-gb text-[10px] sm:text-xs tracking-tight text-[#0f380f] whitespace-nowrap"
            >
              {popup.text}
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

      {/* Bottom live status bar: Current Measure & Live BPM right below the sheet */}
      <div className="shrink-0 border-2 border-[#0f380f] bg-[#8bac0f]/35 px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-1 whitespace-nowrap">
          <span className="font-gb text-xs sm:text-sm leading-none text-[#0f380f]">
            {activeMeasureIndex + 1}
          </span>
          <span className="font-gb-jp text-[11px] leading-none text-[#0f380f]">
            小節目
          </span>
        </div>
        <div className="font-gb text-xs sm:text-sm leading-none text-[#0f380f] whitespace-nowrap">
          BPM {liveBpm}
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
