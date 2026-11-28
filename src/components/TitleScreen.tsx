import React from 'react';
import { gbAudio } from '../audio/gbAudio';
import type { StageDefinition, StageRecord } from '../types/game';
import { PixelMetronome } from './PixelNotes';

interface TitleScreenProps {
  stages: StageDefinition[];
  selectedStageId: string;
  records: Record<string, StageRecord>;
  muted: boolean;
  onSelectStage: (stageId: string) => void;
  onStartStage: (stage: StageDefinition) => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  stages,
  selectedStageId,
  records,
  muted,
  onSelectStage,
  onStartStage,
  onToggleMute,
}) => {
  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];

  return (
    <div className="w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* Top Retro Banner */}
      <header className="shrink-0 p-2 pb-1.5">
        <div className="border-[3px] border-[#0f380f] p-0.5 bg-[#9bbc0f]">
          <div className="border-2 border-[#0f380f] px-3 py-2.5 flex items-center justify-between gap-2">
            <div>
              <h1 className="font-gb text-sm sm:text-base leading-tight tracking-tight">
                8-BIT RHYTHM
              </h1>
              <p className="font-gb-jp text-[11px] text-[#306230] mt-1">
                16分リズム譜・1タップ音ゲー
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'サウンドをオンにする' : 'サウンドをミュートする'}
                className="min-w-[44px] min-h-[40px] border-2 border-[#0f380f] bg-[#9bbc0f] hover:bg-[#8bac0f] font-gb text-[9px] cursor-pointer"
              >
                {muted ? 'MUTE' : 'SFX'}
              </button>
              <div className="w-10 h-10 border-2 border-[#0f380f] flex items-center justify-center bg-[#9bbc0f]">
                <PixelMetronome beatSide="right" className="w-8 h-8" />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Compact How-to-Play Strip */}
      <div className="shrink-0 px-2 pb-1.5">
        <div className="border-2 border-[#0f380f] bg-[#8bac0f]/40 px-2.5 py-1.5 font-gb-jp text-[11px] leading-snug text-[#0f380f]">
          動く縦バーが音符に重なる瞬間に「TAP」! (PCはSpaceキー対応)
        </div>
      </div>

      {/* Stage List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 flex flex-col gap-1.5">
        {stages.map((stage) => {
          const isSelected = stage.id === activeStage.id;
          const rec = records[stage.id];
          const stars = '★'.repeat(stage.difficulty) + '☆'.repeat(4 - stage.difficulty);

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                gbAudio.ensureContext();
                gbAudio.playUiBlip(false);
                onSelectStage(stage.id);
              }}
              className={`w-full text-left border-[3px] border-[#0f380f] px-2.5 py-2 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#0f380f] text-[#9bbc0f]'
                  : 'bg-[#9bbc0f] text-[#0f380f] hover:bg-[#8bac0f]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-gb text-[10px] shrink-0">
                    {isSelected ? '▶' : ' '}
                  </span>
                  <span className="font-gb text-[10px] sm:text-[11px] truncate">
                    {stage.code} {stage.title}
                  </span>
                </div>
                <span className="font-gb text-[9px] shrink-0">
                  {rec?.cleared ? `RANK ${rec.bestRank}` : stage.difficultyLabel}
                </span>
              </div>

              <div
                className={`mt-1 pl-4 flex items-center justify-between gap-2 text-[10px] ${
                  isSelected ? 'text-[#8bac0f]' : 'text-[#306230]'
                }`}
              >
                <span className="font-gb-jp truncate">{stage.subtitle}</span>
                <span className="font-gb text-[9px] shrink-0">
                  BPM{stage.bpm} {stars}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Start Action Area */}
      <div className="shrink-0 bg-[#0f380f] p-3 border-t-4 border-[#0f380f] flex flex-col gap-2">
        <div className="flex items-center justify-between text-[#8bac0f] font-gb text-[9px] px-1">
          <span>BEST {String(records[activeStage.id]?.bestScore ?? 0).padStart(6, '0')}</span>
          <span>16 MEASURES · 16TH</span>
        </div>
        <button
          type="button"
          onClick={() => {
            gbAudio.ensureContext();
            gbAudio.playUiBlip(true);
            onStartStage(activeStage);
          }}
          className="w-full min-h-[54px] border-[4px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-sm sm:text-base tracking-wider shadow-[0_4px_0_#306230] active:translate-y-1 active:bg-[#8bac0f] cursor-pointer"
        >
          PLAY {activeStage.code}
        </button>
      </div>
    </div>
  );
};
