import React from 'react';
import { gbAudio } from '../audio/gbAudio';
import { ENDLESS_MAX_BPM, ENDLESS_START_BPM } from '../data/endless';
import type { EndlessRecord, PlayMode, StageDefinition, StageRecord } from '../types/game';
import { PixelMetronome } from './PixelNotes';

interface TitleScreenProps {
  mode: PlayMode;
  stages: StageDefinition[];
  selectedStageId: string;
  records: Record<string, StageRecord>;
  endlessRecord: EndlessRecord;
  muted: boolean;
  onSelectMode: (mode: PlayMode) => void;
  onSelectStage: (stageId: string) => void;
  onStartStage: (stage: StageDefinition) => void;
  onStartEndless: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  stages,
  selectedStageId,
  records,
  endlessRecord,
  muted,
  onSelectMode,
  onSelectStage,
  onStartStage,
  onStartEndless,
  onToggleMute,
}) => {
  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];

  return (
    <div className="w-full h-full flex flex-col bg-[#9bbc0f] text-[#0f380f] gb-lcd-grid overflow-hidden">
      {/* Top Retro Banner (exact original Normal Mode typography & padding) */}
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

      {/* Mode Switcher Tabs: STAGE / ENDLESS (same pixel size as stage cards) */}
      <div className="shrink-0 px-2 pb-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              gbAudio.ensureContext();
              gbAudio.playUiBlip(false);
              onSelectMode('STAGE');
            }}
            className={`min-h-[38px] border-[3px] border-[#0f380f] font-gb text-[10px] sm:text-[11px] tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'STAGE'
                ? 'bg-[#0f380f] text-[#9bbc0f]'
                : 'bg-[#9bbc0f] text-[#0f380f] hover:bg-[#8bac0f]/60'
            }`}
          >
            STAGE
          </button>
          <button
            type="button"
            onClick={() => {
              gbAudio.ensureContext();
              gbAudio.playUiBlip(false);
              onSelectMode('ENDLESS');
            }}
            className={`min-h-[38px] border-[3px] border-[#0f380f] font-gb text-[10px] sm:text-[11px] tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'ENDLESS'
                ? 'bg-[#0f380f] text-[#9bbc0f]'
                : 'bg-[#9bbc0f] text-[#0f380f] hover:bg-[#8bac0f]/60'
            }`}
          >
            ENDLESS
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {mode === 'STAGE' ? (
        <>
          <div className="shrink-0 px-2 pb-1.5">
            <div className="border-2 border-[#0f380f] bg-[#8bac0f]/40 px-2.5 py-1.5 font-gb-jp text-[11px] leading-snug text-[#0f380f]">
              動く縦バーが音符に重なる瞬間に「TAP」! (PCはSpaceキー対応)
            </div>
          </div>

          {/* Stage List (exact original Normal Mode typography) */}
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

          {/* Bottom Start Action Area (Stage Mode) */}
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
        </>
      ) : (
        <>
          {/* Dedicated Endless Mode Panel (exact same typography scale as Stage Mode) */}
          <div className="flex-1 overflow-y-auto px-2 py-1 flex flex-col justify-between gap-2">
            <div className="border-[3px] border-[#0f380f] bg-[#9bbc0f] p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between border-b-2 border-[#0f380f] pb-2">
                <div>
                  <div className="font-gb text-[10px] sm:text-[11px] tracking-tight">
                    ENDLESS INFINITE 16TH
                  </div>
                  <div className="font-gb-jp text-[10px] text-[#306230] mt-1">
                    2小節交互・加速エンドレス
                  </div>
                </div>
                <span className="font-gb text-[9px] bg-[#0f380f] text-[#9bbc0f] px-2 py-1 shrink-0">
                  2 BARS
                </span>
              </div>

              <div className="flex flex-col gap-1.5 font-gb-jp text-[11px] leading-snug text-[#0f380f]">
                <p>・中央に2小節だけ表示。右と左が交互に次の小節へ切り替わります。</p>
                <p>・2小節ごとにBPMが少しずつ加速（{ENDLESS_START_BPM}〜{ENDLESS_MAX_BPM} BPM）。</p>
                <p>・4小節ごとに8ビット音源のパートが増え、最大LV.6まで豪華になります。</p>
              </div>
            </div>

            {/* Endless Personal Best Records */}
            <div className="border-[3px] border-[#0f380f] bg-[#8bac0f]/40 p-2.5 flex flex-col gap-2">
              <div className="font-gb text-[9px] text-[#306230] border-b border-[#306230]/50 pb-1">
                ENDLESS RECORD
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-3 font-gb text-[10px] sm:text-[11px]">
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] text-[#306230]">BEST SCORE</span>
                  <span>{String(endlessRecord.bestScore).padStart(6, '0')}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] text-[#306230]">MAX MEASURE</span>
                  <span>{String(endlessRecord.bestMeasures).padStart(3, '0')} BAR</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] text-[#306230]">TOP BPM</span>
                  <span>{endlessRecord.maxBpm > 0 ? endlessRecord.maxBpm : ENDLESS_START_BPM}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] text-[#306230]">MAX COMBO</span>
                  <span>{endlessRecord.bestCombo}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Start Action Area (Endless Mode) */}
          <div className="shrink-0 bg-[#0f380f] p-3 border-t-4 border-[#0f380f] flex flex-col gap-2">
            <div className="flex items-center justify-between text-[#8bac0f] font-gb text-[9px] px-1">
              <span>START BPM {ENDLESS_START_BPM}</span>
              <span>2 BARS · 6 LAYERS</span>
            </div>
            <button
              type="button"
              onClick={() => {
                gbAudio.ensureContext();
                gbAudio.playUiBlip(true);
                onStartEndless();
              }}
              className="w-full min-h-[54px] border-[4px] border-[#8bac0f] bg-[#9bbc0f] text-[#0f380f] font-gb text-sm sm:text-base tracking-wider shadow-[0_4px_0_#306230] active:translate-y-1 active:bg-[#8bac0f] cursor-pointer"
            >
              PLAY ENDLESS
            </button>
          </div>
        </>
      )}
    </div>
  );
};
