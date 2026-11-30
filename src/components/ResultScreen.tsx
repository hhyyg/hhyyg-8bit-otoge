import React from 'react';
import { gbAudio } from '../audio/gbAudio';
import type { PlayResult } from '../types/game';
import { PixelAwardCrest } from './PixelNotes';

interface ResultScreenProps {
  result: PlayResult;
  hasNextStage: boolean;
  onRetry: () => void;
  onNextStage: () => void;
  onStageSelect: () => void;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({
  result,
  hasNextStage,
  onRetry,
  onNextStage,
  onStageSelect,
}) => {
  const isEndless = result.mode === 'ENDLESS';

  if (isEndless) {
    const measureNum = result.measuresReached ?? 0;
    const bpmNum = result.maxBpmReached ?? result.bpm;

    return (
      <div className="w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
        {/* Centered Simple Result Card matching TitleScreen (Measure Number & BPM only) */}
        <div className="flex-1 px-4 py-4 flex flex-col items-center justify-center">
          <section
            aria-label="Play Result"
            className="relative w-full max-w-[320px] border-[4px] border-[#0f380f] bg-[#9bbc0f] p-1 shadow-[5px_5px_0_#306230]"
          >
            {/* Decorative Game Boy corner pixel squares */}
            <span className="pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 bg-[#0f380f]" />
            <span className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#0f380f]" />
            <span className="pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-[#0f380f]" />
            <span className="pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#0f380f]" />

            <div className="relative border-[2px] border-[#0f380f] bg-[#8bac0f]/20 px-4 py-7 flex flex-col items-center">
              <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2 border-[#306230]" />
              <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t-2 border-r-2 border-[#306230]" />
              <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b-2 border-l-2 border-[#306230]" />
              <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2 border-[#306230]" />

              {result.isNewRecord && <PixelAwardCrest className="w-10 h-10 mb-2.5" />}

              <div className="font-gb text-sm sm:text-base tracking-widest text-[#0f380f] leading-none">
                RESULT
              </div>

              {result.isNewRecord && (
                <div className="font-gb text-[10px] tracking-wider text-[#306230] mt-2.5 animate-gb-blink">
                  NEW RECORD!
                </div>
              )}

              {/* Double Divider */}
              <div className="w-full my-5 flex flex-col gap-0.5">
                <div className="w-full h-[2px] bg-[#0f380f]" />
                <div className="w-full h-[1px] bg-[#306230]" />
              </div>

              {/* Measure Number & BPM Only */}
              <div className="w-full flex flex-col items-center gap-5 py-2">
                <div className="font-gb text-3xl sm:text-4xl leading-none tracking-tight text-[#0f380f]">
                  #{measureNum}
                </div>

                <div className="w-16 h-[2px] bg-[#306230]/50" />

                <div className="inline-flex items-baseline gap-2 text-[#0f380f]">
                  <span className="font-gb text-xs sm:text-sm text-[#306230]">BPM</span>
                  <span className="font-gb text-3xl sm:text-4xl leading-none tracking-tight">
                    {bpmNum}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Action Buttons */}
        <div className="shrink-0 bg-[#0f380f] p-3.5 border-t-4 border-[#0f380f]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(true);
                onRetry();
              }}
              className="min-h-[52px] border-[3px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-xs tracking-wider shadow-[0_3px_0_#306230] active:translate-y-0.5 active:bg-[#8bac0f] cursor-pointer"
            >
              RETRY
            </button>
            <button
              type="button"
              onClick={() => {
                gbAudio.playUiBlip(false);
                onStageSelect();
              }}
              className="min-h-[52px] border-[3px] border-[#8bac0f] bg-[#306230] text-[#9bbc0f] font-gb text-xs tracking-wider shadow-[0_3px_0_#0f380f] active:translate-y-0.5 active:bg-[#8bac0f] active:text-[#0f380f] cursor-pointer"
            >
              TITLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* Header Banner */}
      <header className="shrink-0 p-2">
        <div className="border-[3px] border-[#0f380f] p-0.5">
          <div className="border-2 border-[#0f380f] px-3 py-3 text-center">
            <div className="font-gb text-sm sm:text-base tracking-wider">
              {result.cleared ? 'STAGE CLEAR!' : 'TRY AGAIN'}
            </div>
            <div className="font-gb text-[10px] text-[#306230] mt-1.5">
              {result.stageCode} · {result.stageTitle}
            </div>
          </div>
        </div>
      </header>

      {/* Main Score & Hero Card */}
      <div className="flex-1 px-3 py-2 flex flex-col justify-center gap-3">
        <div className="border-[3px] border-[#0f380f] bg-[#8bac0f]/45 p-3 flex items-center justify-between">
          <div>
            <div className="font-gb text-[10px] text-[#306230]">RANK</div>
            <div className="font-gb text-[11px] mt-2">
              ACC {result.accuracy}%
            </div>
            {result.isNewRecord && (
              <div className="font-gb text-[9px] mt-1.5 text-[#0f380f] animate-gb-blink">
                NEW RECORD!
              </div>
            )}
          </div>
          <div className="w-20 h-20 border-[4px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] flex items-center justify-center font-gb text-4xl">
            {result.rank}
          </div>
        </div>

        {/* Breakdown Table */}
        <div className="border-[3px] border-[#0f380f] bg-[#9bbc0f] p-3 flex flex-col gap-2 font-gb text-[10px] sm:text-[11px]">
          <div className="flex items-center justify-between pb-1.5 border-b-2 border-[#0f380f]">
            <span>SCORE</span>
            <span>{String(result.score).padStart(6, '0')}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>MAX COMBO</span>
            <span>{result.maxCombo}</span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-[#306230]/50">
            <span>PERFECT</span>
            <span>{result.perfectCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>GOOD</span>
            <span>{result.goodCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>MISS</span>
            <span>{result.missCount}</span>
          </div>
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div className="shrink-0 bg-[#0f380f] p-3 border-t-4 border-[#0f380f] flex flex-col gap-2">
        {result.cleared && hasNextStage && (
          <button
            type="button"
            onClick={() => {
              gbAudio.playUiBlip(true);
              onNextStage();
            }}
            className="w-full min-h-[48px] border-[3px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-xs tracking-wider shadow-[0_3px_0_#306230] active:translate-y-0.5 cursor-pointer"
          >
            NEXT STAGE ▶
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              gbAudio.playUiBlip(true);
              onRetry();
            }}
            className="min-h-[46px] border-[3px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-[11px] active:bg-[#8bac0f] cursor-pointer"
          >
            RETRY
          </button>
          <button
            type="button"
            onClick={() => {
              gbAudio.playUiBlip(false);
              onStageSelect();
            }}
            className="min-h-[46px] border-[3px] border-[#8bac0f] bg-[#306230] text-[#9bbc0f] font-gb text-[11px] active:bg-[#8bac0f] active:text-[#0f380f] cursor-pointer"
          >
            STAGES
          </button>
        </div>
      </div>
    </div>
  );
};
