export type BeatMask =
  | '0000'
  | '1000'
  | '1010'
  | '1111'
  | '1011'
  | '1110'
  | '1001'
  | '1100'
  | '1101'
  | '0010'
  | '0011'
  | '0111'
  | '0110'
  | '0100'
  | '0101'
  | '0001'
  | 'T111'
  | 'T101';

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'C' | 'T' | 'L' | 'P' | 'B' | 'X' | 'G' | null;

export interface MeasureData {
  /** Two quarter-note beats per measure (2/4 time = 8 sixteenth-note slots). */
  beats: [BeatMask, BeatMask];
}

export interface ChiptunePattern {
  /** 16th-note steps (loops to cover full song). MIDI note number or null. */
  melody: (number | null)[];
  harmony: (number | null)[];
  bass: (number | null)[];
  drums: DrumHit[];
}

export interface StageDefinition {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  bpm: number;
  difficulty: 1 | 2 | 3 | 4;
  difficultyLabel: string;
  measures: MeasureData[];
  music: ChiptunePattern;
  isRandom?: boolean;
}

export type NoteStatus = 'upcoming' | 'perfect' | 'good' | 'miss';

export interface ChartNote {
  id: number;
  /** Global 16th-note slot key (0 .. totalMeasures * 8 - 1) */
  stepIndex: number;
  /** Exact fractional step position within the measure (supports triplets at 0, 4/3, 8/3) */
  stepInMeasureFloat?: number;
  measureIndex: number;
  /** 0 or 1 within the measure */
  beatInMeasure: 0 | 1;
  /** 0, 1, 2, or 3 within the beat */
  subInBeat: 0 | 1 | 2 | 3;
  /** Exact target time in seconds from song start (after count-in) */
  targetTimeSec: number;
  status: NoteStatus;
  hitDeltaMs?: number;
}

export type JudgmentType = 'PERFECT!' | 'GOOD!' | 'MISS';

export interface JudgmentPopup {
  id: number;
  text: JudgmentType;
  /** Row index (0 = top 4 measures, 1 = bottom 4 measures) */
  row: 0 | 1;
  /** 4-measure block index (0 = M1-4, 1 = M5-8, 2 = M9-12, 3 = M13-16) */
  blockIndex: number;
  /** X percentage (0..100) across the row */
  xPercent: number;
  createdAt: number;
}

export type GamePhase = 'TITLE' | 'PLAYING' | 'ENDLESS_PLAYING' | 'RESULT';

export type PlayMode = 'STAGE' | 'ENDLESS';

export type RankGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface PlayResult {
  mode: PlayMode;
  stageId: string;
  stageCode: string;
  stageTitle: string;
  bpm: number;
  cleared: boolean;
  score: number;
  maxCombo: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  totalNotes: number;
  accuracy: number;
  rank: RankGrade;
  isNewRecord: boolean;
  /** Endless mode specific stats */
  measuresReached?: number;
  maxBpmReached?: number;
  maxSoundLevel?: number;
}

export interface StageRecord {
  bestScore: number;
  bestRank: RankGrade;
  bestAccuracy: number;
  cleared: boolean;
}

export interface EndlessRecord {
  bestScore: number;
  bestMeasures: number;
  maxBpm: number;
  bestCombo: number;
}
