import React from 'react';
import type { BeatMask, NoteStatus } from '../types/game';

export const GB_COLORS = {
  lightest: '#9bbc0f',
  light: '#8bac0f',
  dark: '#306230',
  darkest: '#0f380f',
} as const;

/** Shared row SVG geometry so notes, bar lines, and playhead lock to exact pixels. */
export const SHEET_GEOM = {
  viewWidth: 360,
  viewHeight: 74,
  leftPad: 4,
  slotWidth: 11,
  measureWidth: 88, // 8 slots * 11
  barTop: 14,
  barBottom: 60,
  /** Every notehead in a row shares this exact Y center (zero vertical jitter). */
  noteheadY: 46,
  stemTopY: 22,
  beam1Y: 22,
  beam2Y: 27,
} as const;

export function getSlotCenterX(measureInRow: number, slotInMeasure: number): number {
  return SHEET_GEOM.leftPad + measureInRow * SHEET_GEOM.measureWidth + (slotInMeasure + 0.5) * SHEET_GEOM.slotWidth;
}

function getNoteColor(status: NoteStatus | undefined): string {
  if (status === 'perfect' || status === 'good') return GB_COLORS.light;
  if (status === 'miss') return GB_COLORS.dark;
  return GB_COLORS.darkest;
}

/** Crisp 8-bit pixel oval notehead centered at (cx, cy). */
const PixelNotehead: React.FC<{ cx: number; cy: number; color: string }> = ({ cx, cy, color }) => {
  const x = Math.round(cx - 3);
  const y = Math.round(cy - 3);
  return (
    <g fill={color}>
      <rect x={x + 1} y={y} width={4} height={1} />
      <rect x={x} y={y + 1} width={6} height={4} />
      <rect x={x + 1} y={y + 5} width={4} height={1} />
    </g>
  );
};

/** Pixel burst radiating around a freshly hit notehead — escalates with PERFECT streak! */
const PixelHitSpark: React.FC<{ cx: number; cy: number; tier?: 0 | 1 | 2 | 3 }> = ({
  cx,
  cy,
  tier = 0,
}) => {
  const x = Math.round(cx);
  const y = Math.round(cy);
  return (
    <g>
      {/* Core 8-ray Game Boy hit burst */}
      <g fill={GB_COLORS.darkest}>
        <rect x={x - 1} y={y - 12} width={2} height={4} />
        <rect x={x - 1} y={y + 8} width={2} height={4} />
        <rect x={x - 11} y={y - 1} width={4} height={2} />
        <rect x={x + 7} y={y - 1} width={4} height={2} />
        <rect x={x - 8} y={y - 8} width={2} height={2} />
        <rect x={x + 6} y={y - 8} width={2} height={2} />
        <rect x={x - 8} y={y + 6} width={2} height={2} />
        <rect x={x + 6} y={y + 6} width={2} height={2} />
      </g>

      {/* Tier 1+ (4+ PERFECT): Crisp outer diagonal sparkle dots */}
      {tier >= 1 && (
        <g fill={GB_COLORS.dark}>
          <rect x={x - 11} y={y - 11} width={2} height={2} />
          <rect x={x + 9} y={y - 11} width={2} height={2} />
          <rect x={x - 11} y={y + 9} width={2} height={2} />
          <rect x={x + 9} y={y + 9} width={2} height={2} />
        </g>
      )}

      {/* Tier 2+ (8+ PERFECT): Extended cardinal beams + outer glint pixels */}
      {tier >= 2 && (
        <g fill={GB_COLORS.darkest}>
          <rect x={x - 1} y={y - 16} width={2} height={3} />
          <rect x={x - 1} y={y + 13} width={2} height={3} />
          <rect x={x - 15} y={y - 1} width={3} height={2} />
          <rect x={x + 12} y={y - 1} width={3} height={2} />
        </g>
      )}

      {/* Tier 3 (16+ PERFECT Zone!): Grand double-ring pixel diamond + corner star crosses */}
      {tier >= 3 && (
        <g fill={GB_COLORS.darkest}>
          {/* Top-left & top-right mini pixel plus-stars */}
          <rect x={x - 13} y={y - 12} width={3} height={1} />
          <rect x={x - 12} y={y - 13} width={1} height={3} />
          <rect x={x + 10} y={y - 12} width={3} height={1} />
          <rect x={x + 11} y={y - 13} width={1} height={3} />
          {/* Bottom-left & bottom-right mini pixel plus-stars */}
          <rect x={x - 13} y={y + 11} width={3} height={1} />
          <rect x={x - 12} y={y + 10} width={1} height={3} />
          <rect x={x + 10} y={y + 11} width={3} height={1} />
          <rect x={x + 11} y={y + 10} width={1} height={3} />
          {/* Crisp halo corner ticks */}
          <rect x={x - 6} y={y - 14} width={2} height={1.5} fill={GB_COLORS.dark} />
          <rect x={x + 4} y={y - 14} width={2} height={1.5} fill={GB_COLORS.dark} />
          <rect x={x - 6} y={y + 12.5} width={2} height={1.5} fill={GB_COLORS.dark} />
          <rect x={x + 4} y={y + 12.5} width={2} height={1.5} fill={GB_COLORS.dark} />
        </g>
      )}
    </g>
  );
};

/** Crisp pixel quarter rest (𝄽) centered at (cx, 40). */
const PixelQuarterRest: React.FC<{ cx: number; color: string }> = ({ cx, color }) => {
  const x = Math.round(cx - 2);
  const y = 32;
  return (
    <g fill={color}>
      <rect x={x + 1} y={y} width={2} height={2} />
      <rect x={x + 2} y={y + 2} width={2} height={2} />
      <rect x={x + 1} y={y + 4} width={2} height={2} />
      <rect x={x} y={y + 6} width={3} height={2} />
      <rect x={x + 1} y={y + 8} width={3} height={2} />
      <rect x={x + 2} y={y + 10} width={2} height={2} />
      <rect x={x} y={y + 12} width={3} height={2} />
      <rect x={x} y={y + 14} width={2} height={2} />
      <rect x={x + 1} y={y + 16} width={3} height={1.5} />
    </g>
  );
};

/** Crisp pixel 8th rest (𝄾) or 16th rest (𝄿), optionally dotted. */
const PixelShortRest: React.FC<{
  cx: number;
  sixteenth?: boolean;
  dotted?: boolean;
  color: string;
}> = ({ cx, sixteenth = false, dotted = false, color }) => {
  const x = Math.round(cx - 2);
  const y = 34;
  return (
    <g fill={color}>
      {/* Upper dot + hook */}
      <rect x={x} y={y + 1} width={2.5} height={2.5} />
      <rect x={x + 2} y={y + 2} width={2} height={1.5} />
      <rect x={x + 3} y={y + 1} width={1.5} height={4} />
      <rect x={x + 2} y={y + 5} width={1.5} height={4} />
      <rect x={x + 1} y={y + 9} width={1.5} height={4} />
      <rect x={x} y={y + 13} width={1.5} height={2} />
      {sixteenth && (
        <>
          <rect x={x - 1} y={y + 6} width={2.5} height={2.5} />
          <rect x={x + 1} y={y + 7} width={2} height={1.5} />
        </>
      )}
      {dotted && <rect x={x + 6} y={y + 4} width={2} height={2} />}
    </g>
  );
};

/** Single or double pixel flag attached to the top of an unbeamed stem. */
const PixelFlags: React.FC<{ stemX: number; count: 1 | 2; color: string }> = ({
  stemX,
  count,
  color,
}) => {
  const y = SHEET_GEOM.stemTopY;
  return (
    <g fill={color}>
      <rect x={stemX + 1.5} y={y} width={3} height={2} />
      <rect x={stemX + 3.5} y={y + 2} width={2} height={3} />
      <rect x={stemX + 2.5} y={y + 5} width={2} height={2} />
      {count === 2 && (
        <>
          <rect x={stemX + 1.5} y={y + 6} width={3} height={2} />
          <rect x={stemX + 3.5} y={y + 8} width={2} height={3} />
        </>
      )}
    </g>
  );
};

/** Crisp 5x7 8-bit pixel digit '3' with optional tuplet bracket wings above triplets. */
const PixelTripletMark: React.FC<{
  leftX: number;
  rightX: number;
  color: string;
  showBracket?: boolean;
}> = ({ leftX, rightX, color, showBracket = true }) => {
  const midX = Math.round((leftX + rightX) / 2);
  const x = midX - 2;
  const y = 12;
  return (
    <g fill={color}>
      {/* Pixel '3' (5w x 7h) */}
      <rect x={x} y={y} width={4} height={1} />
      <rect x={x + 3} y={y + 1} width={1.5} height={2} />
      <rect x={x + 1} y={y + 3} width={3} height={1} />
      <rect x={x + 3} y={y + 4} width={1.5} height={2} />
      <rect x={x} y={y + 6} width={4} height={1} />
      {showBracket && (
        <>
          {/* Left bracket wing */}
          <rect x={leftX} y={y + 3} width={Math.max(2, x - 2 - leftX)} height={1} />
          <rect x={leftX} y={y + 3} width={1} height={3.5} />
          {/* Right bracket wing */}
          <rect x={x + 6} y={y + 3} width={Math.max(2, rightX - (x + 6))} height={1} />
          <rect x={rightX - 1} y={y + 3} width={1} height={3.5} />
        </>
      )}
    </g>
  );
};

interface BeatNotationProps {
  mask: BeatMask;
  measureInRow: number;
  beatInMeasure: 0 | 1;
  /** Per-subdivision note statuses (index 0..3) */
  subStatuses: (NoteStatus | undefined)[];
  /** Recently struck subdivision (0..3) to show pixel starburst */
  sparkSub?: number | null;
  /** Escalation tier (0..3) for consecutive PERFECT hit sparks */
  sparkTier?: 0 | 1 | 2 | 3;
  /** Whether the whole beat has already passed the playhead */
  isPastBeat: boolean;
}

/**
 * Renders one quarter-note beat (4 sixteenth-note subdivisions) in authentic
 * Game Boy 8-bit standard music notation with every notehead locked to ONE Y baseline.
 */
export const PixelBeatNotation: React.FC<BeatNotationProps> = ({
  mask,
  measureInRow,
  beatInMeasure,
  subStatuses,
  sparkSub,
  sparkTier = 0,
  isPastBeat,
}) => {
  const baseSlot = beatInMeasure * 4;
  const cx = (sub: number) => getSlotCenterX(measureInRow, baseSlot + sub);
  const stemX = (sub: number) => Math.round(cx(sub) + 1.5);
  /** Exact 1/3-beat center X for triplet index k = 0, 1, 2 (matches playhead 1:1). */
  const tripCx = (k: number) => getSlotCenterX(measureInRow, baseSlot + k * (4 / 3));
  const tripStemX = (k: number) => Math.round(tripCx(k) + 1.5);
  const cy = SHEET_GEOM.noteheadY;
  const restColor = isPastBeat ? GB_COLORS.light : GB_COLORS.darkest;

  const isTriplet = mask === 'T111' || mask === 'T101';
  const activeSubs = isTriplet
    ? mask === 'T111'
      ? [0, 1, 2]
      : [0, 2]
    : [0, 1, 2, 3].filter((s) => mask[s] === '1');
  const allCleared =
    activeSubs.length > 0 &&
    activeSubs.every((s) => subStatuses[s] === 'perfect' || subStatuses[s] === 'good');
  const beamColor = allCleared ? GB_COLORS.light : GB_COLORS.darkest;

  const renderNoteAt = (
    subKey: number,
    xCenter: number,
    sX: number,
    options?: { dot?: boolean; flags?: 1 | 2 }
  ) => {
    const status = subStatuses[subKey];
    const color = getNoteColor(status);

    return (
      <g key={`n-${subKey}`}>
        <PixelNotehead cx={xCenter} cy={cy} color={color} />
        <rect
          x={sX}
          y={SHEET_GEOM.stemTopY}
          width={2}
          height={cy - SHEET_GEOM.stemTopY}
          fill={color}
        />
        {options?.dot && (
          <rect x={Math.round(xCenter + 5)} y={cy - 1} width={2.2} height={2.2} fill={color} />
        )}
        {options?.flags && <PixelFlags stemX={sX} count={options.flags} color={color} />}
        {sparkSub === subKey && <PixelHitSpark cx={xCenter} cy={cy} tier={sparkTier} />}
      </g>
    );
  };

  const renderNote = (sub: number, options?: { dot?: boolean; flags?: 1 | 2 }) =>
    renderNoteAt(sub, cx(sub), stemX(sub), options);

  const renderBeam = (fromSub: number, toSub: number, level: 1 | 2) => {
    const x1 = stemX(fromSub);
    const x2 = stemX(toSub) + 2;
    const y = level === 1 ? SHEET_GEOM.beam1Y : SHEET_GEOM.beam2Y;
    const h = level === 1 ? 3 : 2.5;
    return <rect x={x1} y={y} width={x2 - x1} height={h} fill={beamColor} />;
  };

  const renderStubBeam = (sub: number, dir: 'left' | 'right') => {
    const sX = stemX(sub);
    const stubLen = 5;
    const x = dir === 'right' ? sX : sX + 2 - stubLen;
    return <rect x={x} y={SHEET_GEOM.beam2Y} width={stubLen} height={2.5} fill={beamColor} />;
  };

  switch (mask) {
    case '0000':
      return <PixelQuarterRest cx={(cx(1) + cx(2)) / 2} color={restColor} />;

    case '1000':
      return <g>{renderNote(0)}</g>;

    case '1010':
      return (
        <g>
          {renderNote(0)}
          {renderNote(2)}
          {renderBeam(0, 2, 1)}
        </g>
      );

    case '1111':
      return (
        <g>
          {renderNote(0)}
          {renderNote(1)}
          {renderNote(2)}
          {renderNote(3)}
          {renderBeam(0, 3, 1)}
          {renderBeam(0, 3, 2)}
        </g>
      );

    case '1011':
      return (
        <g>
          {renderNote(0)}
          {renderNote(2)}
          {renderNote(3)}
          {renderBeam(0, 3, 1)}
          {renderBeam(2, 3, 2)}
        </g>
      );

    case '1110':
      return (
        <g>
          {renderNote(0)}
          {renderNote(1)}
          {renderNote(2)}
          {renderBeam(0, 2, 1)}
          {renderBeam(0, 1, 2)}
        </g>
      );

    case '1001':
      return (
        <g>
          {renderNote(0, { dot: true })}
          {renderNote(3)}
          {renderBeam(0, 3, 1)}
          {renderStubBeam(3, 'left')}
        </g>
      );

    case '1100':
      return (
        <g>
          {renderNote(0)}
          {renderNote(1, { dot: true })}
          {renderBeam(0, 1, 1)}
          {renderStubBeam(0, 'right')}
        </g>
      );

    case '1101':
      return (
        <g>
          {renderNote(0)}
          {renderNote(1)}
          {renderNote(3)}
          {renderBeam(0, 3, 1)}
          {renderStubBeam(0, 'right')}
          {renderStubBeam(3, 'left')}
        </g>
      );

    case '0010':
      return (
        <g>
          <PixelShortRest cx={cx(0) + 2} color={restColor} />
          {renderNote(2, { flags: 1 })}
        </g>
      );

    case '0011':
      return (
        <g>
          <PixelShortRest cx={cx(0) + 2} color={restColor} />
          {renderNote(2)}
          {renderNote(3)}
          {renderBeam(2, 3, 1)}
          {renderBeam(2, 3, 2)}
        </g>
      );

    case '0111':
      return (
        <g>
          <PixelShortRest cx={cx(0)} sixteenth color={restColor} />
          {renderNote(1)}
          {renderNote(2)}
          {renderNote(3)}
          {renderBeam(1, 3, 1)}
          {renderBeam(1, 3, 2)}
        </g>
      );

    case '0110':
      return (
        <g>
          <PixelShortRest cx={cx(0)} sixteenth color={restColor} />
          {renderNote(1)}
          {renderNote(2)}
          {renderBeam(1, 2, 1)}
          {renderStubBeam(1, 'right')}
        </g>
      );

    case '0100':
      return (
        <g>
          <PixelShortRest cx={cx(0)} sixteenth color={restColor} />
          {renderNote(1, { flags: 1, dot: true })}
        </g>
      );

    case '0101':
      return (
        <g>
          <PixelShortRest cx={cx(0)} sixteenth color={restColor} />
          {renderNote(1, { flags: 2 })}
          <PixelShortRest cx={cx(2)} sixteenth color={restColor} />
          {renderNote(3, { flags: 2 })}
        </g>
      );

    case '0001':
      return (
        <g>
          <PixelShortRest cx={cx(0) + 4} dotted color={restColor} />
          {renderNote(3, { flags: 2 })}
        </g>
      );

    case 'T111': {
      const s0 = tripStemX(0);
      const s2 = tripStemX(2);
      return (
        <g>
          {renderNoteAt(0, tripCx(0), s0)}
          {renderNoteAt(1, tripCx(1), tripStemX(1))}
          {renderNoteAt(2, tripCx(2), s2)}
          <rect x={s0} y={SHEET_GEOM.beam1Y} width={s2 + 2 - s0} height={3} fill={beamColor} />
          <PixelTripletMark leftX={s0} rightX={s2 + 2} color={beamColor} showBracket />
        </g>
      );
    }

    case 'T101': {
      const s0 = tripStemX(0);
      const s2 = tripStemX(2);
      return (
        <g>
          {renderNoteAt(0, tripCx(0), s0, { flags: 1 })}
          <PixelShortRest cx={tripCx(1)} color={restColor} />
          {renderNoteAt(2, tripCx(2), s2, { flags: 1 })}
          <PixelTripletMark leftX={s0} rightX={s2 + 3} color={beamColor} showBracket />
        </g>
      );
    }
  }
};

/** 8-bit Game Boy pixel heart (one-shade-lighter #306230 with crisp full / half / empty contrast). */
export const PixelHeart: React.FC<{ state: 'full' | 'half' | 'empty'; className?: string }> = ({
  state,
  className = 'w-4 h-4',
}) => {
  const outlineFill = GB_COLORS.dark;
  const leftFill = state === 'empty' ? GB_COLORS.lightest : GB_COLORS.dark;
  const centerFill = state === 'empty' ? GB_COLORS.lightest : GB_COLORS.dark;
  const rightFill = state === 'full' ? GB_COLORS.dark : GB_COLORS.lightest;
  return (
    <svg
      viewBox="0 0 9 8"
      className={`pixelated ${className}`}
      aria-hidden="true"
    >
      {/* Outer pixel border */}
      <path
        fill={outlineFill}
        d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1V0z"
      />
      {/* Left half interior */}
      <rect x="1" y="1" width="2" height="3" fill={leftFill} />
      <rect x="3" y="2" width="1" height="4" fill={leftFill} />
      <rect x="2" y="4" width="1" height="1" fill={leftFill} />
      {/* Right half interior */}
      <rect x="6" y="1" width="2" height="3" fill={rightFill} />
      <rect x="5" y="2" width="1" height="4" fill={rightFill} />
      <rect x="6" y="4" width="1" height="1" fill={rightFill} />
      {/* Center seam */}
      <rect x="4" y="2" width="1" height="5" fill={centerFill} />
      {/* Crisp 1px Game Boy highlight dot on filled left lobe */}
      {state !== 'empty' && <rect x="2" y="1" width="1" height="1" fill={GB_COLORS.lightest} />}
    </svg>
  );
};

/** 8-bit Game Boy pixel menu (hamburger) icon. */
export const PixelMenuIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 12 10" className={`pixelated ${className}`} aria-hidden="true">
    <rect x="1" y="1" width="10" height="2" fill={GB_COLORS.darkest} />
    <rect x="1" y="4" width="10" height="2" fill={GB_COLORS.darkest} />
    <rect x="1" y="7" width="10" height="2" fill={GB_COLORS.darkest} />
  </svg>
);

/** Crisp 8-bit 4-point pixel star sparkle for BPM milestone celebration. */
export const PixelSparkleStar: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-4 h-4',
  color = GB_COLORS.darkest,
}) => (
  <svg viewBox="0 0 9 9" className={`pixelated ${className}`} aria-hidden="true">
    <rect x="4" y="0" width="1" height="9" fill={color} />
    <rect x="0" y="4" width="9" height="1" fill={color} />
    <rect x="3" y="3" width="3" height="3" fill={color} />
    <rect x="4" y="4" width="1" height="1" fill={GB_COLORS.lightest} />
  </svg>
);

/** 8-bit Game Boy pixel medal/award crest for the Best Record certificate. */
export const PixelAwardCrest: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 16 16" className={`pixelated ${className}`} aria-hidden="true">
    {/* Medal circle */}
    <rect x="5" y="1" width="6" height="1" fill={GB_COLORS.darkest} />
    <rect x="3" y="2" width="10" height="1" fill={GB_COLORS.darkest} />
    <rect x="2" y="3" width="12" height="6" fill={GB_COLORS.darkest} />
    <rect x="3" y="9" width="10" height="1" fill={GB_COLORS.darkest} />
    <rect x="5" y="10" width="6" height="1" fill={GB_COLORS.darkest} />
    {/* Inner face */}
    <rect x="5" y="2" width="6" height="8" fill={GB_COLORS.light} />
    <rect x="3" y="3" width="10" height="6" fill={GB_COLORS.light} />
    {/* Center 8-bit star */}
    <rect x="7" y="3" width="2" height="6" fill={GB_COLORS.darkest} />
    <rect x="5" y="5" width="6" height="2" fill={GB_COLORS.darkest} />
    <rect x="6" y="4" width="4" height="4" fill={GB_COLORS.darkest} />
    <rect x="7" y="5" width="2" height="2" fill={GB_COLORS.lightest} />
    {/* Ribbon tails */}
    <rect x="4" y="11" width="3" height="4" fill={GB_COLORS.darkest} />
    <rect x="5" y="11" width="1" height="3" fill={GB_COLORS.dark} />
    <rect x="4" y="14" width="1" height="1" fill={GB_COLORS.lightest} />
    <rect x="9" y="11" width="3" height="4" fill={GB_COLORS.darkest} />
    <rect x="10" y="11" width="1" height="3" fill={GB_COLORS.dark} />
    <rect x="11" y="14" width="1" height="1" fill={GB_COLORS.lightest} />
  </svg>
);

/**
 * Universally recognized 8-bit pixel judgment symbols (no text):
 * - PERFECT!: Bold pixel Star (★)
 * - GOOD!: Crisp pixel Circle/Ring (○)
 * - MISS: Bold pixel Cross (✕)
 */
export const PixelJudgmentIcon: React.FC<{
  type: 'PERFECT!' | 'GOOD!' | 'MISS';
}> = ({ type }) => {
  if (type === 'PERFECT!') {
    return (
      <svg
        viewBox="0 0 11 10"
        className="w-6 h-6 sm:w-7 sm:h-7 pixelated block"
        aria-label="Perfect"
      >
        <rect x="5" y="0" width="1" height="1" fill={GB_COLORS.darkest} />
        <rect x="4" y="1" width="3" height="2" fill={GB_COLORS.darkest} />
        <rect x="0" y="3" width="11" height="1" fill={GB_COLORS.darkest} />
        <rect x="1" y="4" width="9" height="1" fill={GB_COLORS.darkest} />
        <rect x="2" y="5" width="7" height="2" fill={GB_COLORS.darkest} />
        <rect x="1" y="7" width="9" height="1" fill={GB_COLORS.darkest} />
        <rect x="1" y="8" width="3" height="1" fill={GB_COLORS.darkest} />
        <rect x="7" y="8" width="3" height="1" fill={GB_COLORS.darkest} />
        <rect x="0" y="9" width="3" height="1" fill={GB_COLORS.darkest} />
        <rect x="8" y="9" width="3" height="1" fill={GB_COLORS.darkest} />
        {/* Crisp 1px center shine */}
        <rect x="5" y="5" width="1" height="1" fill={GB_COLORS.lightest} />
      </svg>
    );
  }

  if (type === 'GOOD!') {
    return (
      <svg
        viewBox="0 0 11 11"
        className="w-5 h-5 sm:w-6 sm:h-6 pixelated block"
        aria-label="Good"
      >
        {/* Crisp 2px pixel ring */}
        <rect x="3" y="0" width="5" height="2" fill={GB_COLORS.dark} />
        <rect x="3" y="9" width="5" height="2" fill={GB_COLORS.dark} />
        <rect x="0" y="3" width="2" height="5" fill={GB_COLORS.dark} />
        <rect x="9" y="3" width="2" height="5" fill={GB_COLORS.dark} />
        <rect x="1" y="2" width="2" height="1" fill={GB_COLORS.dark} />
        <rect x="2" y="1" width="1" height="2" fill={GB_COLORS.dark} />
        <rect x="8" y="2" width="2" height="1" fill={GB_COLORS.dark} />
        <rect x="8" y="1" width="1" height="2" fill={GB_COLORS.dark} />
        <rect x="1" y="8" width="2" height="1" fill={GB_COLORS.dark} />
        <rect x="2" y="8" width="1" height="2" fill={GB_COLORS.dark} />
        <rect x="8" y="8" width="2" height="1" fill={GB_COLORS.dark} />
        <rect x="8" y="8" width="1" height="2" fill={GB_COLORS.dark} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 10 11"
      className="w-4 h-4 sm:w-5 sm:h-5 pixelated block"
      aria-label="Miss"
    >
      {/* Small subtle vertical pixel bar */}
      <rect x="4" y="3" width="2" height="6" fill={GB_COLORS.dark} />
    </svg>
  );
};

/** Cute animated 8-bit pixel metronome matching Edition 2's top-right box. */
export const PixelMetronome: React.FC<{
  beatSide: 'left' | 'right' | 'center';
  className?: string;
}> = ({ beatSide, className = 'w-10 h-10' }) => {
  return (
    <svg viewBox="0 0 20 20" className={`pixelated ${className}`} aria-hidden="true">
      {/* Metronome wooden body */}
      <rect x="4" y="15" width="12" height="3" fill={GB_COLORS.darkest} />
      <rect x="5" y="16" width="10" height="1" fill={GB_COLORS.dark} />
      <rect x="5" y="10" width="10" height="5" fill={GB_COLORS.darkest} />
      <rect x="6" y="11" width="8" height="3" fill={GB_COLORS.light} />
      <rect x="6" y="6" width="8" height="4" fill={GB_COLORS.darkest} />
      <rect x="7" y="7" width="6" height="3" fill={GB_COLORS.lightest} />
      <rect x="7" y="3" width="6" height="3" fill={GB_COLORS.darkest} />
      <rect x="8" y="4" width="4" height="2" fill={GB_COLORS.lightest} />
      {/* Center tick scale */}
      <rect x="9.5" y="5" width="1" height="6" fill={GB_COLORS.dark} />
      {/* Swinging pendulum needle + weight */}
      {beatSide === 'left' && (
        <g fill={GB_COLORS.darkest}>
          <rect x="8" y="11" width="2" height="2" />
          <rect x="6" y="9" width="2" height="2" />
          <rect x="4" y="7" width="2" height="2" />
          <rect x="2" y="5" width="3" height="3" />
        </g>
      )}
      {beatSide === 'right' && (
        <g fill={GB_COLORS.darkest}>
          <rect x="10" y="11" width="2" height="2" />
          <rect x="12" y="9" width="2" height="2" />
          <rect x="14" y="7" width="2" height="2" />
          <rect x="15" y="5" width="3" height="3" />
        </g>
      )}
      {beatSide === 'center' && (
        <g fill={GB_COLORS.darkest}>
          <rect x="9" y="5" width="2" height="8" />
          <rect x="8" y="6" width="4" height="2" />
        </g>
      )}
      {/* Tiny feet */}
      <rect x="5" y="18" width="2" height="1" fill={GB_COLORS.darkest} />
      <rect x="13" y="18" width="2" height="1" fill={GB_COLORS.darkest} />
    </svg>
  );
};
