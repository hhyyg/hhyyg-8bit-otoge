import React, { useState } from 'react';
import { gbAudio } from '../audio/gbAudio';
import type { EndlessRecord } from '../types/game';
import { PixelAwardCrest } from './PixelNotes';
import { TimingCalibrationModal } from './TimingCalibrationModal';

export const APP_VERSION = '1.0.0';

interface TitleScreenProps {
  endlessRecord: EndlessRecord;
  audioOffsetMs: number;
  onStartEndless: () => void;
  onChangeAudioOffsetMs: (nextMs: number) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  endlessRecord,
  audioOffsetMs,
  onStartEndless,
  onChangeAudioOffsetMs,
}) => {
  const [showTimingModal, setShowTimingModal] = useState(false);
  const bestMeasureText = endlessRecord.bestMeasures > 0 ? `#${endlessRecord.bestMeasures}` : '---';
  const bestBpmText = endlessRecord.maxBpm > 0 ? String(endlessRecord.maxBpm) : '---';
  const timingLabel =
    audioOffsetMs === 0
      ? 'TIMING'
      : `TIMING ${audioOffsetMs > 0 ? `+${audioOffsetMs}` : audioOffsetMs}`;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* Top Bar: Timing Calibration (Left) */}
      <div className="shrink-0 px-3 pt-3 pb-0 flex items-center justify-start">
        <button
          type="button"
          onClick={() => {
            gbAudio.ensureContext();
            gbAudio.playUiBlip(true);
            setShowTimingModal(true);
          }}
          aria-label="Open timing adjustment"
          className="px-2.5 min-h-[38px] border-[3px] border-[#0f380f] bg-[#9bbc0f] active:bg-[#8bac0f] font-gb text-[9px] text-[#0f380f] cursor-pointer"
        >
          {timingLabel}
        </button>
      </div>

      {/* Centered Game Title & YOUR BEST Award Certificate */}
      <div className="flex-1 px-4 py-2 flex flex-col items-center justify-center gap-6 sm:gap-7">
        <header className="w-full flex flex-col items-center text-center">
          <h1 className="font-gb text-[22px] sm:text-2xl leading-none tracking-wide text-[#0f380f] whitespace-nowrap [text-shadow:2px_2px_0_#8bac0f]">
            ONE TAP BEAT
          </h1>
          <div className="mt-2.5 flex flex-col items-center gap-0.5" aria-hidden="true">
            <div className="w-40 h-[3px] bg-[#0f380f]" />
            <div className="w-24 h-[2px] bg-[#306230]" />
          </div>
        </header>

        <section
          aria-label="Your Best Record"
          className="relative w-full max-w-[320px] border-[4px] border-[#0f380f] bg-[#9bbc0f] p-1 shadow-[5px_5px_0_#306230]"
        >
          {/* Decorative Game Boy corner pixel squares */}
          <span className="pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 bg-[#0f380f]" />
          <span className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#0f380f]" />
          <span className="pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-[#0f380f]" />
          <span className="pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#0f380f]" />

          {/* Inner Certificate Border */}
          <div className="relative border-[2px] border-[#0f380f] bg-[#8bac0f]/20 px-4 py-5 flex flex-col items-center">
            {/* Inner corner pixel ticks */}
            <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2 border-[#306230]" />
            <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t-2 border-r-2 border-[#306230]" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b-2 border-l-2 border-[#306230]" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2 border-[#306230]" />

            {/* Award Crest & Heading */}
            <PixelAwardCrest className="w-10 h-10 mb-2" />
            <div className="font-gb text-sm sm:text-base tracking-widest text-[#0f380f] leading-none">
              YOUR BEST
            </div>

            {/* Ornate Double Divider */}
            <div className="w-full my-4 flex flex-col gap-0.5">
              <div className="w-full h-[2px] bg-[#0f380f]" />
              <div className="w-full h-[1px] bg-[#306230]" />
            </div>

            {/* Measure Number & BPM Only */}
            <div className="w-full flex flex-col items-center gap-4 py-1">
              <div className="font-gb text-3xl sm:text-4xl leading-none tracking-tight text-[#0f380f]">
                {bestMeasureText}
              </div>

              <div className="w-16 h-[2px] bg-[#306230]/50" />

              <div className="inline-flex items-baseline gap-2 text-[#0f380f]">
                <span className="font-gb text-xs sm:text-sm text-[#306230]">BPM</span>
                <span className="font-gb text-3xl sm:text-4xl leading-none tracking-tight">
                  {bestBpmText}
                </span>
              </div>
            </div>

            {/* App Version Footer inside Status Frame */}
            <div className="w-full mt-5 pt-3 border-t border-dashed border-[#306230] text-center">
              <span className="font-gb text-[9px] tracking-widest text-[#306230]">
                VER {APP_VERSION}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Simple Direct Endless Mode Entry Button */}
      <div className="shrink-0 bg-[#0f380f] p-3.5 border-t-4 border-[#0f380f]">
        <button
          type="button"
          onClick={() => {
            gbAudio.ensureContext();
            gbAudio.playUiBlip(true);
            onStartEndless();
          }}
          className="w-full min-h-[58px] border-[4px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-base sm:text-lg tracking-widest shadow-[0_5px_0_#306230] active:translate-y-1 active:bg-[#8bac0f] cursor-pointer flex items-center justify-center"
        >
          <span>START</span>
        </button>
      </div>

      {showTimingModal && (
        <TimingCalibrationModal
          audioOffsetMs={audioOffsetMs}
          onChangeAudioOffsetMs={onChangeAudioOffsetMs}
          onClose={() => setShowTimingModal(false)}
        />
      )}
    </div>
  );
};
