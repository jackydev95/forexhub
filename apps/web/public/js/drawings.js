// Lop cong cu ve tren Lightweight Charts (canvas rieng phu len khung gia chinh)
// Diem duoc luu theo (thoi gian, gia) nen giu dung vi tri khi doi khung thoi gian.
(function () {
  "use strict";

  const TOOLS = {
    trend:      { n: 2, name: "Trend line" },
    ray:        { n: 2, name: "Ray" },
    extended:   { n: 2, name: "Extended line" },
    arrow:      { n: 2, name: "Arrow" },
    hline:      { n: 1, name: "Horizontal line" },
    hray:       { n: 1, name: "Horizontal ray" },
    vline:      { n: 1, name: "Vertical line" },
    cross:      { n: 1, name: "Cross line" },
    channel:    { n: 3, name: "Parallel channel" },
    fib:        { n: 2, name: "Fib retracement" },
    fibext:     { n: 3, name: "Trend-based fib extension" },
    fibtime:    { n: 2, name: "Fib time zone" },
    rect:       { n: 2, name: "Rectangle" },
    ellipse:    { n: 2, name: "Ellipse" },
    triangle:   { n: 3, name: "Triangle" },
    brush:      { n: 0, name: "Brush" },
    text:       { n: 1, name: "Text" },
    pricelabel: { n: 1, name: "Price label" },
    arrowup:    { n: 1, name: "Arrow mark up" },
    arrowdown:  { n: 1, name: "Arrow mark down" },
    long:       { n: 2, name: "Long position" },
    short:      { n: 2, name: "Short position" },
    pricerange: { n: 2, name: "Price range" },
    daterange:  { n: 2, name: "Date range" },
    measure:    { n: 2, name: "Date and price range" },
    // --- Bo sung theo TradingView
    info:       { n: 2, name: "Info line" },
    angle:      { n: 2, name: "Trend angle" },
    regression: { n: 2, name: "Regression trend" },
    pitchfork:  { n: 3, name: "Pitchfork" },
    schiff:     { n: 3, name: "Schiff pitchfork" },
    modschiff:  { n: 3, name: "Modified Schiff pitchfork" },
    fibchannel: { n: 3, name: "Fib channel" },
    fibfan:     { n: 2, name: "Fib speed resistance fan" },
    fibtimeext: { n: 3, name: "Trend-based fib time" },
    fibcircles: { n: 2, name: "Fib circles" },
    fibspiral:  { n: 2, name: "Fib spiral" },
    fibarcs:    { n: 2, name: "Fib speed resistance arcs" },
    fibwedge:   { n: 3, name: "Fib wedge" },
    pitchfan:   { n: 3, name: "Pitchfan" },
    gannbox:    { n: 2, name: "Gann box" },
    gannsqfixed:{ n: 2, name: "Gann square fixed" },
    gannsq:     { n: 2, name: "Gann square" },
    gannfan:    { n: 2, name: "Gann fan" },
    xabcd:      { n: 5, name: "XABCD pattern" },
    cypher:     { n: 5, name: "Cypher pattern" },
    hs:         { n: 7, name: "Head and shoulders" },
    abcd:       { n: 4, name: "ABCD pattern" },
    tripattern: { n: 4, name: "Triangle pattern" },
    threedrives:{ n: 7, name: "Three drives pattern" },
    ew_impulse: { n: 6, name: "Elliott impulse wave (1·2·3·4·5)" },
    ew_corr:    { n: 4, name: "Elliott correction wave (A·B·C)" },
    ew_tri:     { n: 6, name: "Elliott triangle wave (A·B·C·D·E)" },
    ew_double:  { n: 4, name: "Elliott double combo wave (W·X·Y)" },
    ew_triple:  { n: 6, name: "Elliott triple combo wave (W·X·Y·X·Z)" },
    cyclic:     { n: 2, name: "Cyclic lines" },
    timecycles: { n: 2, name: "Time cycles" },
    sine:       { n: 2, name: "Sine line" },
    sector:     { n: 3, name: "Sector" },
    avwap:      { n: 1, name: "Anchored VWAP" },
    frvp:       { n: 2, name: "Fixed range volume profile" },
    avp:        { n: 1, name: "Anchored volume profile" },
    highlighter:{ n: 0, name: "Highlighter" },
    arrowmarker:{ n: 2, name: "Arrow marker" },
    rotrect:    { n: 3, name: "Rotated rectangle" },
    path:       { n: -1, name: "Path" },
    circle:     { n: 2, name: "Circle" },
    polyline:   { n: -1, name: "Polyline" },
    arc:        { n: 3, name: "Arc" },
    curve:      { n: 3, name: "Curve" },
    dcurve:     { n: 4, name: "Double curve" },
    note:       { n: 1, name: "Note" },
    pricenote:  { n: 2, name: "Price note" },
    pin:        { n: 1, name: "Pin" },
    callout:    { n: 2, name: "Callout" },
    comment:    { n: 1, name: "Comment" },
    signpost:   { n: 1, name: "Signpost" },
    flag:       { n: 1, name: "Flag mark" },
    icon:       { n: 1, name: "Icon" },
    ruler:      { n: 2, name: "Measure" },
    zoom:       { n: 2, name: "Zoom in" }
  };
  // Cong cu can nhap chu khi dat xuong
  const TEXT_TOOLS = ["text", "note", "pin", "callout", "comment", "signpost"];
  // Cong cu co tab "Chu" (cho sua noi dung + kieu chu) - giong TradingView
  const TEXT_STYLE_TOOLS = ["text", "note", "pin", "callout", "comment", "signpost", "pricelabel", "pricenote", "flag"];
  const TEXT_DEFAULT = { text: "Text", note: "Note", pin: "Pin", callout: "Callout", comment: "Comment", signpost: "Signpost" };
  const PATTERN_LABELS = {
    xabcd: ["X", "A", "B", "C", "D"], cypher: ["X", "A", "B", "C", "D"], abcd: ["A", "B", "C", "D"], tripattern: ["A", "B", "C", "D"],
    hs: ["", "Left Shoulder", "", "Head", "", "Right Shoulder", ""], threedrives: ["", "", "1", "", "2", "", "3"],
    ew_impulse: ["(0)", "(1)", "(2)", "(3)", "(4)", "(5)"], ew_corr: ["(0)", "(A)", "(B)", "(C)"], ew_tri: ["(0)", "(A)", "(B)", "(C)", "(D)", "(E)"],
    ew_double: ["(0)", "(W)", "(X)", "(Y)"], ew_triple: ["(0)", "(W)", "(X)", "(Y)", "(X)", "(Z)"]
  };
  const FIB_STD = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618];
  const FIB_EXT = [0, 0.618, 1, 1.618, 2.618];
  const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89];
  const FIB_CLR = ["#787b86", "#f23645", "#ff9800", "#4caf50", "#089981", "#00bcd4", "#787b86", "#2962ff", "#e040fb"];
  const COLORS = ["#2962ff", "#f23645", "#089981", "#ff9800", "#e040fb", "#00bcd4", "#ffeb3b", "#787b86", "#ffffff", "#131722"];
  // Bang mau giong TradingView: hang xam + 10 sac do x 7 do dam
  const PALETTE = ["#ffffff", "#d1d4dc", "#b2b5be", "#9598a1", "#787b86", "#5d606b", "#434651", "#2a2e39", "#131722", "#000000",
    "#f23645", "#ff9800", "#ffeb3b", "#4caf50", "#089981", "#00bcd4", "#2962ff", "#673ab7", "#9c27b0", "#e91e63",
    "#fccbcd", "#ffe0b2", "#fff9c4", "#c8e6c9", "#ace5dc", "#b2ebf2", "#bbd9fb", "#d1c4e9", "#e1bee7", "#f8bbd0",
    "#faa1a4", "#ffcc80", "#fff59d", "#a5d6a7", "#70ccbd", "#80deea", "#90bff9", "#b39ddb", "#ce93d8", "#f48fb1",
    "#f7525f", "#ffb74d", "#fff176", "#81c784", "#42bda8", "#4dd0e1", "#5b9cf6", "#9575cd", "#ba68c8", "#f06292",
    "#b22833", "#f57c00", "#fbc02d", "#388e3c", "#056656", "#0097a7", "#1848cc", "#512da8", "#7b1fa2", "#c2185b",
    "#801922", "#e65100", "#f57f17", "#1b5e20", "#00332a", "#006064", "#0c3299", "#311b92", "#4a148c", "#880e4f"];
  const LINE_STYLES = { solid: null, dashed: [6, 4], dotted: [2, 3] };
  // Hinh co vung to nen (cho doi mau nen / tat nen)
  const FILL_TOOLS = ["rect", "rotrect", "ellipse", "circle", "triangle", "arc", "path", "polyline", "channel", "pricerange", "daterange", "measure", "highlighter"];
  const UP = "#089981", DOWN = "#f23645";

  function rgba(hex, a) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function distSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function inPoly(x, y, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function fmtDur(sec) {
    sec = Math.abs(sec);
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  }

  function create(opt) {
    const { chart, wrap, canvas, bar } = opt;
    const ctx = canvas.getContext("2d");
    const S = {
      list: [], tool: null, pending: null, mouse: null, sel: null, drag: null,
      magnet: false, stay: false, locked: false, hidden: false, undo: [], redo: [],
      dirty: true, sig: "", block: false
    };
    const series = () => opt.getSeries();
    const bars = () => opt.getBars();
    const ts = chart.timeScale();

    // ---------------- Toa do ----------------
    function timeToLogical(t) {
      const b = bars(), n = b.length, tf = opt.tfSec();
      if (!n) return null;
      if (t >= b[n - 1].time) return n - 1 + (t - b[n - 1].time) / tf;
      if (t <= b[0].time) return (t - b[0].time) / tf;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].time <= t) lo = m; else hi = m; }
      return lo + (t - b[lo].time) / (b[hi].time - b[lo].time);
    }
    function logicalToTime(l) {
      const b = bars(), n = b.length, tf = opt.tfSec();
      if (!n) return 0;
      if (l >= n - 1) return Math.round(b[n - 1].time + (l - (n - 1)) * tf);
      if (l <= 0) return Math.round(b[0].time + l * tf);
      const i = Math.floor(l), f = l - i;
      return Math.round(b[i].time + f * (b[i + 1].time - b[i].time));
    }
    function xy(pt) {
      const l = timeToLogical(pt.t), s = series();
      if (l == null || !s) return null;
      const x = ts.logicalToCoordinate(l), y = s.priceToCoordinate(pt.p);
      return x == null || y == null ? null : [x, y];
    }
    const xOf = (t) => { const l = timeToLogical(t); return l == null ? null : ts.logicalToCoordinate(l); };
    const yOf = (p) => { const s = series(); return s ? s.priceToCoordinate(p) : null; };
    function fromXY(x, y) {
      const l = ts.coordinateToLogical(x), s = series();
      if (l == null || !s) return null;
      const p = s.coordinateToPrice(y);
      return p == null ? null : { t: logicalToTime(l), p, l };
    }
    function paneSize() {
      const w = ts.width();
      let h = wrap.clientHeight - ts.height();
      try { const p = chart.panes(); if (p && p[0] && p[0].getHeight) h = p[0].getHeight(); } catch (e) {}
      return [w, h];
    }
    function snap(pt, x, y) {
      if (!S.magnet) return pt;
      const b = bars(), i = Math.round(pt.l != null ? pt.l : timeToLogical(pt.t));
      if (i < 0 || i >= b.length) return pt;
      let best = null, bd = S.magnetStrong ? Infinity : 30; // weak: chi bam khi gan, strong: luon bam
      for (const v of [b[i].open, b[i].high, b[i].low, b[i].close]) {
        const yy = yOf(v);
        if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = v; }
      }
      return best == null ? pt : { t: b[i].time, p: best, l: i };
    }
    const fmtP = (p) => opt.fmt(p);

    // ---------------- Hinh hoc tung loai ----------------
    // Tra ve { lines, fills, ellipses, texts, handles, hit: { segs, areas, ellipses } }
    function build(d, cur) {
      const g = { lines: [], fills: [], ellipses: [], texts: [], handles: [], segs: [], areas: [], ells: [] };
      const pts = cur ? d.pts.concat([cur]) : d.pts;
      const P = pts.map(xy);
      if (P.some((p) => p == null)) return g;
      const [W, H] = paneSize();
      const c = d.style.color, w = d.style.width;
      const dashOf = LINE_STYLES[d.style.ls] || null; // kieu net: lien / dut / cham (giong TradingView)
      const line = (x1, y1, x2, y2, o) => { g.lines.push([x1, y1, x2, y2, Object.assign({ c, w, dash: dashOf }, o || {})]); g.segs.push([x1, y1, x2, y2]); };
      const text = (x, y, s, o) => g.texts.push(Object.assign({ x, y, s, c, align: "left", base: "middle", size: 11 }, o || {}));
      const far = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [b[0] + dx / L * 1e4, b[1] + dy / L * 1e4]; };
      P.forEach((p, i) => g.handles.push({ x: p[0], y: p[1], i }));
      const [a, b] = P;
      // Tien ich hinh hoc
      const poly = (pts, closed, o) => { for (let i = 1; i < pts.length; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o); if (closed && pts.length > 2) line(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], o); };
      const ray = (p, q, o) => { const f = far(p, q); line(p[0], p[1], f[0], f[1], o); };
      const arcPts = (cx, cy, r, a0, a1, n) => { const out = []; n = n || 48; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return out; };
      const bez = (p0, p1, p2, p3) => { const out = []; for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t;
        out.push(p3 ? [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]
                    : [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); } return out; };
      const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
      const fill = (pts, col, area) => g.fills.push({ pts, c: col, area: area !== false });
      const ptsData = cur ? d.pts.concat([cur]) : d.pts;
      const label = (p, s, i) => { // nhan dinh/day: dat phia tren neu la dinh
        const prev = P[i - 1], next = P[i + 1];
        const top = (prev ? p[1] <= prev[1] : true) && (next ? p[1] <= next[1] : true) || (!prev && next && p[1] < next[1]) || (!next && prev && p[1] < prev[1]);
        text(p[0], p[1] + (top ? -14 : 14), s, { align: "center", box: c, c: "#fff", size: 11 });
      };
      const bars_ = bars();
      const barIdx = (t) => Math.max(0, Math.min(bars_.length - 1, Math.round(timeToLogical(t))));

      switch (d.type) {
        case "trend": if (b) line(a[0], a[1], b[0], b[1]); break;
        case "ray": if (b) { const f = far(a, b); line(a[0], a[1], f[0], f[1]); } break;
        case "extended": if (b) { const f1 = far(a, b), f2 = far(b, a); line(f2[0], f2[1], f1[0], f1[1]); } break;
        case "arrow":
          if (b) {
            line(a[0], a[1], b[0], b[1]);
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 10 + w * 2;
            g.fills.push({ pts: [[b[0], b[1]], [b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)], [b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)]], c });
          }
          break;
        case "hline": line(0, a[1], W, a[1]); g.handles[0].x = W / 2; text(W - 6, a[1] - 9, fmtP(d.pts[0].p), { align: "right" }); break;
        case "hray": line(a[0], a[1], W, a[1]); text(W - 6, a[1] - 9, fmtP(d.pts[0].p), { align: "right" }); break;
        case "vline": line(a[0], 0, a[0], H); g.handles[0].y = H / 2; break;
        case "cross": line(0, a[1], W, a[1]); line(a[0], 0, a[0], H); break;
        case "channel": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1]);
          const cpt = P[2];
          if (cpt) {
            const k = b[0] === a[0] ? 0 : (cpt[0] - a[0]) / (b[0] - a[0]);
            const dy = cpt[1] - (a[1] + k * (b[1] - a[1]));
            line(a[0], a[1] + dy, b[0], b[1] + dy);
            line(a[0], a[1] + dy / 2, b[0], b[1] + dy / 2, { dash: [6, 4], w: 1 });
            g.fills.push({ pts: [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] + dy], [a[0], a[1] + dy]], c: rgba(c, 0.12), area: true });
            g.handles[2].y = cpt[1];
          }
          break;
        }
        case "fib": {
          if (!b) break;
          const x1 = Math.min(a[0], b[0]), x2 = Math.max(a[0], b[0]);
          const p1 = d.pts[0].p, p2 = (cur || d.pts[1]).p;
          let prevY = null;
          FIB.forEach((lv, i) => {
            const pr = p2 + (p1 - p2) * lv, y = yOf(pr);
            if (y == null) return;
            const col = FIB_CLR[i % FIB_CLR.length];
            if (prevY != null) g.fills.push({ pts: [[x1, prevY], [x2, prevY], [x2, y], [x1, y]], c: rgba(col, 0.08) });
            line(x1, y, x2, y, { c: col, w: 1 });
            text(x1 - 4, y, `${lv} (${fmtP(pr)})`, { c: col, align: "right" });
            prevY = y;
          });
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          break;
        }
        case "fibext": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          const cp = P[2];
          if (!cp) break;
          line(b[0], b[1], cp[0], cp[1], { dash: [4, 4], w: 1, c: "#787b86" });
          const move = d.pts[1].p - d.pts[0].p, base = (cur && d.pts.length === 2 ? cur : d.pts[2]).p;
          const x1 = Math.min(b[0], cp[0]), x2 = Math.max(cp[0] + Math.abs(b[0] - a[0]), x1 + 60);
          FIB_EXT.forEach((lv, i) => {
            const pr = base + move * lv, y = yOf(pr);
            if (y == null) return;
            const col = FIB_CLR[(i * 2) % FIB_CLR.length];
            line(x1, y, x2, y, { c: col, w: 1 });
            text(x1 - 4, y, `${lv} (${fmtP(pr)})`, { c: col, align: "right" });
          });
          break;
        }
        case "fibtime": {
          if (!b) break;
          const l1 = timeToLogical(d.pts[0].t), l2 = timeToLogical((cur || d.pts[1]).t);
          FIB_TIME.forEach((k, i) => {
            const x = ts.logicalToCoordinate(l1 + k * (l2 - l1));
            if (x == null) return;
            const col = FIB_CLR[i % FIB_CLR.length];
            line(x, 0, x, H, { c: col, w: 1 });
            text(x + 3, H - 10, String(k), { c: col });
          });
          break;
        }
        case "rect":
          if (!b) break;
          g.fills.push({ pts: [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], c: rgba(c, 0.15), area: true });
          line(a[0], a[1], b[0], a[1]); line(b[0], a[1], b[0], b[1]); line(b[0], b[1], a[0], b[1]); line(a[0], b[1], a[0], a[1]);
          g.handles.push({ x: b[0], y: a[1], i: "rx" }, { x: a[0], y: b[1], i: "ry" });
          break;
        case "ellipse":
          if (!b) break;
          g.ellipses.push({ cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(b[0] - a[0]) / 2, ry: Math.abs(b[1] - a[1]) / 2, c, fill: rgba(c, 0.15), w });
          break;
        case "triangle":
          if (P.length === 2) line(a[0], a[1], b[0], b[1]);
          if (P.length === 3) {
            g.fills.push({ pts: P, c: rgba(c, 0.15), area: true });
            line(P[0][0], P[0][1], P[1][0], P[1][1]); line(P[1][0], P[1][1], P[2][0], P[2][1]); line(P[2][0], P[2][1], P[0][0], P[0][1]);
          }
          break;
        case "brush":
          for (let i = 1; i < P.length; i++) line(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
          g.handles = [];
          break;
        case "text": {
          const size = d.size || 14;
          text(a[0], a[1], d.text || "Text", { size, base: "bottom", bold: true, hitBox: true });
          break;
        }
        case "pricelabel": {
          const s = fmtP(d.pts[0].p);
          text(a[0] + 10, a[1] - 14, s, { box: c, c: "#ffffff", size: 12, hitBox: true });
          line(a[0], a[1], a[0] + 10, a[1] - 8, { w: 1 });
          break;
        }
        case "arrowup":
          g.fills.push({ pts: [[a[0], a[1]], [a[0] - 8, a[1] + 14], [a[0] + 8, a[1] + 14]], c: UP, area: true });
          break;
        case "arrowdown":
          g.fills.push({ pts: [[a[0], a[1]], [a[0] - 8, a[1] - 14], [a[0] + 8, a[1] - 14]], c: DOWN, area: true });
          break;
        case "long":
        case "short": {
          if (!b) break;
          const entry = d.pts[0].p, stopPt = cur || d.pts[1];
          let stop = stopPt.p;
          const isLong = d.type === "long";
          if (cur && ((isLong && stop > entry) || (!isLong && stop < entry))) stop = entry - (stop - entry);
          const target = d.target != null && !cur ? d.target : entry + (entry - stop) * 2;
          const x1 = a[0], x2 = Math.max(b[0], a[0] + 40);
          const yE = a[1], yS = yOf(stop), yT = yOf(target);
          if (yS == null || yT == null) break;
          g.fills.push({ pts: [[x1, yE], [x2, yE], [x2, yT], [x1, yT]], c: "rgba(8,153,129,0.22)", area: true });
          g.fills.push({ pts: [[x1, yE], [x2, yE], [x2, yS], [x1, yS]], c: "rgba(242,54,69,0.22)", area: true });
          line(x1, yE, x2, yE, { c: "#787b86", w: 1 });
          const rr = Math.abs(target - entry) / (Math.abs(entry - stop) || 1);
          const pct = (v) => ((v - entry) / entry * 100).toFixed(2);
          const cx = (x1 + x2) / 2;
          text(cx, yT + (yT < yE ? -10 : 10), `Target: ${fmtP(target)} (${pct(target)}%)`, { align: "center", box: UP, c: "#fff" });
          text(cx, yS + (yS > yE ? 10 : -10), `Stop: ${fmtP(stop)} (${pct(stop)}%)`, { align: "center", box: DOWN, c: "#fff" });
          text(cx, yE + (isLong ? 10 : -10), `${isLong ? "Long" : "Short"} ${fmtP(entry)} · R:R ${rr.toFixed(2)}`, { align: "center", box: "#787b86", c: "#fff" });
          g.handles = [{ x: x1, y: yE, i: "entry" }, { x: x1, y: yS, i: "stop" }, { x: x1, y: yT, i: "target" }, { x: x2, y: yE, i: "edge" }];
          break;
        }
        case "pricerange":
        case "daterange":
        case "measure": {
          if (!b) break;
          const p1 = d.pts[0].p, p2 = (cur || d.pts[1]).p, t1 = d.pts[0].t, t2 = (cur || d.pts[1]).t;
          const up = p2 >= p1, col = d.type === "daterange" ? "#2962ff" : up ? "#2962ff" : DOWN;
          const xa = Math.min(a[0], b[0]), xb = Math.max(a[0], b[0]), ya = Math.min(a[1], b[1]), yb = Math.max(a[1], b[1]);
          g.fills.push({ pts: [[xa, ya], [xb, ya], [xb, yb], [xa, yb]], c: rgba(col, 0.15), area: true });
          const nb = Math.round(timeToLogical(t2) - timeToLogical(t1));
          const dp = p2 - p1, pc = (dp / p1 * 100).toFixed(2);
          const lines = [];
          if (d.type !== "daterange") {
            line(xa, a[1], xb, a[1], { c: col, w: 1 }); line(xa, b[1], xb, b[1], { c: col, w: 1 });
            line((xa + xb) / 2, a[1], (xa + xb) / 2, b[1], { c: col, w: 1 });
            lines.push(`${dp >= 0 ? "+" : ""}${fmtP(dp)} (${pc}%)`);
          }
          if (d.type !== "pricerange") {
            line(a[0], ya, a[0], yb, { c: col, w: 1 }); line(b[0], ya, b[0], yb, { c: col, w: 1 });
            line(a[0], (ya + yb) / 2, b[0], (ya + yb) / 2, { c: col, w: 1 });
            lines.push(`${nb} nến, ${fmtDur(t2 - t1)}`);
          }
          text((xa + xb) / 2, up ? ya - 14 : yb + 14, lines.join("   "), { align: "center", box: col, c: "#fff" });
          break;
        }

        // ================= Lines =================
        case "info":
        case "angle": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1]);
          const deg = Math.atan2(a[1] - b[1], b[0] - a[0]) * 180 / Math.PI;
          if (d.type === "angle") {
            line(a[0], a[1], a[0] + 50, a[1], { dash: [3, 3], w: 1 });
            poly(arcPts(a[0], a[1], 30, 0, -deg * Math.PI / 180, 20), false, { w: 1 });
            text(a[0] + 36, a[1] - 10, deg.toFixed(1) + "°", { c });
          } else {
            const p1 = ptsData[0].p, p2 = ptsData[1].p, t1 = ptsData[0].t, t2 = ptsData[1].t;
            const nb = Math.round(timeToLogical(t2) - timeToLogical(t1));
            text(b[0] + 8, b[1], `${p2 - p1 >= 0 ? "+" : ""}${fmtP(p2 - p1)} (${((p2 - p1) / p1 * 100).toFixed(2)}%)  ${nb} nến, ${fmtDur(t2 - t1)}  ${deg.toFixed(1)}°`, { box: c, c: "#fff" });
          }
          break;
        }
        case "regression": {
          if (!b) break;
          const i1 = barIdx(Math.min(ptsData[0].t, ptsData[1].t)), i2 = barIdx(Math.max(ptsData[0].t, ptsData[1].t)), n = i2 - i1 + 1;
          if (n < 2) { line(a[0], a[1], b[0], b[1]); break; }
          let sx = 0, sy = 0, sxy = 0, sxx = 0;
          for (let j = 0; j < n; j++) { const y = bars_[i1 + j].close; sx += j; sy += y; sxy += j * y; sxx += j * j; }
          const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx), icp = (sy - slope * sx) / n;
          let dv = 0;
          for (let j = 0; j < n; j++) dv += (bars_[i1 + j].close - (icp + slope * j)) ** 2;
          const sd = Math.sqrt(dv / n) * 2, X1 = ts.logicalToCoordinate(i1), X2 = ts.logicalToCoordinate(i2);
          const yy = (v) => yOf(v);
          if (X1 == null || X2 == null) break;
          const m1 = icp, m2 = icp + slope * (n - 1);
          [[0, c, 2], [sd, rgba(c, 0.8), 1], [-sd, rgba(c, 0.8), 1]].forEach(([o, col, ww]) => { const y1 = yy(m1 + o), y2 = yy(m2 + o); if (y1 != null && y2 != null) line(X1, y1, X2, y2, { c: col, w: ww, dash: o ? [5, 4] : null }); });
          const u1 = yy(m1 + sd), u2 = yy(m2 + sd), l1 = yy(m1 - sd), l2 = yy(m2 - sd);
          if ([u1, u2, l1, l2].every((v) => v != null)) fill([[X1, u1], [X2, u2], [X2, l2], [X1, l1]], rgba(c, 0.08));
          break;
        }
        case "pitchfork":
        case "schiff":
        case "modschiff": {
          if (!b) break;
          const cc = P[2];
          if (!cc) { line(a[0], a[1], b[0], b[1]); break; }
          const s = d.type === "schiff" ? [a[0], (a[1] + b[1]) / 2] : d.type === "modschiff" ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a;
          const m = [(b[0] + cc[0]) / 2, (b[1] + cc[1]) / 2], dx = m[0] - s[0], dy = m[1] - s[1];
          ray(s, m);
          ray(b, [b[0] + dx, b[1] + dy]);
          ray(cc, [cc[0] + dx, cc[1] + dy]);
          line(b[0], b[1], cc[0], cc[1], { w: 1 });
          if (s !== a) line(a[0], a[1], s[0], s[1], { w: 1, dash: [4, 4] });
          const L = 3000 / (Math.hypot(dx, dy) || 1);
          fill([b, [b[0] + dx * L, b[1] + dy * L], [cc[0] + dx * L, cc[1] + dy * L], cc], rgba(c, 0.07));
          break;
        }

        // ================= Fibonacci / Gann =================
        case "fibchannel": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1], { c: "#787b86", w: 1 });
          const cc = P[2];
          if (!cc) break;
          const k = b[0] === a[0] ? 0 : (cc[0] - a[0]) / (b[0] - a[0]);
          const off = cc[1] - (a[1] + k * (b[1] - a[1]));
          [0].concat(FIB_STD, [1.618]).forEach((lv, i) => {
            const col = FIB_CLR[i % FIB_CLR.length], o = off * lv;
            line(a[0], a[1] + o, b[0], b[1] + o, { c: col, w: 1 });
            text(Math.max(a[0], b[0]) + 4, (a[0] > b[0] ? a[1] : b[1]) + o, String(lv), { c: col });
          });
          fill([a, b, [b[0], b[1] + off], [a[0], a[1] + off]], rgba("#2962ff", 0.05));
          break;
        }
        case "fibfan": {
          if (!b) break;
          const dx = b[0] - a[0], dy = b[1] - a[1];
          [0.25, 0.382, 0.5, 0.618, 0.75, 1].forEach((lv, i) => {
            const col = FIB_CLR[(i + 1) % FIB_CLR.length];
            ray(a, [b[0], a[1] + dy * lv], { c: col, w: 1 });
            if (lv < 1) ray(a, [a[0] + dx * lv, b[1]], { c: col, w: 1 });
            line(a[0], a[1] + dy * lv, b[0], a[1] + dy * lv, { c: rgba(col, 0.5), w: 1, dash: [2, 3] });
            line(a[0] + dx * lv, a[1], a[0] + dx * lv, b[1], { c: rgba(col, 0.5), w: 1, dash: [2, 3] });
          });
          break;
        }
        case "fibtimeext": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          const cc = P[2];
          if (!cc) break;
          line(b[0], b[1], cc[0], cc[1], { dash: [4, 4], w: 1, c: "#787b86" });
          const l1 = timeToLogical(ptsData[0].t), l2 = timeToLogical(ptsData[1].t), l3 = timeToLogical(ptsData[2].t);
          [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.382, 2.618, 3].forEach((lv, i) => {
            const x = ts.logicalToCoordinate(l3 + (l2 - l1) * lv);
            if (x == null) return;
            const col = FIB_CLR[i % FIB_CLR.length];
            line(x, 0, x, H, { c: col, w: 1 });
            text(x + 3, 12, String(lv), { c: col });
          });
          break;
        }
        case "fibcircles": {
          if (!b) break;
          const r = dist(a, b);
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          FIB_STD.concat([1.618]).forEach((lv, i) => poly(arcPts(a[0], a[1], r * lv, 0, Math.PI * 2, 64), false, { c: FIB_CLR[(i + 1) % FIB_CLR.length], w: 1 }));
          break;
        }
        case "fibspiral": {
          if (!b) break;
          const r0 = dist(a, b), th0 = Math.atan2(b[1] - a[1], b[0] - a[0]), phi = 1.6180339887, pts = [];
          for (let t = -6 * Math.PI; t <= 1.5 * Math.PI; t += Math.PI / 24) {
            const r = r0 * Math.pow(phi, t / (Math.PI / 2));
            pts.push([a[0] + r * Math.cos(th0 + t), a[1] + r * Math.sin(th0 + t)]);
          }
          poly(pts, false);
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          break;
        }
        case "fibarcs": {
          if (!b) break;
          const r = dist(a, b), th = Math.atan2(a[1] - b[1], a[0] - b[0]);
          line(a[0], a[1], b[0], b[1], { dash: [4, 4], w: 1, c: "#787b86" });
          FIB_STD.forEach((lv, i) => {
            const col = FIB_CLR[(i + 1) % FIB_CLR.length];
            poly(arcPts(b[0], b[1], r * lv, th - Math.PI / 2, th + Math.PI / 2, 40), false, { c: col, w: 1 });
            text(b[0] + r * lv * Math.cos(th), b[1] + r * lv * Math.sin(th), String(lv), { c: col, align: "center" });
          });
          break;
        }
        case "fibwedge": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1]);
          const cc = P[2];
          if (!cc) break;
          line(a[0], a[1], cc[0], cc[1]);
          const R = dist(a, b), t1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
          let t2 = Math.atan2(cc[1] - a[1], cc[0] - a[0]);
          if (t2 - t1 > Math.PI) t2 -= 2 * Math.PI; else if (t1 - t2 > Math.PI) t2 += 2 * Math.PI;
          FIB_STD.forEach((lv, i) => poly(arcPts(a[0], a[1], R * lv, t1, t2, 30), false, { c: FIB_CLR[(i + 1) % FIB_CLR.length], w: 1 }));
          fill([a].concat(arcPts(a[0], a[1], R, t1, t2, 30)), rgba(c, 0.08));
          break;
        }
        case "pitchfan": {
          if (!b) break;
          const cc = P[2];
          if (!cc) { line(a[0], a[1], b[0], b[1]); break; }
          line(b[0], b[1], cc[0], cc[1], { w: 1 });
          [0, 0.382, 0.5, 0.618, 1].forEach((lv, i) => ray(a, [b[0] + (cc[0] - b[0]) * lv, b[1] + (cc[1] - b[1]) * lv], { c: FIB_CLR[(i * 2) % FIB_CLR.length], w: 1 }));
          break;
        }
        case "gannbox": {
          if (!b) break;
          const lv = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
          lv.forEach((k, i) => {
            const col = FIB_CLR[i % FIB_CLR.length];
            const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
            line(x, a[1], x, b[1], { c: col, w: 1 });
            line(a[0], y, b[0], y, { c: col, w: 1 });
            text(x, Math.max(a[1], b[1]) + 10, String(k), { c: col, align: "center", size: 10 });
          });
          line(a[0], a[1], b[0], b[1], { w: 1 }); line(a[0], b[1], b[0], a[1], { w: 1 });
          fill([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], rgba(c, 0.06));
          break;
        }
        case "gannsq":
        case "gannsqfixed": {
          if (!b) break;
          let bx = b[0], by = b[1];
          if (d.type === "gannsqfixed") { const s = Math.max(Math.abs(b[0] - a[0]), 10); bx = a[0] + Math.sign(b[0] - a[0] || 1) * s; by = a[1] + Math.sign(b[1] - a[1] || 1) * s; g.handles[1].x = bx; g.handles[1].y = by; }
          for (let k = 0; k <= 4; k++) {
            const x = a[0] + (bx - a[0]) * k / 4, y = a[1] + (by - a[1]) * k / 4;
            line(x, a[1], x, by, { w: 1, c: rgba(c, k % 4 ? 0.5 : 1) });
            line(a[0], y, bx, y, { w: 1, c: rgba(c, k % 4 ? 0.5 : 1) });
          }
          line(a[0], a[1], bx, by, { w: 1 }); line(a[0], by, bx, a[1], { w: 1 });
          [[a[0], (a[1] + by) / 2], [(a[0] + bx) / 2, a[1]]].forEach((q) => { line(q[0], q[1], bx, by, { w: 1, dash: [4, 3] }); });
          poly(arcPts(a[0], a[1], Math.abs(bx - a[0]), 0, Math.PI * 2, 64).filter((p) => (p[0] - a[0]) * (bx - a[0]) >= 0 && (p[1] - a[1]) * (by - a[1]) >= 0), false, { w: 1, c: rgba(c, 0.7) });
          break;
        }
        case "gannfan": {
          if (!b) break;
          const dx = b[0] - a[0], dy = b[1] - a[1];
          [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]].forEach(([tx, py], i) => {
            // Tia qua diem (tx don vi thoi gian, py don vi gia); 1/1 di qua diem thu 2
            const col = FIB_CLR[i % FIB_CLR.length];
            ray(a, [a[0] + dx * tx, a[1] + dy * py], { c: col, w: tx === 1 && py === 1 ? 2 : 1 });
            text(a[0] + dx * tx, a[1] + dy * py, `${py}/${tx}`, { c: col, size: 10 });
          });
          break;
        }

        // ================= Patterns / Elliott =================
        case "xabcd": case "cypher": case "abcd": case "tripattern": case "hs": case "threedrives":
        case "ew_impulse": case "ew_corr": case "ew_tri": case "ew_double": case "ew_triple": {
          const labels = PATTERN_LABELS[d.type];
          const isEW = d.type.startsWith("ew_");
          if ((d.type === "xabcd" || d.type === "cypher") && P.length >= 3) fill([P[0], P[1], P[2]], rgba(c, 0.15));
          if ((d.type === "xabcd" || d.type === "cypher") && P.length >= 5) fill([P[2], P[3], P[4]], rgba(c, 0.15));
          poly(P, false);
          const pp = ptsData.map((x) => x.p), rat = (i, j, k, l) => Math.abs(pp[k] - pp[l]) / (Math.abs(pp[i] - pp[j]) || 1);
          const rline = (i, j, v) => { if (!P[j]) return; line(P[i][0], P[i][1], P[j][0], P[j][1], { dash: [4, 4], w: 1 }); text((P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2, v.toFixed(3), { align: "center", box: rgba(c, 0.85), c: "#fff", size: 10 }); };
          if (d.type === "xabcd" || d.type === "cypher") {
            if (P[2]) rline(0, 2, rat(0, 1, 1, 2));
            if (P[3]) rline(1, 3, rat(1, 2, 2, 3));
            if (P[4]) { rline(2, 4, rat(2, 3, 3, 4)); rline(0, 4, rat(0, 1, 1, 4)); }
          }
          if (d.type === "abcd") { if (P[2]) rline(0, 2, rat(0, 1, 1, 2)); if (P[3]) rline(1, 3, rat(1, 2, 2, 3)); }
          if (d.type === "tripattern" && P[3]) { ray(P[0], P[2], { w: 1, dash: [4, 4] }); ray(P[1], P[3], { w: 1, dash: [4, 4] }); }
          if (d.type === "hs" && P[4]) { ray(P[2], P[4], { w: 1, dash: [4, 4] }); const f = far(P[4], P[2]); line(P[2][0], P[2][1], f[0], f[1], { w: 1, dash: [4, 4] }); }
          P.forEach((p, i) => { if (labels[i] && (!isEW || i > 0)) label(p, labels[i], i); });
          break;
        }
        case "cyclic": {
          if (!b) break;
          const dx = Math.abs(b[0] - a[0]);
          if (dx < 3) break;
          for (let x = a[0], k = 0; x <= W && k < 400; x += dx, k++) line(x, 0, x, H, { w: 1 });
          break;
        }
        case "timecycles": {
          if (!b) break;
          const dx = Math.abs(b[0] - a[0]);
          if (dx < 3) break;
          const up = b[1] <= a[1] ? -1 : 1, rx = dx / 2;
          for (let x = Math.min(a[0], b[0]), k = 0; x <= W && k < 300; x += dx, k++) {
            const pts = [];
            for (let i = 0; i <= 24; i++) { const t = Math.PI * i / 24; pts.push([x + rx - rx * Math.cos(t), a[1] + up * Math.abs(b[1] - a[1]) * Math.sin(t)]); }
            poly(pts, false, { w: 1 });
          }
          line(Math.min(a[0], b[0]), a[1], W, a[1], { w: 1, dash: [3, 3] });
          break;
        }
        case "sine": {
          if (!b) break;
          const dx = b[0] - a[0];
          if (Math.abs(dx) < 3) break;
          const pts = [];
          for (let x = a[0]; dx > 0 ? x <= W : x >= 0; x += dx / 16) pts.push([x, a[1] + (b[1] - a[1]) * (1 - Math.cos(Math.PI * (x - a[0]) / dx)) / 2]);
          poly(pts, false);
          break;
        }

        // ================= Forecasting / Volume =================
        case "sector": {
          if (!b) break;
          const cc = P[2];
          line(a[0], a[1], b[0], b[1]);
          if (!cc) break;
          const R = dist(a, b), t1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
          let t2 = Math.atan2(cc[1] - a[1], cc[0] - a[0]);
          if (t2 - t1 > Math.PI) t2 -= 2 * Math.PI; else if (t1 - t2 > Math.PI) t2 += 2 * Math.PI;
          const arc = arcPts(a[0], a[1], R, t1, t2, 30);
          poly([a].concat(arc).concat([a]), false);
          fill([a].concat(arc), rgba(c, 0.15));
          g.handles[2].x = a[0] + R * Math.cos(t2); g.handles[2].y = a[1] + R * Math.sin(t2);
          break;
        }
        case "avwap": {
          const i0 = barIdx(ptsData[0].t);
          let pv = 0, vv = 0;
          const pts = [];
          for (let i = i0; i < bars_.length; i++) {
            const x = ts.logicalToCoordinate(i), tp = (bars_[i].high + bars_[i].low + bars_[i].close) / 3;
            pv += tp * bars_[i].volume; vv += bars_[i].volume;
            const y = yOf(vv ? pv / vv : tp);
            if (x != null && y != null) pts.push([x, y]);
          }
          poly(pts, false);
          g.handles[0] = { x: pts.length ? pts[0][0] : a[0], y: pts.length ? pts[0][1] : a[1], i: 0 };
          if (pts.length) text(pts[pts.length - 1][0] + 4, pts[pts.length - 1][1], "VWAP", { c, size: 10 });
          break;
        }
        case "frvp":
        case "avp": {
          if (d.type === "frvp" && !b) break;
          const i1 = barIdx(d.type === "avp" ? ptsData[0].t : Math.min(ptsData[0].t, ptsData[1].t));
          const i2 = d.type === "avp" ? bars_.length - 1 : barIdx(Math.max(ptsData[0].t, ptsData[1].t));
          if (i2 < i1) break;
          let hi = -Infinity, lo = Infinity;
          for (let i = i1; i <= i2; i++) { hi = Math.max(hi, bars_[i].high); lo = Math.min(lo, bars_[i].low); }
          const rows = 24, step = (hi - lo) / rows || 1, upV = new Array(rows).fill(0), dnV = new Array(rows).fill(0);
          for (let i = i1; i <= i2; i++) {
            const bb = bars_[i], r0 = Math.max(0, Math.floor((bb.low - lo) / step)), r1 = Math.min(rows - 1, Math.floor((bb.high - lo) / step)), share = bb.volume / (r1 - r0 + 1);
            for (let r = r0; r <= r1; r++) (bb.close >= bb.open ? upV : dnV)[r] += share;
          }
          const X1 = ts.logicalToCoordinate(i1), X2 = ts.logicalToCoordinate(i2);
          if (X1 == null || X2 == null) break;
          const tot = upV.map((v, i) => v + dnV[i]), mx = Math.max(...tot) || 1, poc = tot.indexOf(Math.max(...tot));
          const width = Math.max(40, (X2 - X1) * 0.35);
          for (let r = 0; r < rows; r++) {
            const yA = yOf(lo + r * step), yB = yOf(lo + (r + 1) * step);
            if (yA == null || yB == null) continue;
            const wU = width * upV[r] / mx, wD = width * dnV[r] / mx, t = Math.min(yA, yB) + 1, hh = Math.abs(yB - yA) - 1;
            fill([[X1, t], [X1 + wU, t], [X1 + wU, t + hh], [X1, t + hh]], "rgba(8,153,129,0.45)", false);
            fill([[X1 + wU, t], [X1 + wU + wD, t], [X1 + wU + wD, t + hh], [X1 + wU, t + hh]], "rgba(242,54,69,0.45)", false);
          }
          const yp = yOf(lo + (poc + 0.5) * step);
          if (yp != null) { line(X1, yp, X2, yp, { c: "#ff9800", w: 2 }); text(X2 + 4, yp, "POC " + fmtP(lo + (poc + 0.5) * step), { c: "#ff9800", size: 10 }); }
          const yh = yOf(hi), yl = yOf(lo);
          if (yh != null && yl != null) fill([[X1, yh], [X2, yh], [X2, yl], [X1, yl]], rgba("#2962ff", 0.05));
          break;
        }

        // ================= Shapes =================
        case "highlighter":
          for (let i = 1; i < P.length; i++) line(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], { c: rgba(c, 0.35), w: 14 });
          g.handles = [];
          break;
        case "arrowmarker": {
          if (!b) break;
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = dist(a, b), hw = 5 + w * 1.5, hl = Math.min(L * 0.4, 18 + w * 3);
          const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, bx = b[0] - ux * hl, by = b[1] - uy * hl;
          const pts = [[a[0] + nx * hw / 2, a[1] + ny * hw / 2], [bx + nx * hw / 2, by + ny * hw / 2], [bx + nx * hw * 1.6, by + ny * hw * 1.6], [b[0], b[1]],
                       [bx - nx * hw * 1.6, by - ny * hw * 1.6], [bx - nx * hw / 2, by - ny * hw / 2], [a[0] - nx * hw / 2, a[1] - ny * hw / 2]];
          fill(pts, c);
          break;
        }
        case "rotrect": {
          if (!b) break;
          const cc = P[2];
          if (!cc) { line(a[0], a[1], b[0], b[1]); break; }
          const ux = b[0] - a[0], uy = b[1] - a[1], L = Math.hypot(ux, uy) || 1, nx = -uy / L, ny = ux / L;
          const h = (cc[0] - a[0]) * nx + (cc[1] - a[1]) * ny;
          const pts = [a, b, [b[0] + nx * h, b[1] + ny * h], [a[0] + nx * h, a[1] + ny * h]];
          fill(pts, rgba(c, 0.15)); poly(pts, true);
          break;
        }
        case "path": poly(P, false); if (P.length > 1) { const e = P[P.length - 1], s = P[P.length - 2], an = Math.atan2(e[1] - s[1], e[0] - s[0]); fill([e, [e[0] - 12 * Math.cos(an - 0.45), e[1] - 12 * Math.sin(an - 0.45)], [e[0] - 12 * Math.cos(an + 0.45), e[1] - 12 * Math.sin(an + 0.45)]], c, false); } break;
        case "polyline": if (P.length > 2 && !cur) fill(P, rgba(c, 0.15)); poly(P, !cur); break;
        case "circle": {
          if (!b) break;
          const pts = arcPts(a[0], a[1], dist(a, b), 0, Math.PI * 2, 72);
          fill(pts, rgba(c, 0.15)); poly(pts, false);
          break;
        }
        case "arc": {
          if (!b) break;
          const cc = P[2];
          if (!cc) { line(a[0], a[1], b[0], b[1]); break; }
          const ctrl = [2 * b[0] - (a[0] + cc[0]) / 2, 2 * b[1] - (a[1] + cc[1]) / 2], pts = bez(a, ctrl, cc);
          fill(pts, rgba(c, 0.12)); poly(pts, false);
          break;
        }
        case "curve": {
          if (!b) break;
          const cc = P[2];
          if (!cc) { line(a[0], a[1], b[0], b[1]); break; }
          poly(bez(a, b, cc), false);
          line(a[0], a[1], b[0], b[1], { w: 1, dash: [3, 3], c: rgba(c, 0.5) }); g.segs.pop();
          break;
        }
        case "dcurve": {
          if (!b) break;
          if (P.length < 4) { poly(P, false, { dash: [3, 3], w: 1 }); break; }
          poly(bez(P[0], P[1], P[2], P[3]), false);
          break;
        }

        // ================= Text & notes =================
        case "note":
        case "comment":
        case "signpost":
        case "pin": {
          const s = d.text || TOOLS[d.type].name;
          // Note / Pin giong TradingView: chi la bieu tuong, chu hien khi re chuot hoac dang chon
          const showTip = S.sel === d || S.hoverId === d.id || d === S.pending;
          const tipBox = opt.theme() === "dark" ? "#2a2e39" : "#ffffff", tipC = opt.theme() === "dark" ? "#d1d4dc" : "#131722";
          if (d.type === "signpost") { line(a[0], a[1], a[0], a[1] - 40); text(a[0], a[1] - 48, s, { align: "center", box: c, c: "#fff", size: 12, hitBox: true, base: "bottom" }); break; }
          if (d.type === "pin") {
            g.ellipses.push({ cx: a[0], cy: a[1] - 18, rx: 8, ry: 8, c, fill: c, w: 1 });
            g.ellipses.push({ cx: a[0], cy: a[1] - 18, rx: 3, ry: 3, c: "#fff", fill: "#fff", w: 1 });
            fill([[a[0] - 6, a[1] - 14], [a[0] + 6, a[1] - 14], [a[0], a[1]]], c);
            g.areas.push([[a[0] - 10, a[1] - 28], [a[0] + 10, a[1] - 28], [a[0] + 10, a[1]], [a[0] - 10, a[1]]]);
            if (showTip) text(a[0] + 14, a[1] - 18, s, { box: tipBox, c: tipC, size: 12, hitBox: true, border: rgba(c, 0.6) });
            break;
          }
          if (d.type === "comment") { // bong bong hoi thoai
            fill([[a[0], a[1]], [a[0] + 6, a[1] - 14], [a[0] + 18, a[1] - 14]], c);
            text(a[0], a[1] - 16, s, { box: c, c: "#fff", size: 12, hitBox: true, base: "bottom" });
            break;
          }
          // note: o ghi chu nho co bieu tuong dong ke
          g.fills.push({ pts: [[a[0] - 9, a[1] - 9], [a[0] + 9, a[1] - 9], [a[0] + 9, a[1] + 9], [a[0] - 9, a[1] + 9]], c, area: true });
          line(a[0] - 5, a[1] - 3, a[0] + 5, a[1] - 3, { c: "#fff", w: 1.5, dash: null }); line(a[0] - 5, a[1] + 1, a[0] + 5, a[1] + 1, { c: "#fff", w: 1.5, dash: null }); line(a[0] - 5, a[1] + 5, a[0] + 2, a[1] + 5, { c: "#fff", w: 1.5, dash: null });
          if (showTip) text(a[0] + 14, a[1], s, { box: tipBox, c: tipC, size: 12, hitBox: true, border: rgba(c, 0.6) });
          break;
        }
        case "callout": {
          if (!b) break;
          const s = d.text || "Callout";
          // hop chu tai diem 2 + duoi nhon chi vao diem 1 (giong TradingView)
          fill([[a[0], a[1]], [b[0] - 7, b[1]], [b[0] + 7, b[1]]], c);
          text(b[0], b[1], s, { box: c, c: "#fff", size: 12, hitBox: true, align: "center" });
          break;
        }
        case "pricenote": {
          if (!b) break;
          line(a[0], a[1], b[0], b[1]);
          g.ellipses.push({ cx: a[0], cy: a[1], rx: 3, ry: 3, c, fill: c, w: 1 });
          text(b[0] + (b[0] >= a[0] ? 6 : -6), b[1], fmtP(ptsData[0].p) + (d.text ? "  " + d.text : ""), { box: c, c: "#fff", size: 12, align: b[0] >= a[0] ? "left" : "right", hitBox: true });
          break;
        }
        case "flag":
          line(a[0], a[1], a[0], a[1] - 30, { w: 2 });
          fill([[a[0], a[1] - 30], [a[0] + 18, a[1] - 25], [a[0], a[1] - 19]], c);
          g.areas.push([[a[0] - 4, a[1] - 32], [a[0] + 20, a[1] - 32], [a[0] + 20, a[1] + 2], [a[0] - 4, a[1] + 2]]);
          break;
        case "icon":
          text(a[0], a[1], d.icon || "⭐", { align: "center", size: d.size || 26, hitBox: true, c: "#000" });
          break;
        case "ruler":
        case "zoom":
          if (!b) break;
          if (d.type === "zoom") { fill([[a[0], 0], [b[0], 0], [b[0], H], [a[0], H]], rgba("#2962ff", 0.12)); break; }
          return build(Object.assign({}, d, { type: "measure" }), cur);
      }
      const st = d.style;
      // Chu tren duong ke (tab "Chu"): nam giua doan, phia tren duong, xoay theo goc duong (giong TradingView)
      if (d.text && LINE_TEXT.includes(d.type) && P.length) {
        let p1 = a, p2 = b || a;
        if (d.type === "hline") { p1 = [0, a[1]]; p2 = [W, a[1]]; }
        else if (d.type === "hray") p2 = [W, a[1]];
        else if (d.type === "vline") { p1 = [a[0], H]; p2 = [a[0], 0]; }
        let ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
        text((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, d.text, { rot: ang, align: "center", base: "bottom", dy: -4, c: st.textColor || c,
          size: d.size || 14, bold: !!st.bold, italic: !!st.italic, box: st.bg && !st.noBg ? rgba(st.bg, 1) : null, border: st.border || null, lineText: true });
      }
      // Tuy chinh rieng tung hinh: mau nen / tat nen, mau chu
      if (FILL_TOOLS.includes(d.type) && (st.fill || st.noFill)) {
        const fc = st.noFill ? "rgba(0,0,0,0)" : rgba(st.fill, st.fillA != null ? st.fillA : 0.2);
        g.fills.forEach((f) => (f.c = fc));
        g.ellipses.forEach((e) => (e.fill = fc));
      }
      if (st.textColor) g.texts.forEach((t) => { if (t.c === c || t.hitBox) t.c = st.textColor; });
      // Kieu chu cua cong cu chu (tab "Chu" trong Cai dat): co, dam, nghieng, nen, vien
      // duoi cua Callout / Comment cung mau nen voi hop chu
      if ((d.type === "callout" || d.type === "comment") && (st.bg || st.noBg))
        g.fills.forEach((f) => (f.c = st.noBg ? (st.border || c) : rgba(st.bg, st.bgA != null ? st.bgA : 1)));
      if (TEXT_STYLE_TOOLS.includes(d.type)) g.texts.forEach((t) => {
        if (!t.hitBox) return;
        if (d.size && d.type !== "icon") t.size = d.size;
        if (st.bold != null) t.bold = st.bold;
        if (st.italic) t.italic = true;
        if (st.noBg) t.box = null;
        else if (st.bg) t.box = rgba(st.bg, st.bgA != null ? st.bgA : 1);
        if (st.border) t.border = st.border;
      });
      return g;
    }

    // ---------------- Ve ----------------
    // Label / line do script Pine ve (nam duoi hinh ve cua nguoi dung)
    function paintScript(W) {
      const sc = S.script;
      if (!sc) return;
      for (const ln of sc.lines) {
        let x1 = xOf(ln.t1), x2 = xOf(ln.t2);
        const y1 = yOf(ln.y1), y2 = yOf(ln.y2);
        if (x1 == null || x2 == null || y1 == null || y2 == null) continue;
        let a = [x1, y1], b = [x2, y2];
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        if (ln.extend === "right" || ln.extend === "both") b = [b[0] + dx / L * 1e4, b[1] + dy / L * 1e4];
        if (ln.extend === "left" || ln.extend === "both") a = [a[0] - dx / L * 1e4, a[1] - dy / L * 1e4];
        ctx.strokeStyle = ln.color || "#2962ff"; ctx.lineWidth = ln.width || 1;
        ctx.setLineDash(ln.style === "dashed" ? [6, 4] : ln.style === "dotted" ? [2, 3] : []);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      ctx.setLineDash([]);
      const FS = { tiny: 9, small: 10, normal: 11, large: 13, huge: 16, auto: 11 };
      for (const lb of sc.labels) {
        const x = xOf(lb.t), y = yOf(lb.y);
        if (x == null || y == null) continue;
        const fs = FS[lb.size] || 11, lines = String(lb.text || "").split("\n"), lh = fs + 3;
        ctx.font = `${fs}px -apple-system, "Segoe UI", Roboto, sans-serif`;
        const tw = Math.max(8, ...lines.map((s) => ctx.measureText(s).width)), w = tw + 12, h = lines.length * lh + 6;
        const st = lb.style || "label_down", ar = 6;
        let bx = x - w / 2, by;
        if (st === "label_up" || st === "triangleup" || st === "arrowup") by = y + ar;
        else if (st === "label_left") { bx = x + ar; by = y - h / 2; }
        else if (st === "label_right") { bx = x - w - ar; by = y - h / 2; }
        else if (st === "label_center" || st === "none") by = y - h / 2;
        else by = y - ar - h; // label_down (mac dinh)
        if (st !== "none") {
          ctx.fillStyle = lb.color || "#2962ff";
          roundRect(bx, by, w, h, 3); ctx.fill();
          ctx.beginPath();
          if (by > y) { ctx.moveTo(x - ar, by); ctx.lineTo(x, y); ctx.lineTo(x + ar, by); }
          else if (by + h < y) { ctx.moveTo(x - ar, by + h); ctx.lineTo(x, y); ctx.lineTo(x + ar, by + h); }
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = lb.textcolor || "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        lines.forEach((s, k) => ctx.fillText(s, bx + w / 2, by + 3 + k * lh));
      }
    }

    // Tab "Hien thi" (Visibility) trong cai dat: d.hideTf = danh sach so giay cua khung bi an
    const visibleNow = (d) => !d.hide && !(d.hideTf && d.hideTf.includes(opt.tfSec()));
    function render() {
      const dpr = window.devicePixelRatio || 1;
      const [W, H] = paneSize();
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + "px"; canvas.style.height = H + "px";
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!series()) return;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      paintScript(W);
      const items = S.hidden ? [] : S.list.filter(visibleNow); // an rieng tung hinh / an theo khung thoi gian
      if (S.pending) items.push(S.pending);
      for (const d of items) {
        const cur = d === S.pending && S.mouse ? S.mouse : null;
        const g = build(d, cur);
        d._g = g;
        paint(g, d === S.sel || d === S.pending);
      }
      ctx.restore();
      positionBar();
      axisMarks(W, H);
    }

    // Nhan gia / thoi gian mau xanh tren truc cho cac diem cua hinh dang chon (giong TradingView)
    const axisBox = document.createElement("div");
    axisBox.className = "dw-axis";
    wrap.appendChild(axisBox);
    const fmtAxisT = (t) => {
      const dt = new Date(t * 1000), loc = window.BTF_LOC || "vi-VN";
      const day = dt.toLocaleDateString(loc, { timeZone: "UTC", weekday: "short", day: "2-digit", month: "short", year: "2-digit" }).replace(/,/g, "");
      return dt.getUTCHours() || dt.getUTCMinutes() ? day + "  " + dt.toLocaleTimeString(loc, { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : day;
    };
    function axisMarks(W, H) {
      const d = S.pending || (S.sel && visibleNow(S.sel) && !S.hidden ? S.sel : null);
      let h = "";
      if (d && d.pts && d.pts.length && d.pts.length <= 6) {
        const s = series(), seenP = new Set(), seenT = new Set();
        let pw = 0;
        try { pw = chart.priceScale("right").width(); } catch (e) {}
        const fmtP = (p) => { try { return s.priceFormatter().format(p); } catch (e) { return String(p); } };
        const pts = d === S.pending && S.mouse ? d.pts.concat([S.mouse]) : d.pts;
        for (const q of pts) {
          if (q.p != null && !seenP.has(q.p) && d.type !== "vline") {
            seenP.add(q.p);
            const y = yOf(q.p);
            if (y != null && y >= 0 && y <= H) h += `<div class="dw-pl" style="left:${W}px;top:${y}px;${pw ? "width:" + pw + "px" : ""}">${fmtP(q.p)}</div>`;
          }
          if (q.t != null && !seenT.has(q.t) && !["hline", "hray"].includes(d.type)) {
            seenT.add(q.t);
            const x = xOf(q.t);
            if (x != null && x >= 0 && x <= W) h += `<div class="dw-tl" style="left:${x}px;top:${H}px">${fmtAxisT(q.t)}</div>`;
          }
        }
      }
      if (h !== axisBox._h) { axisBox._h = h; axisBox.innerHTML = h; }
    }

    function paint(g, selected) {
      for (const f of g.fills) {
        ctx.fillStyle = f.c; ctx.beginPath();
        f.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fill();
      }
      for (const e of g.ellipses) {
        ctx.beginPath(); ctx.ellipse(e.cx, e.cy, Math.max(e.rx, 0.5), Math.max(e.ry, 0.5), 0, 0, Math.PI * 2);
        ctx.fillStyle = e.fill; ctx.fill(); ctx.strokeStyle = e.c; ctx.lineWidth = e.w; ctx.stroke();
        g.ells.push(e);
      }
      for (const [x1, y1, x2, y2, o] of g.lines) {
        ctx.strokeStyle = o.c; ctx.lineWidth = o.w; ctx.setLineDash(o.dash || []);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const t of g.texts) {
        // chu nhieu dong, dam/nghieng, nen + vien (giong hop Text cua TradingView)
        const rows = String(t.s).split("\n");
        ctx.font = `${t.italic ? "italic " : ""}${t.bold ? "600 " : ""}${t.size}px -apple-system, "Segoe UI", Roboto, sans-serif`;
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        const lh = Math.round(t.size * 1.3), tw = Math.max(...rows.map((r) => ctx.measureText(r).width)), th = lh * rows.length;
        // chu xoay theo goc (chu tren duong ke): ve trong he toa do da xoay quanh (t.x, t.y)
        if (t.rot) { ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.rot); }
        const ox = t.rot ? 0 : t.x, oy = (t.rot ? 0 : t.y) + (t.dy || 0);
        const bx = t.align === "center" ? ox - tw / 2 : t.align === "right" ? ox - tw : ox;
        const by = t.base === "bottom" ? oy - th : t.base === "top" ? oy : oy - th / 2;
        if (t.box) { ctx.fillStyle = t.box; roundRect(bx - 6, by - 3, tw + 12, th + 6, 4); ctx.fill(); }
        if (t.border) { ctx.strokeStyle = t.border; ctx.lineWidth = 1; roundRect(bx - 6, by - 3, tw + 12, th + 6, 4); ctx.stroke(); }
        ctx.fillStyle = t.c;
        rows.forEach((r, i) => ctx.fillText(r, bx, by + i * lh + lh / 2));
        if (t.rot) { ctx.restore(); continue; }
        if (t.hitBox) g.areas.push([[bx - 4, by - 4], [bx + tw + 4, by - 4], [bx + tw + 4, by + th + 4], [bx - 4, by + th + 4]]);
      }
      for (const f of g.fills) if (f.area) g.areas.push(f.pts);
      if (selected) {
        for (const h of g.handles) {
          ctx.beginPath(); ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = opt.theme() === "dark" ? "#131722" : "#ffffff"; ctx.fill();
          ctx.strokeStyle = "#2962ff"; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    // Ve lai khi khung nhin thay doi (keo, zoom, doi truc gia) hoac co thay doi
    function loop() {
      const s = series();
      const [W, H] = paneSize();
      const r = ts.getVisibleLogicalRange();
      const sig = [W, H, r && r.from, r && r.to, s && s.priceToCoordinate(1000), s && s.priceToCoordinate(2000), opt.theme()].join("|");
      if (S.dirty || sig !== S.sig) { S.sig = sig; S.dirty = false; render(); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    const redraw = () => { S.dirty = true; };

    // ---------------- Thanh sua hinh dang chon (giong floating toolbar cua TradingView) ----------------
    // Thanh co the keo di bang tay cam ⋮⋮; vi tri da keo duoc nho lai (S.barPos)
    S.barPos = null;
    function positionBar() {
      if (!S.sel || !S.sel._g || S.locked || !visibleNow(S.sel)) { bar.style.display = "none"; closePop(); return; }
      bar.style.display = "flex";
      const bw = bar.offsetWidth, [W, H] = paneSize();
      if (S.barPos) {
        bar.style.left = Math.max(0, Math.min(W - bw, S.barPos.x)) + "px";
        bar.style.top = Math.max(0, Math.min(H - 40, S.barPos.y)) + "px";
        return;
      }
      const hs = S.sel._g.handles.length ? S.sel._g.handles : S.sel._g.segs.map((s) => ({ x: s[0], y: s[1] }));
      if (!hs.length) { bar.style.display = "none"; return; }
      const minY = Math.min(...hs.map((h) => h.y)), cx = hs.reduce((s, h) => s + h.x, 0) / hs.length;
      bar.style.left = Math.max(4, Math.min(W - bw - 4, cx - bw / 2)) + "px";
      bar.style.top = Math.max(4, minY - 52) + "px";
    }
    const DB_ICON = {
      grip: '<svg viewBox="0 0 10 20" class="fill"><circle cx="3" cy="5" r="1.2"/><circle cx="7" cy="5" r="1.2"/><circle cx="3" cy="10" r="1.2"/><circle cx="7" cy="10" r="1.2"/><circle cx="3" cy="15" r="1.2"/><circle cx="7" cy="15" r="1.2"/></svg>',
      pen: '<svg viewBox="0 0 20 20"><path d="M4 14 13 5l2 2-9 9H4z"/></svg>',
      fill: '<svg viewBox="0 0 20 20"><path d="M5 9 10 4l5 5-5 5z"/><path d="M15 12s1.5 1.7 1.5 2.6a1.5 1.5 0 0 1-3 0c0-.9 1.5-2.6 1.5-2.6z"/></svg>',
      text: '<svg viewBox="0 0 20 20"><path d="M5 5h10M10 5v10"/></svg>',
      tpl: '<svg viewBox="0 0 20 20"><rect x="3" y="3" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1"/><path d="M14.25 11.5v5.5M11.5 14.25h5.5"/></svg>',
      gear: '<svg viewBox="0 0 20 20"><path d="M10 2.5 16.5 6.25v7.5L10 17.5 3.5 13.75v-7.5z"/><circle cx="10" cy="10" r="2.6"/></svg>',
      alert: '<svg viewBox="0 0 20 20"><path d="M12.2 5.3A6 6 0 1 0 15.9 10"/><path d="M10 8v3l2 1.5M3 4l2.5-2M15.5 3v5M13 5.5h5"/></svg>',
      textT: '<svg viewBox="0 0 20 20"><path d="M5 4.5h10M10 4.5v11"/></svg>',
      lock: '<svg viewBox="0 0 20 20"><rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/></svg>',
      unlock: '<svg viewBox="0 0 20 20"><rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 6-.5"/></svg>',
      trash: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/></svg>',
      more: '<svg viewBox="0 0 20 20" class="fill"><circle cx="5" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15" cy="10" r="1.5"/></svg>'
    };
    const lineSvg = (w, ls) => `<svg viewBox="0 0 24 20"><line x1="3" y1="10" x2="21" y2="10" stroke-width="${w}" stroke-dasharray="${ls === "dashed" ? "5 3" : ls === "dotted" ? "1.5 2.5" : ""}" stroke-linecap="round"/></svg>`;
    // Cong cu co mau co dinh (nhieu muc mau rieng) -> khong cho doi mau net
    const FIXED_COLOR = ["long", "short", "arrowup", "arrowdown", "fib", "fibext", "fibtime", "fibchannel", "fibfan", "fibtimeext",
      "fibcircles", "fibarcs", "fibspiral", "fibwedge", "gannbox", "gannfan", "gannsq", "gannsqfixed", "pitchfan", "frvp", "avp", "icon", "ruler"];
    // duong ke co the gan chu (nut T / tab Chu)
    const LINE_TEXT = ["trend", "ray", "extended", "hline", "hray", "vline", "infoline", "trendangle", "arrow"];
    const hasText = (d) => TEXT_TOOLS.includes(d.type) || ["callout", "pricelabel", "pricenote", "flag", "arrowmarker", "info"].includes(d.type) || !!d.text;
    function buildBar() {
      const d = S.sel;
      closePop();
      if (!d) { bar.style.display = "none"; return; }
      const st = d.style;
      let h = `<span class="db-grip" title="Kéo để di chuyển thanh công cụ">${DB_ICON.grip}</span>`;
      h += `<button data-p="tpl" title="Mẫu">${DB_ICON.tpl}</button>`;
      if (!FIXED_COLOR.includes(d.type)) h += `<button data-p="color" title="Màu nét">${DB_ICON.pen}<i class="db-c" style="background:${st.color}"></i></button>`;
      if (FILL_TOOLS.includes(d.type)) h += `<button data-p="fill" title="Màu nền">${DB_ICON.fill}<i class="db-c" style="background:${st.noFill ? "transparent" : (st.fill || st.color)}"></i></button>`;
      // Nut T: hinh da co chu -> doi mau chu; duong ke chua co chu -> mo tab Chu de them chu (giong TradingView)
      if (hasText(d) || (LINE_TEXT.includes(d.type) && opt.onSettings))
        h += `<button data-p="tcolor" title="${hasText(d) ? "Màu chữ" : "Thêm chữ"}">${DB_ICON.textT}<i class="db-c" style="background:${hasText(d) ? (st.textColor || st.color) : "#2962ff"}"></i></button>`;
      if (!FIXED_COLOR.includes(d.type) && d.type !== "text" && d.type !== "pricelabel") {
        h += `<button data-p="width" title="Độ dày nét">${lineSvg(st.width || 2, "solid")}<span class="db-t">${st.width || 2}px</span></button>`;
        h += `<button data-p="lstyle" title="Kiểu nét">${lineSvg(2, st.ls || "solid")}</button>`;
      }
      if ((TEXT_STYLE_TOOLS.includes(d.type) && d.type !== "flag") || d.type === "icon") h += `<button data-p="size" title="Cỡ chữ"><span class="db-t">${d.size || (d.type === "icon" ? 26 : d.type === "text" ? 14 : 12)}</span></button>`;
      if (d.type === "long" || d.type === "short") h += `<button data-a="flip" title="Đảo chiều lệnh"><span class="db-t">⇅ ${d.type === "long" ? "Short" : "Long"}</span></button>`;
      if (opt.onSettings) h += `<button data-a="settings" title="Cài đặt (double-click vào hình)">${DB_ICON.gear}</button>`;
      if (opt.onAlert && ["hline", "hray", "trend", "ray", "extended", "rect"].includes(d.type)) h += `<button data-a="alert" title="Tạo cảnh báo">${DB_ICON.alert}</button>`;
      h += `<button data-a="lock" class="${d.lock ? "on" : ""}" title="${d.lock ? "Mở khoá" : "Khoá"} hình này">${d.lock ? DB_ICON.lock : DB_ICON.unlock}</button>`;
      h += `<button data-a="del" title="Xoá (Delete)">${DB_ICON.trash}</button>`;
      h += `<button data-p="more" title="Thêm">${DB_ICON.more}</button>`;
      bar.innerHTML = h;
      redraw();
    }

    // ---- Bang chon (popup) cua thanh cong cu
    let pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function openPop(btn, html, onClick) {
      closePop();
      pop = document.createElement("div");
      pop.className = "db-pop";
      pop.innerHTML = html;
      wrap.appendChild(pop);
      const r = btn.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      let x = r.left - wr.left, y = r.bottom - wr.top + 6;
      if (y + pop.offsetHeight > wrap.clientHeight - 4) y = r.top - wr.top - pop.offsetHeight - 6;
      pop.style.left = Math.max(4, Math.min(wrap.clientWidth - pop.offsetWidth - 4, x)) + "px";
      pop.style.top = Math.max(4, y) + "px";
      pop.addEventListener("pointerdown", (e) => e.stopPropagation());
      pop.addEventListener("click", (e) => { e.stopPropagation(); onClick(e); });
      pop.addEventListener("input", (e) => { e.stopPropagation(); onClick(e); });
    }
    function colorPop(btn, cur, opacity, apply) {
      const grid = PALETTE.map((c) => `<button class="pc${c.toLowerCase() === String(cur).toLowerCase() ? " on" : ""}" data-pc="${c}" style="background:${c}" title="${c}"></button>`).join("");
      const op = opacity != null ? `<div class="pop-row"><span>Độ mờ</span><input type="range" min="0" max="100" value="${Math.round(opacity * 100)}" data-op><b data-opv>${Math.round(opacity * 100)}%</b></div>` : "";
      openPop(btn, `<div class="pal">${grid}</div><div class="pop-row"><span>Màu khác</span><input type="color" value="${/^#[0-9a-f]{6}$/i.test(cur) ? cur : "#2962ff"}" data-custom></div>${op}`, (e) => {
        const t = e.target;
        if (t.dataset.pc) apply({ color: t.dataset.pc }, true);
        else if (t.dataset.custom != null && e.type === "input") apply({ color: t.value }, false);
        else if (t.dataset.op != null && e.type === "input") { pop.querySelector("[data-opv]").textContent = t.value + "%"; apply({ opacity: t.value / 100 }, false); }
      });
    }
    function edit(fn, rebuild) { // sua hinh dang chon co hoan tac
      const d = S.sel;
      if (!d) return;
      snapshot(); fn(d); changed();
      if (rebuild) buildBar(); else redraw();
    }
    bar.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const g = e.target.closest(".db-grip");
      if (!g) return;
      e.preventDefault();
      const wr = wrap.getBoundingClientRect(), br = bar.getBoundingClientRect(), dx = e.clientX - br.left, dy = e.clientY - br.top;
      const mv = (ev) => { S.barPos = { x: ev.clientX - wr.left - dx, y: ev.clientY - wr.top - dy }; positionBar(); };
      const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
    });
    bar.addEventListener("dblclick", (e) => { if (e.target.closest(".db-grip")) { S.barPos = null; positionBar(); } }); // double-click tay cam: ve lai cho cu
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      const d = S.sel;
      if (!b || !d) return;
      const p = b.dataset.p, a = b.dataset.a;
      if (p && pop && pop.dataset.for === p) { closePop(); return; }
      if (p === "color") colorPop(b, d.style.color, null, (v, close) => edit((x) => (x.style.color = v.color), close));
      if (p === "fill") {
        colorPop(b, d.style.fill || d.style.color, d.style.fillA != null ? d.style.fillA : 0.2, (v, close) => edit((x) => {
          if (v.color) { x.style.fill = v.color; x.style.noFill = false; }
          if (v.opacity != null) { x.style.fillA = v.opacity; x.style.noFill = v.opacity === 0; if (!x.style.fill) x.style.fill = x.style.color; }
        }, close));
        pop.insertAdjacentHTML("afterbegin", `<label class="pop-row chk"><input type="checkbox" data-nofill ${d.style.noFill ? "" : "checked"}> Hiện nền</label>`);
        pop.querySelector("[data-nofill]").addEventListener("change", (ev) => edit((x) => (x.style.noFill = !ev.target.checked), true));
      }
      if (p === "tcolor" && !hasText(d)) { opt.onSettings(d.id, "text"); return; }
      if (p === "tpl") {
        const tpls = loadTpls()[d.type] || {}, names = Object.keys(tpls), def = loadDefaults()[d.type];
        openPop(b, `<div class="pop-row" style="margin:0 0 6px"><input data-tname placeholder="Tên mẫu" maxlength="40" style="flex:1;min-width:0"><button class="btn" data-tsave>Lưu mẫu</button></div>` +
          names.map((n) => `<div class="pop-item" data-tapply="${escAttr(n)}"><span style="flex:1">${escAttr(n)}</span><b data-tdel="${escAttr(n)}" title="Xoá" style="opacity:.6">×</b></div>`).join("") +
          (names.length ? "<hr>" : "") +
          (def ? `<button class="pop-item" data-tdef><span>Áp dụng kiểu mặc định</span></button>` : "") +
          `<button class="pop-item" data-tsavedef><span>★  Lưu làm mặc định cho ${TOOLS[d.type] ? TOOLS[d.type].name : d.type}</span></button>`, (e2) => {
          if (e2.type !== "click") return;
          const t = e2.target, all = loadTpls();
          if (t.closest("[data-tsave]")) {
            const nm = pop.querySelector("[data-tname]").value.trim();
            if (!nm) { pop.querySelector("[data-tname]").focus(); return; }
            (all[d.type] = all[d.type] || {})[nm] = JSON.parse(JSON.stringify(d.style)); saveTpls(all); closePop(); return;
          }
          const del = t.closest("[data-tdel]");
          if (del) { delete all[d.type][del.dataset.tdel]; saveTpls(all); closePop(); return; }
          const ap = t.closest("[data-tapply]");
          if (ap) { const sty = (all[d.type] || {})[ap.dataset.tapply]; closePop(); if (sty) edit((x) => (x.style = JSON.parse(JSON.stringify(sty))), true); return; }
          if (t.closest("[data-tdef]")) { closePop(); edit((x) => (x.style = JSON.parse(JSON.stringify(def))), true); return; }
          if (t.closest("[data-tsavedef]")) { closePop(); action("savedef"); }
        });
        const inp = pop.querySelector("[data-tname]");
        inp.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter") pop.querySelector("[data-tsave]").click(); });
      }
      if (p === "tcolor") colorPop(b, d.style.textColor || d.style.color, null, (v, close) => edit((x) => (x.style.textColor = v.color), close));
      if (p === "width") openPop(b, [1, 2, 3, 4].map((w) => `<button class="pop-item${(d.style.width || 2) === w ? " on" : ""}" data-v="${w}">${lineSvg(w, "solid")}<span>${w}px</span></button>`).join(""),
        (e2) => { const t = e2.target.closest("[data-v]"); if (t) edit((x) => (x.style.width = +t.dataset.v), true); });
      if (p === "lstyle") openPop(b, [["solid", "Liền"], ["dashed", "Gạch"], ["dotted", "Chấm"]].map(([k, n]) => `<button class="pop-item${(d.style.ls || "solid") === k ? " on" : ""}" data-v="${k}">${lineSvg(2, k)}<span>${n}</span></button>`).join(""),
        (e2) => { const t = e2.target.closest("[data-v]"); if (t) edit((x) => (x.style.ls = t.dataset.v), true); });
      if (p === "size") openPop(b, [10, 12, 14, 16, 20, 24, 28, 32, 40, 48].map((s) => `<button class="pop-item${(d.size || 14) === s ? " on" : ""}" data-v="${s}"><span>${s}</span></button>`).join(""),
        (e2) => { const t = e2.target.closest("[data-v]"); if (t) edit((x) => (x.size = +t.dataset.v), true); });
      if (p === "more") openPop(b, moreItems(d).map(([k, n]) => k ? `<button class="pop-item" data-v="${k}"><span>${n}</span></button>` : "<hr>").join(""),
        (e2) => { const t = e2.target.closest("[data-v]"); if (t) { closePop(); action(t.dataset.v); } });
      if (pop && p) pop.dataset.for = p;
      if (a) action(a);
    });
    function moreItems(d) {
      return [["clone", "⧉  Nhân bản"], ["hide", "👁  Ẩn hình này"], ["front", "⤒  Đưa lên trên cùng"], ["back", "⤓  Đưa xuống dưới cùng"], null,
        ["savedef", "★  Lưu kiểu này làm mặc định cho " + (TOOLS[d.type] ? TOOLS[d.type].name : d.type)], ["resetdef", "↺  Bỏ kiểu mặc định đã lưu"], null,
        ["settings", "⚙  Cài đặt…"], ["del", "🗑  Xoá"]];
    }
    // Cac thao tac dung chung cho thanh cong cu, menu chuot phai va Cay doi tuong
    function action(a, d) {
      d = d || S.sel;
      if (!d) return;
      if (a === "settings") { if (opt.onSettings) opt.onSettings(d.id); return; }
      if (a === "alert") { opt.onAlert(strip(d)); return; }
      if (a === "savedef") { const all = loadDefaults(); all[d.type] = JSON.parse(JSON.stringify(d.style)); saveDefaults(all); opt.onHint && opt.onHint(""); return; }
      if (a === "resetdef") { const all = loadDefaults(); delete all[d.type]; saveDefaults(all); return; }
      snapshot();
      if (a === "del") { S.list = S.list.filter((x) => x !== d); if (S.sel === d) S.sel = null; buildBar(); changed(); return; }
      if (a === "lock") d.lock = !d.lock;
      if (a === "hide") { d.hide = true; if (S.sel === d) S.sel = null; }
      if (a === "front") { S.list = S.list.filter((x) => x !== d); S.list.push(d); }
      if (a === "back") { S.list = S.list.filter((x) => x !== d); S.list.unshift(d); }
      if (a === "flip") {
        d.type = d.type === "long" ? "short" : "long";
        const e0 = d.pts[0].p, s0 = d.pts[1].p, t0 = d.target;
        d.pts[1].p = e0 + (e0 - s0); d.target = e0 + (e0 - t0);
      }
      if (a === "clone") {
        const c = JSON.parse(JSON.stringify(strip(d)));
        c.id = uid(); delete c.lock;
        const y0 = yOf(d.pts[0].p);
        const shiftP = y0 != null ? series().coordinateToPrice(y0 + 20) - d.pts[0].p : 0;
        c.pts.forEach((q) => (q.p += shiftP));
        if (c.target != null) c.target += shiftP;
        S.list.push(c); S.sel = c;
      }
      buildBar(); changed();
    }
    const DEF_KEY = "tvw:drawDefaults";
    function loadDefaults() { try { return JSON.parse(localStorage.getItem(DEF_KEY)) || {}; } catch (e) { return {}; } }
    function saveDefaults(v) { try { localStorage.setItem(DEF_KEY, JSON.stringify(v)); } catch (e) {} }
    const TPL_KEY = "tvw:drawTemplates"; // mau kieu ve da dat ten: { loai hinh: { ten: style } }
    function loadTpls() { try { return JSON.parse(localStorage.getItem(TPL_KEY)) || {}; } catch (e) { return {}; } }
    function saveTpls(v) { try { localStorage.setItem(TPL_KEY, JSON.stringify(v)); } catch (e) {} }
    const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    document.addEventListener("pointerdown", (e) => { if (pop && !pop.contains(e.target) && !bar.contains(e.target)) closePop(); });

    // ---------------- Trang thai, luu, hoan tac ----------------
    const uid = () => Math.random().toString(36).slice(2, 10);
    const strip = (d) => { const o = Object.assign({}, d); delete o._g; return o; };
    const serialize = () => JSON.stringify(S.list.filter((d) => !d.temp).map(strip));
    function snapshot() { S.undo.push(serialize()); if (S.undo.length > 60) S.undo.shift(); S.redo = []; }
    function changed() { redraw(); opt.onChange(S.list.filter((d) => !d.temp).map(strip)); }
    function clearTemp() { if (S.list.some((d) => d.temp)) { S.list = S.list.filter((d) => !d.temp); if (S.sel && S.sel.temp) { S.sel = null; buildBar(); } redraw(); } }
    function removeSel() {
      if (!S.sel) return;
      S.list = S.list.filter((x) => x !== S.sel);
      S.sel = null; buildBar(); changed();
    }
    function hint() {
      if (!S.tool) { opt.onHint(""); return; }
      const t = TOOLS[S.tool], have = S.pending ? S.pending.pts.length : 0;
      opt.onHint(t.n === 0 ? `${t.name}: giữ chuột và kéo để vẽ (Esc để huỷ)`
        : t.n < 0 ? `${t.name}: click từng điểm, click lại điểm cuối hoặc Enter để kết thúc (Esc để huỷ)`
        : t.n > 1 ? `${t.name}: click điểm ${have + 1}/${t.n} (Esc để huỷ)` : `${t.name}: click lên chart (Esc để huỷ)`);
    }

    function setTool(t, extra) {
      S.pending = null; S.mouse = null;
      S.toolExtra = extra || null;
      clearTemp();
      S.tool = t && TOOLS[t] ? t : null;
      if (S.tool) { S.sel = null; buildBar(); if (S.hidden) { S.hidden = false; opt.onFlags(); } }
      wrap.classList.toggle("drawing", !!S.tool);
      hint(); redraw(); opt.onToolChange(S.tool);
    }

    function newDrawing(type, pt) {
      const d = { id: uid(), type, pts: [{ t: pt.t, p: pt.p }], style: { color: "#2962ff", width: 2 } };
      if (type === "text") d.size = 16;
      if (["fib", "fibext", "fibtime", "fibchannel", "fibtimeext", "fibcircles", "fibarcs", "fibfan", "gannbox"].includes(type)) d.style.color = "#787b86";
      if (type === "highlighter") d.style.color = "#ffeb3b";
      if (type === "pin" || type === "flag" || type === "signpost") d.style.color = "#f23645";
      if (type === "avwap") d.style.color = "#2962ff";
      if (S.toolExtra) Object.assign(d, S.toolExtra);
      // Kieu mac dinh nguoi dung da luu cho cong cu nay ("Luu lam mac dinh")
      const def = loadDefaults()[type];
      if (def) Object.assign(d.style, JSON.parse(JSON.stringify(def)));
      return d;
    }

    function finishPending() {
      const t = S.tool && TOOLS[S.tool];
      if (t && t.n < 0 && S.pending && S.pending.pts.length >= 2) { finish(S.pending); return true; }
      return false;
    }

    function finish(d) {
      snapshot();
      if (d.type === "long" || d.type === "short") {
        const e = d.pts[0].p, isLong = d.type === "long";
        let s = d.pts[1].p;
        if ((isLong && s > e) || (!isLong && s < e)) s = e - (s - e);
        if (s === e) s = e * (isLong ? 0.995 : 1.005);
        d.pts[1].p = s; d.target = e + (e - s) * 2;
      }
      // Cong cu chu: dat chu mac dinh, xong mo ngay hop chinh chu (khong dung prompt cua trinh duyet)
      const editText = TEXT_DEFAULT[d.type] != null && opt.onSettings;
      if (TEXT_DEFAULT[d.type] != null && !d.text) d.text = TEXT_DEFAULT[d.type];
      if (d.type === "zoom") { // phong to vung da chon, khong luu hinh
        S.undo.pop();
        const l1 = timeToLogical(d.pts[0].t), l2 = timeToLogical(d.pts[1].t);
        if (Math.abs(l2 - l1) >= 2) ts.setVisibleLogicalRange({ from: Math.min(l1, l2), to: Math.max(l1, l2) });
        S.pending = null; S.mouse = null; S.tool = null; wrap.classList.remove("drawing"); opt.onToolChange(null); hint(); redraw();
        return;
      }
      if (d.type === "ruler") { d.temp = true; S.undo.pop(); } // thuoc do tam, mat khi click tiep
      S.list.push(d);
      S.pending = null; S.mouse = null;
      if (!S.stay) { S.tool = null; wrap.classList.remove("drawing"); opt.onToolChange(null); S.sel = d; buildBar(); }
      hint(); changed();
      if (editText) setTimeout(() => opt.onSettings(d.id, "text", true), 0);
    }

    function placeClick(x, y) {
      let pt = fromXY(x, y);
      if (!pt) return;
      pt = snap(pt, x, y);
      const tool = TOOLS[S.tool];
      if (!S.pending) {
        S.pending = newDrawing(S.tool, pt);
        if (tool.n === 1) { finish(S.pending); return; }
      } else {
        // Path/Polyline: click lai gan diem cuoi de ket thuc
        if (tool.n < 0) {
          const last = xy(S.pending.pts[S.pending.pts.length - 1]);
          if (last && Math.hypot(last[0] - x, last[1] - y) < 8) { finishPending(); return; }
        }
        S.pending.pts.push({ t: pt.t, p: pt.p });
      }
      if (tool.n > 0 && S.pending.pts.length >= tool.n) finish(S.pending);
      hint(); redraw();
    }

    // ---------------- Chon / keo ----------------
    function hitTest(x, y, tol) {
      if (S.hidden) return null;
      // Diem nam cua hinh dang chon truoc
      if (S.sel && S.sel._g) for (const h of S.sel._g.handles) if (Math.hypot(h.x - x, h.y - y) <= tol + 2) return { d: S.sel, handle: h.i };
      for (let k = S.list.length - 1; k >= 0; k--) {
        const d = S.list[k], g = d._g;
        if (!g || !visibleNow(d)) continue;
        if (g.segs.some((s) => distSeg(x, y, s[0], s[1], s[2], s[3]) <= tol)) return { d };
        if (g.areas.some((a) => inPoly(x, y, a))) return { d };
        if (g.ells.some((e) => ((x - e.cx) / Math.max(e.rx, 1)) ** 2 + ((y - e.cy) / Math.max(e.ry, 1)) ** 2 <= 1)) return { d };
      }
      return null;
    }

    function startDrag(hit, x, y) {
      snapshot();
      const start = fromXY(x, y);
      S.drag = { d: hit.d, handle: hit.handle, start, orig: JSON.parse(JSON.stringify(strip(hit.d))), moved: false };
    }
    function doDrag(x, y) {
      const g = S.drag, d = g.d;
      let pt = fromXY(x, y);
      if (!pt || !g.start) return;
      g.moved = true;
      const o = g.orig;
      if (g.handle == null) { // keo ca hinh
        const dl = pt.l - g.start.l, dp = pt.p - g.start.p;
        d.pts = o.pts.map((p) => ({ t: logicalToTime(timeToLogical(p.t) + dl), p: p.p + dp }));
        if (o.target != null) d.target = o.target + dp;
      } else {
        pt = snap(pt, x, y);
        const h = g.handle;
        if (h === "entry") { const dp = pt.p - o.pts[0].p; d.pts[0] = { t: pt.t, p: pt.p }; d.pts[1].p = o.pts[1].p + dp; d.target = o.target + dp; }
        else if (h === "stop") d.pts[1].p = pt.p;
        else if (h === "target") d.target = pt.p;
        else if (h === "edge") d.pts[1].t = pt.t;
        else if (h === "rx") { d.pts[1].t = pt.t; d.pts[0].p = pt.p; }
        else if (h === "ry") { d.pts[0].t = pt.t; d.pts[1].p = pt.p; }
        else if (typeof h === "number") {
          if (d.type === "hline") d.pts[h].p = pt.p;
          else if (d.type === "vline") d.pts[h].t = pt.t;
          else d.pts[h] = { t: pt.t, p: pt.p };
        }
      }
      redraw();
    }

    // ---------------- Su kien chuot / cam ung ----------------
    let down = null;
    const local = (e) => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const inPane = (x, y) => { const [W, H] = paneSize(); return x >= 0 && y >= 0 && x <= W && y <= H; };
    const stopChart = (e) => { if (S.block) { e.stopPropagation(); } };
    ["mousedown", "touchstart", "mousemove", "touchmove"].forEach((t) => wrap.addEventListener(t, stopChart, { capture: true, passive: true }));

    wrap.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("#drawbar, #legend .acts, button")) return;
      const [x, y] = local(e);
      if (!inPane(x, y)) return;
      const tol = e.pointerType === "touch" ? 14 : 6;
      if (S.tool) {
        S.block = true; e.stopPropagation(); e.preventDefault();
        if (TOOLS[S.tool].n === 0) { // brush / highlighter
          const pt = fromXY(x, y);
          if (pt) { S.pending = newDrawing(S.tool, pt); if (S.tool === "brush") S.pending.style.width = 2; }
        }
        down = { x, y, tool: true };
        return;
      }
      clearTemp();
      if (S.locked) return;
      const hit = hitTest(x, y, tol);
      if (hit && S.eraser) { // cuc tay: click vao hinh la xoa
        S.block = true; e.stopPropagation(); e.preventDefault();
        snapshot(); S.list = S.list.filter((d) => d !== hit.d); S.sel = null; buildBar(); changed();
        return;
      }
      if (hit) {
        S.block = true; e.stopPropagation(); e.preventDefault();
        if (S.sel !== hit.d) { S.sel = hit.d; buildBar(); }
        if (hit.d.lock) return; // hinh da khoa: chi chon, khong keo
        startDrag(hit, x, y);
        wrap.setPointerCapture && wrap.setPointerCapture(e.pointerId);
        return;
      }
      if (S.sel) { S.sel = null; buildBar(); }
    }, true);

    // Double-click vao hinh: mo hop Cai dat; chuot phai: menu nhanh (giong TradingView)
    wrap.addEventListener("dblclick", (e) => {
      if (S.tool || S.locked || !opt.onSettings) return;
      const [x, y] = local(e);
      const hit = inPane(x, y) ? hitTest(x, y, 6) : null;
      if (!hit) return;
      e.stopPropagation(); e.preventDefault();
      S.sel = hit.d; buildBar();
      opt.onSettings(hit.d.id);
    }, true);
    wrap.addEventListener("contextmenu", (e) => {
      if (S.tool || S.locked || !opt.onContext) return;
      const [x, y] = local(e);
      const hit = inPane(x, y) ? hitTest(x, y, 6) : null;
      if (!hit) return;
      e.stopPropagation(); e.preventDefault();
      S.sel = hit.d; buildBar();
      opt.onContext(hit.d.id, e.clientX, e.clientY);
    }, true);

    wrap.addEventListener("pointermove", (e) => {
      const [x, y] = local(e);
      if (S.drag) { e.stopPropagation(); doDrag(x, y); return; }
      if (S.tool) {
        if (TOOLS[S.tool].n === 0 && S.pending && down) {
          const pt = fromXY(x, y);
          const last = S.pending.pts[S.pending.pts.length - 1], lp = xy(last);
          if (pt && (!lp || Math.hypot(lp[0] - x, lp[1] - y) > 3)) S.pending.pts.push({ t: pt.t, p: pt.p });
          redraw(); return;
        }
        if (S.pending && inPane(x, y)) { const pt = fromXY(x, y); if (pt) { S.mouse = snap(pt, x, y); redraw(); } }
        return;
      }
      if (e.buttons) return;
      const hit = !S.locked && inPane(x, y) ? hitTest(x, y, e.pointerType === "touch" ? 14 : 6) : null;
      const hid = hit ? hit.d.id : null; // re chuot vao Note/Pin: hien chu
      if (hid !== S.hoverId) { S.hoverId = hid; redraw(); }
      wrap.classList.toggle("cur-move", !!(hit && hit.handle == null && !hit.d.lock));
      wrap.classList.toggle("cur-point", !!(hit && hit.handle != null));
    }, true);

    window.addEventListener("pointerup", (e) => {
      const wasBlock = S.block;
      S.block = false;
      if (S.drag) {
        const g = S.drag; S.drag = null;
        if (!g.moved) S.undo.pop(); else changed();
        buildBar();
        return;
      }
      if (!down || !wasBlock) { down = null; return; }
      const d0 = down; down = null;
      const [x, y] = local(e);
      if (S.tool && TOOLS[S.tool].n === 0) {
        if (S.pending && S.pending.pts.length > 1) { const p = S.pending; S.pending = null; finish(p); }
        else S.pending = null;
        redraw(); return;
      }
      if (S.tool && Math.hypot(x - d0.x, y - d0.y) < 6) placeClick(x, y);
    });

    // ---------------- API ----------------
    return {
      TOOLS,
      setTool, tool: () => S.tool, finishPending,
      selected: () => (S.sel ? strip(S.sel) : null),
      setEraser(v) { S.eraser = !!v; if (v) setTool(null); },
      eraser: () => !!S.eraser,
      cancel() { if (S.pending || S.tool) setTool(null); else if (S.sel) { S.sel = null; buildBar(); } else clearTemp(); },
      load(list) { S.list = (list || []).map((d) => Object.assign({}, d)); S.sel = null; S.pending = null; S.undo = []; S.redo = []; buildBar(); redraw(); },
      list: () => S.list.filter((d) => !d.temp).map(strip),
      clear() { if (!S.list.length) return; snapshot(); S.list = []; S.sel = null; buildBar(); changed(); },
      deleteSelected() { if (S.sel) { snapshot(); removeSel(); return true; } return false; },
      undo() { if (!S.undo.length) return; S.redo.push(serialize()); S.list = JSON.parse(S.undo.pop()); S.sel = null; buildBar(); changed(); },
      redoAct() { if (!S.redo.length) return; S.undo.push(serialize()); S.list = JSON.parse(S.redo.pop()); S.sel = null; buildBar(); changed(); },
      flags: () => ({ magnet: S.magnet, magnetStrong: S.magnetStrong, stay: S.stay, locked: S.locked, hidden: S.hidden }),
      setFlag(k, v) { S[k] = v; if (k === "locked" || k === "hidden") { S.sel = null; buildBar(); } redraw(); },
      setScript(sc) { S.script = sc; redraw(); },
      // Hop Cai dat / menu chuot phai: doc, sua, thao tac theo id
      get(id) { const d = S.list.find((x) => x.id === id); return d ? JSON.parse(JSON.stringify(strip(d))) : null; },
      update(id, patch) { const d = S.list.find((x) => x.id === id); if (!d) return; snapshot(); Object.keys(patch).forEach((k) => (d[k] = patch[k])); buildBar(); changed(); },
      act(id, a) { const d = S.list.find((x) => x.id === id); if (d) action(a, d); },
      TEXT_TOOLS, TEXT_STYLE_TOOLS, FILL_TOOLS, FIXED_COLOR, PALETTE,
      // Huy hinh chu vua dat (bam Huy trong hop chinh chu ngay sau khi dat) - giong TradingView
      discardNew(id) { const d = S.list.find((x) => x.id === id); if (!d) return; S.list = S.list.filter((x) => x !== d); if (S.sel === d) S.sel = null; S.undo.pop(); buildBar(); changed(); },
      // Cay doi tuong: chon / an-hien / xoa theo id
      selectId(id) { const d = S.list.find((x) => x.id === id); if (!d || d.hide) return; setTool(null); S.sel = d; buildBar(); redraw(); },
      setHide(id, v) { const d = S.list.find((x) => x.id === id); if (!d) return; snapshot(); d.hide = !!v; if (v && S.sel === d) { S.sel = null; buildBar(); } changed(); },
      removeId(id) { const d = S.list.find((x) => x.id === id); if (!d) return; snapshot(); S.list = S.list.filter((x) => x !== d); if (S.sel === d) { S.sel = null; buildBar(); } changed(); },
      redraw
    };
  }

  window.TVDraw = { create, TOOLS };
})();
