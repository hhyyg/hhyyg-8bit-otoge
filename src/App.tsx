/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { gbAudio } from './audio/gbAudio';
import { EndlessGameScreen } from './components/EndlessGameScreen';
import { GameScreen } from './components/GameScreen';
import { ResultScreen } from './components/ResultScreen';
import { TitleScreen } from './components/TitleScreen';
import { generateRandomStageMeasures, STAGES } from './data/stages';
import type {
  EndlessRecord,
  GamePhase,
  MeasureData,
  PlayMode,
  PlayResult,
  RankGrade,
  StageDefinition,
  StageRecord,
} from './types/game';

const STORAGE_KEY = 'gb_rhythm_records_v1';
const ENDLESS_STORAGE_KEY = 'gb_rhythm_endless_v1';

const DEFAULT_ENDLESS_RECORD: EndlessRecord = {
  bestScore: 0,
  bestMeasures: 0,
  maxBpm: 0,
  bestCombo: 0,
};

const RANK_ORDER: Record<RankGrade, number> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

function loadRecords(): Record<string, StageRecord> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StageRecord>;
  } catch {
    return {};
  }
}

function saveRecords(records: Record<string, StageRecord>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function loadEndlessRecord(): EndlessRecord {
  try {
    const raw = window.localStorage.getItem(ENDLESS_STORAGE_KEY);
    if (!raw) return DEFAULT_ENDLESS_RECORD;
    return { ...DEFAULT_ENDLESS_RECORD, ...(JSON.parse(raw) as Partial<EndlessRecord>) };
  } catch {
    return DEFAULT_ENDLESS_RECORD;
  }
}

function saveEndlessRecord(record: EndlessRecord): void {
  try {
    window.localStorage.setItem(ENDLESS_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [mode, setMode] = useState<PlayMode>('STAGE');
  const [selectedStageId, setSelectedStageId] = useState<string>(STAGES[0].id);
  const [activeStage, setActiveStage] = useState<StageDefinition>(STAGES[0]);
  const [activeMeasures, setActiveMeasures] = useState<MeasureData[]>(STAGES[0].measures);
  const [runKey, setRunKey] = useState<number>(1);
  const [lastResult, setLastResult] = useState<PlayResult | null>(null);
  const [records, setRecords] = useState<Record<string, StageRecord>>(() => loadRecords());
  const [endlessRecord, setEndlessRecord] = useState<EndlessRecord>(() => loadEndlessRecord());
  const [muted, setMuted] = useState<boolean>(false);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gbAudio.setMuted(next);
      return next;
    });
  }, []);

  const startStage = useCallback((stage: StageDefinition) => {
    const measures = stage.isRandom ? generateRandomStageMeasures() : stage.measures;
    setMode('STAGE');
    setSelectedStageId(stage.id);
    setActiveStage(stage);
    setActiveMeasures(measures);
    setRunKey((k) => k + 1);
    setPhase('PLAYING');
  }, []);

  const startEndless = useCallback(() => {
    setMode('ENDLESS');
    setRunKey((k) => k + 1);
    setPhase('ENDLESS_PLAYING');
  }, []);

  const handleRetry = useCallback(() => {
    if (lastResult?.mode === 'ENDLESS' || phase === 'ENDLESS_PLAYING') {
      startEndless();
    } else {
      startStage(activeStage);
    }
  }, [activeStage, lastResult?.mode, phase, startEndless, startStage]);

  const handleFinish = useCallback((result: PlayResult) => {
    setLastResult(result);

    if (result.mode === 'ENDLESS') {
      setEndlessRecord((prev) => {
        const updated: EndlessRecord = {
          bestScore: Math.max(prev.bestScore, result.score),
          bestMeasures: Math.max(prev.bestMeasures, result.measuresReached ?? 0),
          maxBpm: Math.max(prev.maxBpm, result.maxBpmReached ?? 0),
          bestCombo: Math.max(prev.bestCombo, result.maxCombo),
        };
        saveEndlessRecord(updated);
        return updated;
      });
    } else if (result.cleared) {
      setRecords((prev) => {
        const existing = prev[result.stageId];
        const nextBestRank: RankGrade =
          !existing || RANK_ORDER[result.rank] > RANK_ORDER[existing.bestRank]
            ? result.rank
            : existing.bestRank;
        const updated: Record<string, StageRecord> = {
          ...prev,
          [result.stageId]: {
            bestScore: Math.max(existing?.bestScore ?? 0, result.score),
            bestRank: nextBestRank,
            bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, result.accuracy),
            cleared: true,
          },
        };
        saveRecords(updated);
        return updated;
      });
    }

    setPhase('RESULT');
  }, []);

  const currentStageIndex = STAGES.findIndex((s) => s.id === activeStage.id);
  const nextStage =
    currentStageIndex >= 0 && currentStageIndex + 1 < STAGES.length
      ? STAGES[currentStageIndex + 1]
      : null;

  return (
    <main className="h-dvh w-full bg-[#0f380f] flex items-center justify-center sm:p-4 overflow-hidden">
      <div className="w-full h-full sm:w-auto sm:h-[min(94dvh,820px)] sm:aspect-[9/16] bg-[#9bbc0f] sm:border-[6px] sm:border-[#306230] sm:shadow-[0_0_0_4px_#0f380f,0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden">
        {phase === 'TITLE' && (
          <TitleScreen
            mode={mode}
            stages={STAGES}
            selectedStageId={selectedStageId}
            records={records}
            endlessRecord={endlessRecord}
            muted={muted}
            onSelectMode={setMode}
            onSelectStage={setSelectedStageId}
            onStartStage={startStage}
            onStartEndless={startEndless}
            onToggleMute={handleToggleMute}
          />
        )}

        {phase === 'PLAYING' && (
          <GameScreen
            key={`${activeStage.id}-${runKey}`}
            stage={activeStage}
            measures={activeMeasures}
            bestScore={records[activeStage.id]?.bestScore ?? 0}
            muted={muted}
            onToggleMute={handleToggleMute}
            onFinish={handleFinish}
            onExit={() => setPhase('TITLE')}
            onRetry={handleRetry}
          />
        )}

        {phase === 'ENDLESS_PLAYING' && (
          <EndlessGameScreen
            key={`endless-${runKey}`}
            bestScore={endlessRecord.bestScore}
            muted={muted}
            onToggleMute={handleToggleMute}
            onFinish={handleFinish}
            onExit={() => setPhase('TITLE')}
            onRetry={startEndless}
          />
        )}

        {phase === 'RESULT' && lastResult && (
          <ResultScreen
            result={lastResult}
            hasNextStage={nextStage !== null}
            onRetry={handleRetry}
            onNextStage={() => {
              if (nextStage) startStage(nextStage);
            }}
            onStageSelect={() => setPhase('TITLE')}
          />
        )}
      </div>
    </main>
  );
}
