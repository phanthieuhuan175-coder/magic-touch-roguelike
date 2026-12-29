// Keys match the joints in the 2B rig, left/right as seen by the player.
export const coreSpecs = [
  { id: 'coreLeft', label: 'Súng', symbols: ['V', 'h'] },
  { id: 'chestCore', label: 'Động cơ', symbols: ['O', 'Z'] },
  { id: 'coreRight', label: 'Khiên', symbols: ['caret', 'v'] }
];

// A closed loop can start anywhere. Align its first point with the game's
// top-start O template only in this exercise, without changing learned strokes.
export function readCoreStroke(recognizer, points, allowed) {
  const match = recognizer.recognize(points, allowed);
  if (match?.id === 'O' || points.length < 7) return match?.id;
  const first = points[0], last = points[points.length - 1];
  let top = 0, bottom = first.y, left = first.x, right = first.x;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.y < points[top].y) top = i;
    bottom = Math.max(bottom, p.y);
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
  }
  const size = Math.min(right - left, bottom - points[top].y);
  if (size >= 12 && Math.hypot(first.x - last.x, first.y - last.y) < size * 0.3) {
    const loop = points.slice(top).concat(points.slice(0, top + 1));
    const circle = recognizer.recognize(loop, allowed);
    if (circle?.id === 'O' && circle.score > 0.75) return 'O';
  }
  return match?.id;
}

export class PurifierCores {
  constructor(chestSymbols = coreSpecs[1].symbols) {
    this.chestSymbols = chestSymbols;
    this.hp = { coreLeft: 2, chestCore: 2, coreRight: 2 };
  }

  get locked() { return this.hp.coreLeft > 0 || this.hp.coreRight > 0; }
  get defeated() { return this.hp.chestCore === 0; }
  canUse(action) {
    if (this.defeated) return false;
    if (action === 'aim' || action === 'fire') return this.hp.coreLeft > 0;
    if (action === 'guard') return this.hp.coreRight > 0;
    return true;
  }

  symbol(spec) {
    if (spec.id === 'chestCore' && this.locked) return null;
    const symbols = spec.id === 'chestCore' ? this.chestSymbols : spec.symbols;
    return symbols[2 - this.hp[spec.id]] ?? null;
  }

  strike(symbol) {
    if (!symbol || this.defeated) return null;
    const spec = coreSpecs.find(s => this.symbol(s) === symbol);
    if (!spec) return null;
    this.hp[spec.id]--;
    return spec;
  }
}
