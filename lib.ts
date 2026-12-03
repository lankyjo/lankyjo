// 3x5 pixel font, one 15-bit row-major string per glyph.
const F: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
  "9": "111101111001110", "-": "000000111000000", ".": "000000000000010", ">": "100010001010100", "/": "001001010100100",
  ":": "000010000010000", "_": "000000000000111", "#": "101111101111101", "!": "010010010000010", "+": "000010111010000",
};

export function px(s: string, x: number, y: number, u: number, fill: string): string {
  let d = "";
  [...s.toUpperCase()].forEach((ch, i) => {
    const g = F[ch];
    if (g) d += cells(g.match(/.{3}/g)!, x + i * 4 * u, y, u);
  });
  return `<path d="${d}" fill="${fill}"/>`;
}
export const pxw = (s: string, u: number) => s.length * 4 * u - u;

export type Day = { date: string; contributionCount: number };
// Today with zero commits does not break the current streak: the day is not over.
export function streaks(days: Day[]): { current: number; longest: number } {
  let longest = 0, run = 0, current = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  const start = days.length - 1 - (days.at(-1)?.contributionCount ? 0 : 1);
  for (let i = start; i >= 0 && days[i].contributionCount; i--) current++;
  return { current, longest };
}

// Pixel icon from row strings of 0/1.
function cells(rows: string[], x: number, y: number, u: number): string {
  let d = "";
  rows.forEach((row, j) => [...row].forEach((c, i) => { if (c === "1") d += `M${x + i * u} ${y + j * u}h${u}v${u}h-${u}z`; }));
  return d;
}
export const bitmap = (rows: string[], x: number, y: number, u: number, fill: string) => `<path d="${cells(rows, x, y, u)}" fill="${fill}"/>`;
