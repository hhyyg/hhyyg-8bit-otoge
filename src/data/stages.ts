import type { BeatMask, ChiptunePattern, DrumHit, MeasureData, StageDefinition } from '../types/game';

/** Helper to parse compact melody strings like "C5 . E5 G5 | A5 . G5 ." into MIDI notes */
const NOTE_MAP: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function parseNotes(pattern: string): (number | null)[] {
  return pattern
    .replace(/\|/g, ' ')
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === '.' || tok === '-') return null;
      const m = /^([A-G][#b]?)(-?\d)$/.exec(tok);
      if (!m) return null;
      const semi = NOTE_MAP[m[1]];
      const oct = parseInt(m[2], 10);
      return (oct + 1) * 12 + semi;
    });
}

function parseDrums(pattern: string): DrumHit[] {
  return pattern
    .replace(/\|/g, ' ')
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === 'K' || tok === 'S' || tok === 'H' || tok === 'O') return tok;
      return null;
    });
}

function makeMeasures(pairs: [BeatMask, BeatMask][]): MeasureData[] {
  return pairs.map((beats) => ({ beats }));
}

/* ============================================================================
 * STAGE 1-1: 8-BIT MARCH (BPM 96 · EASY)
 * Classic cheerful C-major Game Boy adventure march.
 * Introduces quarters, 8ths, rests, off-beat 8ths, and friendly 16th pairs.
 * ============================================================================ */
const stage1Music: ChiptunePattern = {
  melody: parseNotes(`
    C5 . E5 . G5 . E5 . | F5 . A5 . G5 . . . |
    E5 . G5 . C6 . G5 . | A5 . G5 F5 E5 . D5 . |
    C5 . E5 . G5 . E5 G5 | A5 . F5 . G5 . E5 . |
    D5 . F5 . B4 . D5 . | C5 . G4 . C5 . . .
  `),
  harmony: parseNotes(`
    E4 . G4 . C5 . G4 . | A4 . C5 . B4 . . . |
    G4 . C5 . E5 . C5 . | C5 . B4 A4 G4 . F4 . |
    E4 . G4 . C5 . G4 . | C5 . A4 . B4 . G4 . |
    F4 . A4 . D4 . G4 . | E4 . . . E4 . . .
  `),
  bass: parseNotes(`
    C3 . . . G2 . . . | F2 . . . G2 . . . |
    C3 . . . E2 . . . | F2 . G2 . C3 . G2 . |
    C3 . . . E3 . . . | F2 . . . C3 . . . |
    D2 . . . G2 . . . | C3 . G2 . C3 . . .
  `),
  drums: parseDrums(`
    K . H . S . H . | K . H . S . H . |
    K . H . S . H H | K . H . S . O . |
    K . H . S . H . | K . H . S . H H |
    K . H . S . H . | K . S . K . . .
  `),
};

/* ============================================================================
 * STAGE 1-2: CHIPTUNE FUNK (BPM 102 · NORMAL)
 * Bouncy G-major / E-minor groove featuring dotted 8th+16th (1001),
 * reverse dotted (1100), 8th+two 16ths (1011), two 16ths+8th (1110),
 * and off-beat 16th pickup rests (0011, 0010).
 * ============================================================================ */
const stage2Music: ChiptunePattern = {
  melody: parseNotes(`
    G5 . . F#5 G5 . D5 . | E5 . G5 A5 B5 . . . |
    A5 G5 E5 . D5 . B4 . | C5 . . D5 E5 . D5 . |
    G5 . . A5 B5 . G5 . | E5 . . G5 A5 . G5 E5 |
    D5 E5 G5 . A5 . F#5 . | G5 . D5 . G5 . . .
  `),
  harmony: parseNotes(`
    B4 . . A4 B4 . G4 . | G4 . B4 C5 D5 . . . |
    C5 B4 G4 . G4 . D4 . | E4 . . F#4 G4 . F#4 . |
    B4 . . C5 D5 . B4 . | G4 . . B4 C5 . B4 G4 |
    F#4 G4 B4 . C5 . A4 . | B4 . G4 . B4 . . .
  `),
  bass: parseNotes(`
    G2 . . G2 D2 . G2 . | E2 . . E2 B2 . E2 . |
    C3 . . C3 G2 . . . | A2 . . A2 D2 . F#2 . |
    G2 . . G2 B2 . G2 . | C3 . . C3 A2 . C3 . |
    D3 . . D3 D2 . F#2 . | G2 . D2 . G2 . . .
  `),
  drums: parseDrums(`
    K . H K S . H . | K . H . S . H H |
    K . H K S . H . | K . H H S . O . |
    K . H K S . H . | K . H K S H H . |
    K . H . S . H H | K . S S K . . .
  `),
};

/* ============================================================================
 * STAGE 1-3: PIXEL GROOVE (BPM 110 · HARD)
 * Driving D-minor action-platformer chiptune!
 * Introduces syncopations (1101), 4-sixteenth bursts (1111),
 * 16th-rest entrances (0111, 0110), and sharp off-beat stabs (0001, 0100).
 * ============================================================================ */
const stage3Music: ChiptunePattern = {
  melody: parseNotes(`
    D5 F5 . A5 D6 . A5 . | C6 Bb5 A5 G5 A5 . . . |
    Bb5 . A5 G5 F5 . E5 D5 | E5 . . G5 A5 . . . |
    D5 . F5 A5 D6 C6 Bb5 A5 | G5 . Bb5 D6 C6 . A5 . |
    Bb5 A5 G5 F5 E5 . G5 A5 | D6 . A5 . D5 . . .
  `),
  harmony: parseNotes(`
    A4 . . D5 F5 . D5 . | E5 . C5 . F5 . . . |
    D5 . C5 Bb4 A4 . G4 F4 | G4 . . C#5 E5 . . . |
    F4 . A4 D5 F5 . D5 . | Bb4 . D5 G5 E5 . C5 . |
    D5 . Bb4 A4 G4 . C#5 E5 | F5 . D5 . A4 . . .
  `),
  bass: parseNotes(`
    D2 D3 . D2 A2 . D2 . | C2 C3 . C2 F2 . A2 . |
    Bb1 Bb2 . Bb1 F2 . Bb1 . | A1 A2 . A1 E2 . A2 . |
    D2 D3 . D2 F2 . A2 . | G2 G3 . G2 C3 . E2 . |
    Bb1 . G2 . A2 . A1 . | D2 . A1 . D2 . . .
  `),
  drums: parseDrums(`
    K H H K S . H H | K . H K S H O . |
    K H H . S . H K | K . H K S H S H |
    K H H K S . H H | K H K H S . H H |
    K . H K S H S H | K S K . K . . .
  `),
};

/* ============================================================================
 * STAGE 1-4: HYPER 16-BIT (BPM 118 · EXPERT)
 * High-energy A-minor Game Boy boss-rush anthem!
 * Showcases the full spectrum of 16th-note subdivisions & syncopations.
 * ============================================================================ */
const stage4Music: ChiptunePattern = {
  melody: parseNotes(`
    A5 E5 A5 B5 C6 . B5 A5 | G5 E5 G5 A5 B5 . . . |
    F5 A5 C6 B5 A5 . E5 . | D5 F5 A5 G#5 E5 . B5 . |
    C6 B5 A5 G5 F5 G5 A5 B5 | C6 . E6 . D6 C6 B5 A5 |
    G#5 B5 E6 D6 C6 B5 A5 G#5 | A5 . E5 . A5 . . .
  `),
  harmony: parseNotes(`
    C5 . E5 . A5 . E5 . | B4 . E5 . G5 . . . |
    A4 . F5 . E5 . C5 . | F4 . D5 . B4 . E5 . |
    E5 . C5 . A4 . C5 . | E5 . A5 . F5 . D5 . |
    E5 . G#5 . A5 . E5 . | C5 . B4 . C5 . . .
  `),
  bass: parseNotes(`
    A2 A3 A2 E2 A2 . E2 . | G2 G3 G2 D2 G2 . D2 . |
    F2 F3 F2 C2 E2 . C2 . | D2 D3 D2 A1 E2 . G#2 . |
    A2 . G2 . F2 . E2 . | A2 A3 G2 . F2 . D2 . |
    E2 E3 E2 B1 E2 . G#2 . | A2 . E2 . A2 . . .
  `),
  drums: parseDrums(`
    K H S H K H S H | K H K H S H O . |
    K H S K K H S H | K H K H S S H H |
    K H S H K K S H | K H K H S H S K |
    K K S H K H S S | K S K S K . . .
  `),
};

/* ============================================================================
 * STAGE EX: RANDOM 16TH (BPM 106 · VARIETY)
 * Procedural 16-measure chart built from the full 16th-note rhythm library!
 * ============================================================================ */
const randomMusic: ChiptunePattern = {
  melody: parseNotes(`
    F5 . A5 . C6 . A5 G5 | F5 . D5 . C5 . . . |
    Bb5 . A5 G5 A5 . F5 . | G5 . A5 Bb5 C6 . . . |
    D6 . C6 Bb5 A5 . F5 . | G5 . Bb5 A5 G5 . E5 . |
    F5 A5 C6 . Bb5 . G5 . | F5 . C5 . F5 . . .
  `),
  harmony: parseNotes(`
    A4 . C5 . F5 . C5 . | A4 . Bb4 . A4 . . . |
    D5 . C5 Bb4 C5 . A4 . | Bb4 . C5 D5 E5 . . . |
    F5 . E5 D5 C5 . A4 . | Bb4 . D5 C5 Bb4 . G4 . |
    A4 . F5 . D5 . Bb4 . | A4 . G4 . A4 . . .
  `),
  bass: parseNotes(`
    F2 . F3 . C2 . C3 . | D2 . D3 . A2 . C2 . |
    Bb1 . Bb2 . F2 . A2 . | C2 . C3 . G2 . C3 . |
    Bb1 . Bb2 . F2 . F3 . | G2 . G3 . C2 . C3 . |
    F2 . A2 . Bb2 . C3 . | F2 . C2 . F2 . . .
  `),
  drums: parseDrums(`
    K . H . S . H H | K . H K S . H . |
    K . H . S . H K | K . H H S . O . |
    K . H K S . H . | K . H . S H H . |
    K . H K S . H H | K . S . K . . .
  `),
};

export const STAGES: StageDefinition[] = [
  {
    id: 'stage-1-1',
    code: 'STAGE 1-1',
    title: '8-BIT MARCH',
    subtitle: '4分・8分・基本の16分',
    bpm: 96,
    difficulty: 1,
    difficultyLabel: 'EASY',
    music: stage1Music,
    measures: makeMeasures([
      // Page 1 (Measures 1-8): Friendly march introducing 16th pairs
      ['1000', '1010'],
      ['1000', '0000'],
      ['1000', '1010'],
      ['1000', '1000'],
      ['1010', '1011'],
      ['1000', '0010'],
      ['1110', '1000'],
      ['1010', '0000'],
      // Page 2 (Measures 9-16): Adds dotted 8th+16th & crisp ending
      ['1000', '1011'],
      ['1010', '1000'],
      ['1001', '1010'],
      ['1000', '0000'],
      ['1110', '1011'],
      ['1010', '0010'],
      ['1001', '1010'],
      ['1000', '1000'],
    ]),
  },
  {
    id: 'stage-1-2',
    code: 'STAGE 1-2',
    title: 'CHIPTUNE FUNK',
    subtitle: '付点・裏拍・ハネる16分',
    bpm: 102,
    difficulty: 2,
    difficultyLabel: 'NORMAL',
    music: stage2Music,
    measures: makeMeasures([
      // Page 1 (Measures 1-8): Funky dotted & pickup 16ths
      ['1001', '1010'],
      ['1011', '1000'],
      ['1110', '0010'],
      ['1001', '0000'],
      ['1100', '1010'],
      ['0011', '1010'],
      ['1011', '1110'],
      ['1000', '0010'],
      // Page 2 (Measures 9-16): Adds 4-sixteenth fill & Scotch snap
      ['1001', '1011'],
      ['1100', '1000'],
      ['0011', '1110'],
      ['1010', '0000'],
      ['1001', '1100'],
      ['1011', '0011'],
      ['1111', '1010'],
      ['1000', '1000'],
    ]),
  },
  {
    id: 'stage-1-3',
    code: 'STAGE 1-3',
    title: 'PIXEL GROOVE',
    subtitle: 'シンコペ・16分休符入り',
    bpm: 110,
    difficulty: 3,
    difficultyLabel: 'HARD',
    music: stage3Music,
    measures: makeMeasures([
      // Page 1 (Measures 1-8): Syncopation & 16th-rest entries
      ['1101', '1010'],
      ['1111', '1000'],
      ['1011', '0110'],
      ['1001', '0011'],
      ['1101', '1110'],
      ['0111', '1000'],
      ['1011', '1101'],
      ['1000', '0001'],
      // Page 2 (Measures 9-16): Driving action patterns
      ['1111', '1011'],
      ['1101', '0010'],
      ['0110', '1110'],
      ['1001', '0100'],
      ['1101', '1111'],
      ['0111', '1011'],
      ['1110', '1101'],
      ['1010', '1000'],
    ]),
  },
  {
    id: 'stage-1-4',
    code: 'STAGE 1-4',
    title: 'HYPER 16-BIT',
    subtitle: '全16分音符パターン総決算',
    bpm: 118,
    difficulty: 4,
    difficultyLabel: 'EXPERT',
    music: stage4Music,
    measures: makeMeasures([
      // Page 1 (Measures 1-8): Full showcase of 16th-note patterns
      ['1111', '1101'],
      ['1011', '0111'],
      ['1100', '1001'],
      ['0101', '1110'],
      ['1111', '0011'],
      ['1101', '0110'],
      ['1001', '1111'],
      ['0001', '1010'],
      // Page 2 (Measures 9-16): Climax boss rush
      ['1111', '1110'],
      ['0111', '1101'],
      ['1011', '0101'],
      ['1100', '0011'],
      ['1111', '1101'],
      ['0110', '1001'],
      ['1111', '1111'],
      ['1010', '1000'],
    ]),
  },
  {
    id: 'stage-random',
    code: 'STAGE EX',
    title: 'RANDOM 16TH',
    subtitle: '毎回変わる16分ランダム譜面',
    bpm: 106,
    difficulty: 3,
    difficultyLabel: 'MIX',
    music: randomMusic,
    isRandom: true,
    measures: makeMeasures([
      ['1000', '1011'],
      ['1101', '1000'],
      ['1001', '1110'],
      ['0011', '1010'],
      ['1111', '1000'],
      ['0110', '1011'],
      ['1100', '1010'],
      ['1000', '0000'],
      ['1011', '1101'],
      ['1001', '0010'],
      ['1110', '0111'],
      ['1010', '1000'],
      ['1111', '1011'],
      ['0101', '1000'],
      ['1101', '1110'],
      ['1010', '1000'],
    ]),
  },
];

const RANDOM_BEAT_POOL: BeatMask[] = [
  '1000',
  '1010',
  '1011',
  '1110',
  '1111',
  '1001',
  '1100',
  '1101',
  '0010',
  '0011',
  '0111',
  '0110',
  '0100',
  '0101',
  '0001',
];

const RANDOM_END_POOL: BeatMask[] = ['1000', '1010', '0000'];

/** Generates a fresh musical 16-measure chart featuring diverse 16th-note patterns. */
export function generateRandomStageMeasures(): MeasureData[] {
  const result: MeasureData[] = [];
  for (let m = 0; m < 16; m++) {
    // Keep phrasing musical: phrase ends (measures 4, 8, 12, 16) breathe cleanly
    if (m === 15) {
      result.push({ beats: ['1010', '1000'] });
      continue;
    }
    const b1 = RANDOM_BEAT_POOL[Math.floor(Math.random() * RANDOM_BEAT_POOL.length)];
    let b2: BeatMask;
    if (m % 4 === 3) {
      b2 = RANDOM_END_POOL[Math.floor(Math.random() * RANDOM_END_POOL.length)];
    } else {
      // Avoid back-to-back ultra-dense 4-sixteenth walls for casual playability
      const candidates =
        b1 === '1111'
          ? RANDOM_BEAT_POOL.filter((x) => x !== '1111')
          : RANDOM_BEAT_POOL;
      b2 = candidates[Math.floor(Math.random() * candidates.length)];
    }
    result.push({ beats: [b1, b2] });
  }
  return result;
}
