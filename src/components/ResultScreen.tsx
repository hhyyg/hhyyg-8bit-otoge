import React from 'react';
import { gbAudio } from '../audio/gbAudio';
import type { PlayResult } from '../types/game';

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

  return (
    <div className="w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* Header Banner */}
      <header className="shrink-0 p-2">
        <div className="border-[3px] border-[#0f380f] p-0.5">
          <div className="border-2 border-[#0f380f] px-3 py-3 text-center">
            <div className="font-gb text-sm sm:text-base tracking-wider">
              {isEndless ? 'ENDLESS FINISH!' : result.cleared ? 'STAGE CLEAR!' : 'TRY AGAIN'}
            </div>
            <div className="font-gb text-[10px] text-[#306230] mt-1.5">
              {result.stageCode} · {result.stageTitle}
            </div>
          </div>
        </div>
      </header>

      {/* Main Score & Hero Card */}
      <div className="flex-1 px-3 py-2 flex flex-col justify-center gap-3">
        {isEndless ? (
          /* Endless Hero Card: Cleared Measures & Max BPM (no ABC rank) */
          <div className="border-[3px] border-[#0f380f] bg-[#8bac0f]/45 p-3 flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="border-[3px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] px-2 py-3 flex flex-col items-center justify-center gap-1.5">
                <span className="font-gb-jp text-[11px] text-[#8bac0f]">クリア小節</span>
                <span className="font-gb text-xl sm:text-2xl leading-none">
                  {result.measuresReached ?? 0}
                </span>
                <span className="font-gb text-[9px] text-[#8bac0f]">MEASURES</span>
              </div>
              <div className="border-[3px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] px-2 py-3 flex flex-col items-center justify-center gap-1.5">
                <span className="font-gb-jp text-[11px] text-[#8bac0f]">到達BPM</span>
                <span className="font-gb text-xl sm:text-2xl leading-none">
                  {result.maxBpmReached ?? result.bpm}
                </span>
                <span className="font-gb text-[9px] text-[#8bac0f]">MAX BPM</span>
              </div>
            </div>
            {result.isNewRecord && (
              <div className="text-center font-gb text-[10px] text-[#0f380f] animate-gb-blink">
                ★ NEW RECORD!
              </div>
            )}
          </div>
        ) : (
          /* Stage Mode Rank Box */
          <div className="border-[3px] border-[#0f380f] bg-[#8bac0f]/45 p-3 flex items-center justify-between">
            <div>
              <div className="font-gb text-[10px] text-[#306230]">RANK</div>
              <div className="font-gb text-[11px] mt-2">
                ACC {result.accuracy}%
              </div>
              {result.isNewRecord && (
                <div className="font-gb text-[9px] mt-1.5 text-[#0f380f] animate-gb-blink">
                  ★ NEW RECORD!
                </div>
              )}
            </div>
            <div className="w-20 h-20 border-[4px] border-[#0f380f] bg-[#0f380f] text-[#9bbc0f] flex items-center justify-center font-gb text-4xl">
              {result.rank}
            </div>
          </div>
        )}

        {/* Breakdown Table */}
        <div className="border-[3px] border-[#0f380f] bg-[#9bbc0f] p-3 flex flex-col gap-2 font-gb text-[10px] sm:text-[11px]">
          <div className="flex items-center justify-between pb-1.5 border-b-2 border-[#0f380f]">
            <span>SCORE</span>
            <span>{String(result.score).padStart(6, '0')}</span>
          </div>
          {isEndless && (
            <div className="flex items-center justify-between">
              <span>SOUND LV / ACC</span>
              <span>
                LV.{result.maxSoundLevel ?? 1} · {result.accuracy}%
              </span>
            </div>
          )}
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
        {!isEndless && result.cleared && hasNextStage && (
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
            {isEndless ? 'MENU' : 'STAGES'}
          </button>
        </div>
      </div>
    </div>
  );
};
