/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { EndlessGameScreen } from './components/EndlessGameScreen';
import { ResultScreen } from './components/ResultScreen';
import { TitleScreen } from './components/TitleScreen';
import type { EndlessRecord, PlayResult } from './types/game';

const ENDLESS_STORAGE_KEY = 'gb_rhythm_endless_v1';
const OFFSET_STORAGE_KEY = 'gb_rhythm_offset_v1';
const MIN_AUDIO_OFFSET_MS = -150;
const MAX_AUDIO_OFFSET_MS = 350;

const DEFAULT_ENDLESS_RECORD: EndlessRecord = {
  bestScore: 0,
  bestMeasures: 0,
  maxBpm: 0,
  bestCombo: 0,
};

type EndlessAppPhase = 'TITLE' | 'ENDLESS_PLAYING' | 'RESULT';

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

function loadAudioOffsetMs(): number {
  try {
    const raw = window.localStorage.getItem(OFFSET_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return 0;
    return Math.max(MIN_AUDIO_OFFSET_MS, Math.min(MAX_AUDIO_OFFSET_MS, parsed));
  } catch {
    return 0;
  }
}

function saveAudioOffsetMs(offsetMs: number): void {
  try {
    window.localStorage.setItem(OFFSET_STORAGE_KEY, String(offsetMs));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export default function App() {
  const [phase, setPhase] = useState<EndlessAppPhase>('TITLE');
  const [runKey, setRunKey] = useState<number>(1);
  const [lastResult, setLastResult] = useState<PlayResult | null>(null);
  const [endlessRecord, setEndlessRecord] = useState<EndlessRecord>(() => loadEndlessRecord());
  const [audioOffsetMs, setAudioOffsetMs] = useState<number>(() => loadAudioOffsetMs());

  const handleChangeAudioOffsetMs = useCallback((nextMs: number) => {
    const clamped = Math.max(MIN_AUDIO_OFFSET_MS, Math.min(MAX_AUDIO_OFFSET_MS, nextMs));
    setAudioOffsetMs(clamped);
    saveAudioOffsetMs(clamped);
  }, []);

  const startEndless = useCallback(() => {
    setRunKey((k) => k + 1);
    setPhase('ENDLESS_PLAYING');
  }, []);

  const handleFinish = useCallback((result: PlayResult) => {
    setLastResult(result);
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
    setPhase('RESULT');
  }, []);

  return (
    <main className="h-dvh w-full bg-[#0f380f] flex items-center justify-center sm:p-3 overflow-hidden">
      <div className="w-full h-full shrink-0 sm:h-[96dvh] sm:w-[min(calc(96dvh*9/16),calc(100vw-24px))] bg-[#9bbc0f] sm:border-[6px] sm:border-[#306230] sm:shadow-[0_0_0_4px_#0f380f,0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden">
        {phase === 'TITLE' && (
          <TitleScreen
            endlessRecord={endlessRecord}
            audioOffsetMs={audioOffsetMs}
            onStartEndless={startEndless}
            onChangeAudioOffsetMs={handleChangeAudioOffsetMs}
          />
        )}

        {phase === 'ENDLESS_PLAYING' && (
          <EndlessGameScreen
            key={`endless-${runKey}`}
            bestScore={endlessRecord.bestScore}
            bestMeasures={endlessRecord.bestMeasures}
            bestMaxBpm={endlessRecord.maxBpm}
            audioOffsetMs={audioOffsetMs}
            onFinish={handleFinish}
            onExit={() => setPhase('TITLE')}
            onRetry={startEndless}
          />
        )}

        {phase === 'RESULT' && lastResult && (
          <ResultScreen
            result={lastResult}
            hasNextStage={false}
            onRetry={startEndless}
            onNextStage={startEndless}
            onStageSelect={() => setPhase('TITLE')}
          />
        )}
      </div>
    </main>
  );
}
