import type { BeatMask, DrumHit, MeasureData } from '../types/game';

export const ENDLESS_START_BPM = 80;
export const ENDLESS_BPM_STEP = 1;
export const ENDLESS_BPM_INTERVAL_MEASURES = 4;
export const ENDLESS_MAX_BPM = 164;
export const ENDLESS_MAX_SOUND_LEVEL = 6;

/** BPM increases gradually by +1 every 4 measures (M1-4: 80, M5-8: 81, M9-12: 82, ...). */
export function getEndlessBpm(measureIndex: number): number {
  const blockIndex = Math.floor(Math.max(0, measureIndex) / ENDLESS_BPM_INTERVAL_MEASURES);
  return Math.min(ENDLESS_MAX_BPM, ENDLESS_START_BPM + blockIndex * ENDLESS_BPM_STEP);
}

/** Sound arrangement layers up every 4 measures from Level 1 to Level 6. */
export function getEndlessSoundLevel(measureIndex: number): number {
  return Math.min(ENDLESS_MAX_SOUND_LEVEL, Math.floor(Math.max(0, measureIndex) / 4) + 1);
}

/**
 * Drum intensity tier (1..6) escalates steadily as BPM rises so the rhythm section
 * grows flashier and more exhilarating throughout the entire endless run:
 *   Tier 1 (BPM 80):      Minimal kick + hat groove
 *   Tier 2 (BPM 81-84):   Full snare + 16th hat arcade beat
 *   Tier 3 (BPM 85-89):   Driving funk with crash accents, ghost snares & tom fill
 *   Tier 4 (BPM 90-99):   Energetic arcade rock with power snares, double kicks & tom fills
 *   Tier 5 (BPM 100-114): Turbo chiptune frenzy with claps, rapid toms & 32nd-note fills
 *   Tier 6 (BPM 115+):    Boss rush overdrive with explosive crashes & cascading rolls
 */
export function getEndlessDrumTier(bpm: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (bpm <= 80) return 1;
  if (bpm < 85) return 2;
  if (bpm < 90) return 3;
  if (bpm < 100) return 4;
  if (bpm < 115) return 5;
  return 6;
}

/**
 * Key modulation (semitones) at milestone BPMs for exhilarating progression:
 *   BPM 80-89:  +0 (Cm / Eb)
 *   BPM 90-99:  +2 (Dm / F)
 *   BPM 100-109:+4 (Em / G)
 *   BPM 110-119:+5 (Fm / Ab)
 *   BPM 120-129:+7 (Gm / Bb)
 *   BPM 130+:   +9 (Am / C)
 */
export function getEndlessTranspose(bpm: number): number {
  if (bpm < 90) return 0;
  if (bpm < 100) return 2;
  if (bpm < 110) return 4;
  if (bpm < 120) return 5;
  if (bpm < 130) return 7;
  return 9;
}

export const SOUND_LAYER_NAMES: Record<number, string> = {
  1: 'BASE GROOVE',
  2: 'LEAD + SNARE',
  3: 'HARMONY',
  4: '16TH ARP',
  5: 'OCTAVE LEAD',
  6: 'FULL 8-BIT!',
};

/* ============================================================================
 * Fixed 64-step (8-measure) Endless Chiptune Loop (allocated ONCE -> O(1) RAM)
 * Key: C minor / Eb major — uplifting retro Game Boy arcade groove!
 * Layers unlock progressively every 4 measures:
 *   LV.1: Minimal kick + closed hat + wave bass + sparse motif
 *   LV.2: Full Pulse-1 lead melody + crisp snare drum
 *   LV.3: Pulse-2 counter-harmony
 *   LV.4: Rapid 16th-note Game Boy arpeggio sparkle
 *   LV.5: High-octave Pulse lead doubling + energetic drum fills
 *   LV.6: Punchy syncopated octave bass + 8-bit power-chord stabs
 * ============================================================================ */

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

const VALID_DRUM_TOKENS = new Set(['K', 'S', 'H', 'O', 'C', 'T', 'L', 'P', 'B', 'X', 'G']);

function parseDrums(pattern: string): DrumHit[] {
  return pattern
    .replace(/\|/g, ' ')
    .trim()
    .split(/\s+/)
    .map((tok) => (VALID_DRUM_TOKENS.has(tok) ? (tok as DrumHit) : null));
}

export interface EndlessMusicLoop {
  length: number;
  motif: (number | null)[];
  lead: (number | null)[];
  harmony: (number | null)[];
  arp: (number | null)[];
  bassBase: (number | null)[];
  bassExtra: (number | null)[];
  chordStab: (number | null)[];
  drumsBase: DrumHit[];
  drumsGroove: DrumHit[];
  drumsDrive: DrumHit[];
  drumsHyper: DrumHit[];
  drumsTurbo: DrumHit[];
  drumsOverdrive: DrumHit[];
}

export const ENDLESS_MUSIC_LOOP: EndlessMusicLoop = {
  length: 64,
  // LV.1 sparse catchy motif
  motif: parseNotes(`
    C5 . . . G4 . . . | Eb5 . . . D5 . . . |
    C5 . . . Bb4 . . . | G4 . . . . . . . |
    Ab4 . . . C5 . . . | Bb4 . . . D5 . . . |
    C5 . . . G4 . . . | C5 . . . . . . .
  `),
  // LV.2 full catchy 8-bit arcade melody
  lead: parseNotes(`
    C5 . Eb5 G5 C6 . Bb5 G5 | Eb5 . F5 G5 F5 . D5 . |
    C5 . Eb5 G5 Bb5 . G5 F5 | G5 . . F5 Eb5 . D5 . |
    Ab5 . G5 F5 Eb5 . C5 Eb5 | F5 . G5 Ab5 G5 . F5 D5 |
    Eb5 . G5 C6 Bb5 . G5 F5 | G5 . C6 . . . . .
  `),
  // LV.3 counter-harmony
  harmony: parseNotes(`
    Eb4 . G4 Bb4 Eb5 . D5 Bb4 | G4 . Ab4 Bb4 Ab4 . F4 . |
    Eb4 . G4 Bb4 D5 . Bb4 Ab4 | B4 . . Ab4 G4 . F4 . |
    C5 . Bb4 Ab4 G4 . Eb4 G4 | Ab4 . Bb4 C5 B4 . Ab4 F4 |
    G4 . Bb4 Eb5 D5 . Bb4 Ab4 | B4 . Eb5 . . . . .
  `),
  // LV.4 shimmering 16th-note Game Boy arpeggio
  arp: parseNotes(`
    C5 Eb5 G5 C6 C5 Eb5 G5 C6 | Ab4 C5 Eb5 Ab5 Bb4 D5 F5 Bb5 |
    C5 Eb5 G5 C6 Bb4 D5 F5 Bb5 | G4 B4 D5 G5 G4 B4 D5 G5 |
    Ab4 C5 Eb5 Ab5 Ab4 C5 Eb5 Ab5 | Bb4 D5 F5 Bb5 G4 B4 D5 G5 |
    C5 Eb5 G5 C6 F4 Ab4 C5 F5 | G4 B4 D5 G5 C5 Eb5 G5 .
  `),
  // LV.1 warm wave bass
  bassBase: parseNotes(`
    C2 . . . G2 . . . | Ab1 . . . Bb1 . . . |
    C2 . . . Bb1 . . . | G1 . . . G2 . . . |
    Ab1 . . . Eb2 . . . | Bb1 . . . G1 . . . |
    C2 . . . F2 . . . | G2 . . . C2 . . .
  `),
  // LV.6 driving octave bass syncopations
  bassExtra: parseNotes(`
    . . C3 . . . C3 G2 | . . Ab2 . . . Bb2 F2 |
    . . C3 . . . Bb2 F2 | . . G2 D2 . . B2 G2 |
    . . Ab2 Eb2 . . Ab2 . | . . Bb2 F2 . . G2 D2 |
    . . C3 G2 . . F3 C3 | . . G3 D3 . G2 C3 .
  `),
  // LV.6 punchy high chip-chord accents
  chordStab: parseNotes(`
    G6 . . . . . Eb6 . | Ab6 . . . Bb6 . . . |
    G6 . . . F6 . . . | G6 . . . D6 . . . |
    Ab6 . . . Eb6 . . . | F6 . . . G6 . . . |
    G6 . . . Ab6 . . . | G6 . C7 . . . . .
  `),
  // Tier 1 (BPM 80): minimal kick + crisp hat
  drumsBase: parseDrums(`
    K . H . . . H . | K . H . . . H . |
    K . H . . . H . | K . H . . . H . |
    K . H . . . H . | K . H . . . H . |
    K . H . . . H . | K . H . K . . .
  `),
  // Tier 2 (BPM 81-84): full snappy snare + 16th hat groove
  drumsGroove: parseDrums(`
    K . H . S . H H | K . H K S . H . |
    K . H . S . H H | K . H K S . O . |
    K . H . S . H H | K . H K S . H . |
    K . H K S . H H | K . S . K . O .
  `),
  // Tier 3 (BPM 85-89): driving funk with crash downbeat, ghost snares & tom turnaround
  drumsDrive: parseDrums(`
    B H H K S G H H | K H O K S . H G |
    K H H K S G H H | K H K H S . O H |
    B H H K S G H H | K H O K S G H . |
    K H K H S H H K | K S H T T L O .
  `),
  // Tier 4 (BPM 90-99): energetic arcade rock with power snares, double kicks & mid/end tom fills
  drumsHyper: parseDrums(`
    B H H K X G H H | K H K H X H O H |
    K H H K X G H K | K H T H X T L O |
    B H H K X G H H | K H K K X H O H |
    K H K H X H H K | K X T T L L X O
  `),
  // Tier 5 (BPM 100-114): turbo chiptune frenzy with claps, rapid toms & relentless drive
  drumsTurbo: parseDrums(`
    B H K K X G O H | K P K H X G H K |
    B H K H X P O K | K T T L X T L O |
    B H K K X G O H | K P K K X G O H |
    B H K K X P H K | X T T L X S T L
  `),
  // Tier 6 (BPM 115+): boss-rush overdrive with explosive crashes & cascading drum fireworks
  drumsOverdrive: parseDrums(`
    B H K K X P O K | K H K K X G C H |
    B H K K X P O K | K T L T X T L C |
    B H K K X P O K | K P K K X G O K |
    B H K K X P O K | X S T T L L X C
  `),
};

/* ============================================================================
 * Procedural 16th-Note Rhythm Generator (Progressive Difficulty, O(1) Memory)
 * ============================================================================ */

const TIER1_POOL: BeatMask[] = ['1000', '1010', '1000', '1010', '1011', '1110', '0010'];
const TIER2_POOL: BeatMask[] = [
  '1000',
  '1010',
  '1011',
  '1110',
  '1001',
  '1100',
  '0010',
  '0011',
];
const TIER3_POOL: BeatMask[] = [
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
  '0110',
  '0111',
];
const TIER4_POOL: BeatMask[] = [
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

const BREATHER_ENDS: BeatMask[] = ['1000', '1010', '0000', '0010'];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates one 2/4 measure (2 quarter-note beats at 16th-note or triplet resolution)
 * tailored to the current endless measure depth, occasionally introducing triplets.
 */
export function generateEndlessMeasure(measureIndex: number): MeasureData {
  // Very first 2 measures stay welcoming so the player locks into the groove
  if (measureIndex === 0) {
    return { beats: ['1000', '1010'] };
  }
  if (measureIndex === 1) {
    return { beats: ['1000', '1000'] };
  }

  let pool: BeatMask[];
  if (measureIndex < 6) {
    pool = TIER1_POOL;
  } else if (measureIndex < 14) {
    pool = TIER2_POOL;
  } else if (measureIndex < 24) {
    pool = TIER3_POOL;
  } else {
    pool = TIER4_POOL;
  }

  const pickTriplet = (): BeatMask => {
    // Mostly classic 3-note triplets; occasionally add swing-skip triplet from measure 11+
    if (measureIndex >= 10 && Math.random() < 0.3) {
      return 'T101';
    }
    return 'T111';
  };

  // Occasionally roll a triplet beat from measure 5 onward (~16% chance per measure)
  const allowTriplet = measureIndex >= 4;
  const tripletChance = measureIndex < 10 ? 0.14 : 0.18;
  const hasTriplet = allowTriplet && Math.random() < tripletChance;
  const tripletOnFirstBeat = hasTriplet && Math.random() < 0.5;

  const b1: BeatMask = tripletOnFirstBeat ? pickTriplet() : pickRandom(pool);

  // Every 4th measure (phrase end) includes a musical breather so players stay in flow
  if (measureIndex % 4 === 3) {
    const b2 = pickRandom(BREATHER_ENDS);
    return { beats: [b1, b2] };
  }

  if (hasTriplet && !tripletOnFirstBeat) {
    return { beats: [b1, pickTriplet()] };
  }

  // Avoid impossible double 4-sixteenth walls at very high BPM
  const bpm = getEndlessBpm(measureIndex);
  let b2Pool = pool;
  if (b1 === '1111' && bpm >= 128) {
    b2Pool = pool.filter((m) => m !== '1111' && m !== '0111');
  }
  const b2 = pickRandom(b2Pool);
  return { beats: [b1, b2] };
}
