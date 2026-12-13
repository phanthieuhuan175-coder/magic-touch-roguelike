const N_POINTS = 32;
const SCALE_SIZE = 100;
const PHI = 0.5 * (-1 + Math.sqrt(5));
const ANGLE_RANGE = (16 * Math.PI) / 180;
const ANGLE_PREC = (2 * Math.PI) / 180;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += dist(pts[i - 1], pts[i]);
  return d;
}

function resample(pts, n = N_POINTS) {
  const src = pts.map((p) => ({ x: p.x, y: p.y }));
  const total = pathLength(src);
  if (total < 1e-4) return Array.from({ length: n }, () => ({ ...src[0] }));
  const I = total / (n - 1);
  let D = 0;
  const out = [{ ...src[0] }];
  for (let i = 1; i < src.length; i++) {
    const d = dist(src[i - 1], src[i]);
    if (D + d >= I) {
      const t = (I - D) / d;
      const q = {
        x: src[i - 1].x + t * (src[i].x - src[i - 1].x),
        y: src[i - 1].y + t * (src[i].y - src[i - 1].y)
      };
      out.push(q);
      src.splice(i, 0, q);
      D = 0;
    } else {
      D += d;
    }
  }
  while (out.length < n) out.push({ ...src[src.length - 1] });
  return out;
}

function centroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

function normalize(pts) {
  const rs = resample(pts, N_POINTS);
  const c = centroid(rs);
  const shifted = rs.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of shifted) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const k = SCALE_SIZE / span;
  return shifted.map((p) => ({ x: p.x * k, y: p.y * k }));
}

function rotateBy(pts, rad) {
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return pts.map((p) => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos }));
}

function pathDist(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += dist(a[i], b[i]);
  return d / a.length;
}

function distAtBestAngle(pts, tmpl) {
  let a = -ANGLE_RANGE, b = ANGLE_RANGE;
  let x1 = PHI * a + (1 - PHI) * b;
  let f1 = pathDist(rotateBy(pts, x1), tmpl);
  let x2 = (1 - PHI) * a + PHI * b;
  let f2 = pathDist(rotateBy(pts, x2), tmpl);
  while (Math.abs(b - a) > ANGLE_PREC) {
    if (f1 < f2) {
      b = x2; x2 = x1; f2 = f1;
      x1 = PHI * a + (1 - PHI) * b;
      f1 = pathDist(rotateBy(pts, x1), tmpl);
    } else {
      a = x1; x1 = x2; f1 = f2;
      x2 = (1 - PHI) * a + PHI * b;
      f2 = pathDist(rotateBy(pts, x2), tmpl);
    }
  }
  return Math.min(f1, f2);
}

// Tạo các đường nét mẫu chuẩn cho 24 ký hiệu 1 nét liền ($1)
function circlePts(ccw = false, startAngle = -Math.PI / 2, turns = 1) {
  const arr = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAngle + (ccw ? -1 : 1) * t * Math.PI * 2 * turns;
    arr.push([50 + 40 * Math.cos(ang), 50 + 40 * Math.sin(ang)]);
  }
  return arr;
}

function spiralPts(ccw = false) {
  const arr = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = 44 * (1 - 0.8 * t);
    const ang = -Math.PI / 2 + (ccw ? -1 : 1) * t * Math.PI * 3.4;
    arr.push([50 + r * Math.cos(ang), 50 + r * Math.sin(ang)]);
  }
  return arr;
}

function heartPts() {
  const arr = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    arr.push([50 + x * 2.4, 48 + y * 2.4]);
  }
  return arr;
}

function infinityPts() {
  const arr = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = Math.sin(t) * 44;
    const y = Math.sin(t) * Math.cos(t) * 44;
    arr.push([50 + x, 50 + y]);
  }
  return arr;
}

function omegaPts() {
  const arr = [[10, 82], [32, 82]];
  for (let i = 0; i <= 20; i++) {
    const ang = Math.PI * 0.72 + (i / 20) * Math.PI * 1.56;
    arr.push([50 + 34 * Math.cos(ang), 48 + 34 * Math.sin(ang)]);
  }
  arr.push([68, 82], [90, 82]);
  return arr;
}

function alphaPts() {
  const arr = [[88, 22]];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const ang = -Math.PI * 0.25 - t * Math.PI * 1.55;
    arr.push([42 + 28 * Math.cos(ang), 50 + 28 * Math.sin(ang)]);
  }
  arr.push([88, 78]);
  return arr;
}

function unicornLoopPts() {
  return [
    [25, 86], [42, 62], [62, 34], [64, 16], [52, 10],
    [38, 18], [34, 42], [44, 72], [64, 86], [84, 78]
  ];
}

function sPts() {
  return [
    [76, 16], [50, 10], [26, 20], [28, 38], [50, 48],
    [74, 58], [76, 78], [50, 90], [24, 82]
  ];
}

function threePts() {
  return [
    [24, 18], [56, 12], [74, 24], [64, 42], [42, 48],
    [68, 56], [78, 74], [58, 88], [24, 82]
  ];
}

const RAW_TEMPLATES = {
  // 8 Bóng thường
  h: [[10, 50], [90, 50]],
  v: [[50, 10], [50, 90]],
  V: [[14, 18], [50, 86], [86, 18]],
  caret: [[14, 82], [50, 14], [86, 82]],
  gt: [[20, 14], [82, 50], [20, 86]],
  lt: [[80, 14], [18, 50], [80, 86]],
  Z: [[16, 18], [84, 18], [16, 82], [84, 82]],
  O: circlePts(false),
  // 1 Bẫy Đầu lâu
  L: [[22, 14], [22, 84], [84, 84]],
  // 15 Phép thuật
  hourglass: spiralPts(false),
  lightning: [[66, 10], [28, 48], [68, 48], [30, 90]],
  fire: heartPts(),
  frog: omegaPts(),
  dragon: [[10, 18], [30, 84], [50, 32], [70, 84], [90, 18]],
  nuke: [[18, 84], [18, 16], [82, 84], [82, 16]],
  gunhat: [[50, 12], [14, 84], [86, 84], [50, 12]],
  unicorn: unicornLoopPts(),
  meteor: [[24, 88], [50, 12], [76, 88], [12, 40], [88, 40], [24, 88]],
  blackhole: infinityPts(),
  blizzard: [[10, 82], [30, 16], [50, 68], [70, 16], [90, 82]],
  illusion: sPts(),
  tornado: alphaPts(),
  barrier: [[82, 16], [20, 16], [56, 50], [20, 84], [82, 84]],
  midas: threePts()
};

const BIDIRECTIONAL = new Set(['h', 'v', 'O', 'hourglass', 'fire', 'gunhat', 'blackhole', 'meteor']);
const toPts = (arr) => arr.map(([x, y]) => ({ x, y }));

export class GestureRecognizer {
  constructor() {
    this.custom = this.loadCustom();
    this.rebuild();
  }

  loadCustom() {
    try {
      return JSON.parse(localStorage.getItem('mt_custom_gestures_v1') || '{}');
    } catch {
      return {};
    }
  }

  saveCustom(id, rawPts) {
    const norm = normalize(rawPts);
    this.custom[id] = norm;
    localStorage.setItem('mt_custom_gestures_v1', JSON.stringify(this.custom));
    this.rebuild();
  }

  resetCustom(id = null) {
    if (id) delete this.custom[id];
    else this.custom = {};
    localStorage.setItem('mt_custom_gestures_v1', JSON.stringify(this.custom));
    this.rebuild();
  }

  rebuild() {
    this.templates = [];
    for (const [id, raw] of Object.entries(RAW_TEMPLATES)) {
      if (this.custom[id]) {
        this.templates.push({ id, pts: this.custom[id], custom: true });
      }
      const pts = toPts(raw);
      this.templates.push({ id, pts: normalize(pts), custom: false });
      if (BIDIRECTIONAL.has(id)) {
        this.templates.push({ id, pts: normalize([...pts].reverse()), custom: false });
      }
    }
  }

  recognize(rawPts, allowedSet) {
    if (!rawPts || rawPts.length < 2) return null;
    const len = pathLength(rawPts);
    if (len < 20) return null;

    // Nhận diện cực nhạy cho nét thẳng ngang & dọc
    const first = rawPts[0];
    const last = rawPts[rawPts.length - 1];
    const straightness = dist(first, last) / len;
    if (straightness > 0.9) {
      const dx = Math.abs(last.x - first.x);
      const dy = Math.abs(last.y - first.y);
      if (dx > dy * 2.2 && allowedSet.has('h')) return { id: 'h', score: 0.99 };
      if (dy > dx * 2.2 && allowedSet.has('v')) return { id: 'v', score: 0.99 };
    }

    const candidate = normalize(rawPts);
    let bestDist = Infinity;
    let bestId = null;

    for (const tmpl of this.templates) {
      if (!allowedSet.has(tmpl.id)) continue;
      let d = distAtBestAngle(candidate, tmpl.pts);
      if (tmpl.custom) d *= 0.88; // Ưu tiên nhẹ mẫu người chơi tự dạy
      if (d < bestDist) {
        bestDist = d;
        bestId = tmpl.id;
      }
    }

    const score = 1 - bestDist / 72;
    if (!bestId || score < 0.54) return null;
    return { id: bestId, score };
  }

  getPreviewPoints(id) {
    if (this.custom[id]) {
      return this.custom[id].map((p) => ({ x: 50 + p.x * 0.78, y: 50 + p.y * 0.78 }));
    }
    return toPts(RAW_TEMPLATES[id] || [[15, 50], [85, 50]]);
  }
}

export function drawGesturePreview(canvas, recognizer, id, color = '#64b5f6') {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const pts = recognizer.getPreviewPoints(id);
  if (!pts.length) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 5;
  ctx.lineWidth = Math.max(2, w * 0.08);
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = (p.x / 100) * (w - 8) + 4;
    const y = (p.y / 100) * (h - 8) + 4;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Chấm sáng đánh dấu điểm bắt đầu đặt tay
  const s = pts[0];
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc((s.x / 100) * (w - 8) + 4, (s.y / 100) * (h - 8) + 4, Math.max(2, w * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// BỘ NHẬN DIỆN ĐA NÉT ($P POINT-CLOUD) CHO 5 HÁN TỰ: 火 木 日 王 山
// Không phụ thuộc thứ tự nét viết trước/sau hay chiều vuốt
// ============================================================================
const P_POINTS = 32;

function resampleMultiStroke(strokes, n = P_POINTS) {
  let total = 0;
  for (const s of strokes) total += pathLength(s);
  if (total < 1e-4) {
    const p0 = strokes[0]?.[0] || { x: 0, y: 0 };
    return Array.from({ length: n }, () => ({ x: p0.x, y: p0.y }));
  }
  const I = total / (n - 1);
  let D = 0;
  const out = [];
  for (const rawStroke of strokes) {
    if (!rawStroke || !rawStroke.length) continue;
    const s = rawStroke.map((p) => ({ x: p.x, y: p.y }));
    if (out.length === 0) out.push({ ...s[0] });
    for (let i = 1; i < s.length; i++) {
      const d = dist(s[i - 1], s[i]);
      if (d < 1e-5) continue;
      if (D + d >= I) {
        const t = (I - D) / d;
        const q = {
          x: s[i - 1].x + t * (s[i].x - s[i - 1].x),
          y: s[i - 1].y + t * (s[i].y - s[i - 1].y)
        };
        out.push(q);
        s.splice(i, 0, q);
        D = 0;
      } else {
        D += d;
      }
    }
  }
  const lastStroke = strokes[strokes.length - 1];
  const lastPt = lastStroke[lastStroke.length - 1];
  while (out.length < n) out.push({ x: lastPt.x, y: lastPt.y });
  return out.slice(0, n);
}

function normalizeCloud(strokes) {
  const pts = resampleMultiStroke(strokes, P_POINTS);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const size = Math.max(maxX - minX, maxY - minY, 1);
  const scaled = pts.map((p) => ({ x: (p.x - minX) / size, y: (p.y - minY) / size }));
  const c = centroid(scaled);
  return scaled.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
}

function cloudDistance(pts1, pts2, start) {
  const n = pts1.length;
  const matched = new Uint8Array(n);
  let sum = 0;
  let i = start;
  let count = 0;
  do {
    let minD = Infinity;
    let idx = -1;
    for (let j = 0; j < n; j++) {
      if (!matched[j]) {
        const d = dist(pts1[i], pts2[j]);
        if (d < minD) { minD = d; idx = j; }
      }
    }
    if (idx !== -1) matched[idx] = 1;
    const weight = 1 - count / n;
    sum += weight * minD;
    i = (i + 1) % n;
    count++;
  } while (i !== start);
  return sum;
}

function greedyCloudMatch(pts1, pts2) {
  const n = pts1.length;
  const step = Math.floor(Math.sqrt(n));
  let minD = Infinity;
  for (let i = 0; i < n; i += step) {
    const d1 = cloudDistance(pts1, pts2, i);
    const d2 = cloudDistance(pts2, pts1, i);
    if (d1 < minD) minD = d1;
    if (d2 < minD) minD = d2;
  }
  return minD;
}

// Mỗi chữ gồm 2 biến thể viết tay tự nhiên để tăng độ chính xác trên màn hình cảm ứng
const KANJI_TEMPLATES = {
  fire: [
    // 火 chuẩn 4 nét
    [
      [[22, 34], [18, 52]],
      [[80, 30], [64, 46]],
      [[50, 12], [48, 48], [34, 72], [14, 88]],
      [[50, 48], [66, 70], [86, 88]]
    ],
    // 火 viết nhanh (2 phẩy thẳng hơn)
    [
      [[24, 30], [32, 48]],
      [[76, 30], [66, 48]],
      [[50, 12], [50, 48], [18, 88]],
      [[50, 48], [82, 88]]
    ]
  ],
  wood: [
    // 木 chuẩn 4 nét
    [
      [[16, 36], [84, 36]],
      [[50, 12], [50, 90]],
      [[50, 36], [32, 62], [16, 84]],
      [[50, 36], [68, 62], [84, 84]]
    ],
    // 木 nét ngang hơi thấp
    [
      [[14, 44], [86, 44]],
      [[50, 10], [50, 90]],
      [[50, 44], [18, 86]],
      [[50, 44], [82, 86]]
    ]
  ],
  sun: [
    // 日 khung đứng chuẩn
    [
      [[26, 16], [26, 86]],
      [[26, 16], [74, 16], [74, 86]],
      [[26, 51], [74, 51]],
      [[26, 86], [74, 86]]
    ],
    // 日 khung hơi rộng
    [
      [[20, 20], [20, 82]],
      [[20, 20], [80, 20], [80, 82]],
      [[20, 51], [80, 51]],
      [[20, 82], [80, 82]]
    ]
  ],
  king: [
    // 王 chuẩn 3 ngang + 1 dọc giữa
    [
      [[20, 18], [80, 18]],
      [[26, 50], [74, 50]],
      [[14, 84], [86, 84]],
      [[50, 18], [50, 84]]
    ],
    // 王 3 nét ngang bằng nhau
    [
      [[18, 18], [82, 18]],
      [[18, 50], [82, 50]],
      [[18, 82], [82, 82]],
      [[50, 18], [50, 82]]
    ]
  ],
  mountain: [
    // 山 chuẩn 3 nét
    [
      [[50, 14], [50, 82]],
      [[18, 42], [18, 82], [82, 82]],
      [[82, 42], [82, 86]]
    ],
    // 山 viết gộp chữ U + trục giữa (2 nét)
    [
      [[50, 12], [50, 84]],
      [[16, 36], [16, 84], [84, 84], [84, 36]]
    ]
  ]
};

export class KanjiRecognizer {
  constructor() {
    this.custom = this.loadCustom();
    this.rebuild();
  }

  loadCustom() {
    try {
      return JSON.parse(localStorage.getItem('mt_custom_kanji_v1') || '{}');
    } catch {
      return {};
    }
  }

  saveCustom(id, rawStrokes) {
    const clean = rawStrokes.filter((s) => s && s.length >= 2);
    if (!clean.length) return;
    this.custom[id] = normalizeCloud(clean);
    localStorage.setItem('mt_custom_kanji_v1', JSON.stringify(this.custom));
    this.rebuild();
  }

  resetCustom(id = null) {
    if (id) delete this.custom[id];
    else this.custom = {};
    localStorage.setItem('mt_custom_kanji_v1', JSON.stringify(this.custom));
    this.rebuild();
  }

  rebuild() {
    this.templates = [];
    for (const [id, variants] of Object.entries(KANJI_TEMPLATES)) {
      if (this.custom[id]) {
        this.templates.push({ id, pts: this.custom[id], custom: true });
      }
      for (const variant of variants) {
        const strokes = variant.map((st) => toPts(st));
        this.templates.push({ id, pts: normalizeCloud(strokes), custom: false });
      }
    }
  }

  recognize(rawStrokes, allowedIds) {
    const strokes = (rawStrokes || []).filter((s) => s && s.length >= 2);
    if (strokes.length < 2) return null; // Hán tự tối thiểu 2 nét rời

    let totalLen = 0;
    for (const s of strokes) totalLen += pathLength(s);
    if (totalLen < 45) return null;

    const allowed = new Set(allowedIds);
    const candidate = normalizeCloud(strokes);

    let bestDist = Infinity;
    let bestId = null;
    for (const tmpl of this.templates) {
      if (!allowed.has(tmpl.id)) continue;
      let d = greedyCloudMatch(candidate, tmpl.pts);
      if (tmpl.custom) d *= 0.85;
      if (d < bestDist) {
        bestDist = d;
        bestId = tmpl.id;
      }
    }

    const avgErr = bestDist / ((P_POINTS + 1) / 2);
    const score = Math.max(0, 1 - avgErr / 0.38);
    if (!bestId || score < 0.30) return null;
    return { id: bestId, score };
  }
}
