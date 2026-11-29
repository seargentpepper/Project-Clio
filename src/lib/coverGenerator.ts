export interface GeneratedCover {
  background: string;
  accentColor: string;
  textColor: string;
  subtleColor: string;
  orbStyle: {
    background: string;
    top: string;
    left: string;
    width: string;
    height: string;
  };
}

function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${((h % 360) + 360) % 360}, ${Math.round(s)}%, ${Math.round(l)}%)`;
}

/**
 * Deterministic 2-layer generative book cover inspired by NEO's covers.js:
 * produces calm editorial palettes and subtle geometric light fields so real
 * crisp typography always sits on top with guaranteed contrast.
 */
export function generateDeterministicCover(seedTitle: string): GeneratedCover {
  const r = mulberry32(hashSeed(seedTitle.trim().toLowerCase() || 'clio'));
  const baseHue = Math.floor(r() * 360);
  const sat = 28 + r() * 30;
  const dark = r() < 0.72;

  const angle = Math.round(120 + r() * 120);
  const ground1 = hsl(baseHue, sat * 0.85, dark ? 14 + r() * 10 : 82 + r() * 10);
  const ground2 = hsl(baseHue + 26, sat * 0.7, dark ? 8 + r() * 8 : 72 + r() * 10);
  const accentColor = hsl(baseHue + 155, Math.min(82, sat + 24), dark ? 62 : 42);
  const orbTint = hsl(baseHue + 40, Math.min(75, sat + 18), dark ? 52 : 60);

  return {
    background: `linear-gradient(${angle}deg, ${ground1}, ${ground2})`,
    accentColor,
    textColor: dark ? '#F7F5F0' : '#1E1D1B',
    subtleColor: dark ? 'rgba(247, 245, 240, 0.72)' : 'rgba(30, 29, 27, 0.66)',
    orbStyle: {
      background: `radial-gradient(circle, ${orbTint} 0%, transparent 72%)`,
      top: `${Math.round(10 + r() * 45)}%`,
      left: `${Math.round(10 + r() * 45)}%`,
      width: `${Math.round(90 + r() * 50)}px`,
      height: `${Math.round(90 + r() * 50)}px`,
    },
  };
}
