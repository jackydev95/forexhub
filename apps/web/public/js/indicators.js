// Thu vien chi bao - cong thuc theo TradingView (ta.*)
// Moi chi bao: { id, name, short, pane: 'main'|'new', inputs, plots, levels?, calc(bars, p) -> { plotKey: number[] } }
(function () {
  "use strict";
  const nan = null;

  // ---------- Ham co ban ----------
  function src(bars, s) {
    switch (s) {
      case "open": return bars.map((b) => b.open);
      case "high": return bars.map((b) => b.high);
      case "low": return bars.map((b) => b.low);
      case "hl2": return bars.map((b) => (b.high + b.low) / 2);
      case "hlc3": return bars.map((b) => (b.high + b.low + b.close) / 3);
      case "ohlc4": return bars.map((b) => (b.open + b.high + b.low + b.close) / 4);
      default: return bars.map((b) => b.close);
    }
  }
  function sma(a, n) {
    const r = new Array(a.length).fill(nan);
    let s = 0, c = 0;
    for (let i = 0; i < a.length; i++) {
      const v = a[i];
      if (v == null) { s = 0; c = 0; continue; }
      s += v; c++;
      if (c > n) { s -= a[i - n]; c = n; }
      if (c === n) r[i] = s / n;
    }
    return r;
  }
  function emaBase(a, n, alpha) {
    const r = new Array(a.length).fill(nan);
    let prev = null, seed = 0, cnt = 0;
    for (let i = 0; i < a.length; i++) {
      const v = a[i];
      if (v == null) continue;
      if (prev === null) {
        seed += v; cnt++;
        if (cnt === n) { prev = seed / n; r[i] = prev; }
        continue;
      }
      prev = alpha * v + (1 - alpha) * prev;
      r[i] = prev;
    }
    return r;
  }
  const ema = (a, n) => emaBase(a, n, 2 / (n + 1));
  const rma = (a, n) => emaBase(a, n, 1 / n);
  function wma(a, n) {
    const r = new Array(a.length).fill(nan), d = (n * (n + 1)) / 2;
    for (let i = n - 1; i < a.length; i++) {
      let s = 0, ok = true;
      for (let j = 0; j < n; j++) { const v = a[i - j]; if (v == null) { ok = false; break; } s += v * (n - j); }
      if (ok) r[i] = s / d;
    }
    return r;
  }
  function stdev(a, n) {
    const m = sma(a, n), r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) {
      if (m[i] == null) continue;
      let s = 0;
      for (let j = 0; j < n; j++) s += (a[i - j] - m[i]) ** 2;
      r[i] = Math.sqrt(s / n);
    }
    return r;
  }
  function highest(a, n) {
    const r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) { let m = -Infinity; for (let j = 0; j < n; j++) m = Math.max(m, a[i - j]); r[i] = m; }
    return r;
  }
  function lowest(a, n) {
    const r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) { let m = Infinity; for (let j = 0; j < n; j++) m = Math.min(m, a[i - j]); r[i] = m; }
    return r;
  }
  function tr(bars) {
    return bars.map((b, i) => i === 0 ? b.high - b.low
      : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)));
  }
  const atr = (bars, n) => rma(tr(bars), n);
  const zip = (a, b, f) => a.map((v, i) => (v == null || b[i] == null) ? nan : f(v, b[i], i));
  const change = (a, n = 1) => a.map((v, i) => i < n || v == null || a[i - n] == null ? nan : v - a[i - n]);
  function shift(a, k) { // k > 0: dich sang phai (ve tuong lai)
    const r = new Array(a.length).fill(nan);
    for (let i = 0; i < a.length; i++) { const j = i - k; if (j >= 0 && j < a.length) r[i] = a[j]; }
    return r;
  }
  function rsiCalc(a, n) {
    const up = a.map((v, i) => i === 0 ? nan : Math.max(v - a[i - 1], 0));
    const dn = a.map((v, i) => i === 0 ? nan : Math.max(a[i - 1] - v, 0));
    const u = rma(up.slice(1), n), d = rma(dn.slice(1), n);
    return [nan].concat(u.map((x, i) => x == null || d[i] == null ? nan : d[i] === 0 ? 100 : x === 0 ? 0 : 100 - 100 / (1 + x / d[i])));
  }
  function stochCalc(c, h, l, n) {
    const hh = highest(h, n), ll = lowest(l, n);
    return c.map((v, i) => hh[i] == null ? nan : hh[i] === ll[i] ? 0 : 100 * (v - ll[i]) / (hh[i] - ll[i]));
  }
  function sum(a, n) {
    const r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) {
      let s = 0, ok = true;
      for (let j = 0; j < n; j++) { const v = a[i - j]; if (v == null) { ok = false; break; } s += v; }
      if (ok) r[i] = s;
    }
    return r;
  }
  function cum(a) { let s = 0; return a.map((v) => (s += v == null ? 0 : v)); }
  // Gia tri duong hoi quy tuyen tinh tai nen cuoi cua cua so (ta.linreg)
  function linreg(a, n, off) {
    const r = new Array(a.length).fill(nan), sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6;
    for (let i = n - 1; i < a.length; i++) {
      let sy = 0, sxy = 0, ok = true;
      for (let j = 0; j < n; j++) { const v = a[i - n + 1 + j]; if (v == null) { ok = false; break; } sy += v; sxy += j * v; }
      if (!ok) continue;
      const den = n * sxx - sx * sx, slope = den ? (n * sxy - sx * sy) / den : 0, icp = (sy - slope * sx) / n;
      r[i] = icp + slope * (n - 1 - (off || 0));
    }
    return r;
  }
  function median(a, n) {
    const r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) {
      const w = a.slice(i - n + 1, i + 1);
      if (w.some((v) => v == null)) continue;
      w.sort((x, y) => x - y);
      r[i] = n % 2 ? w[(n - 1) / 2] : (w[n / 2 - 1] + w[n / 2]) / 2;
    }
    return r;
  }
  function prank(a, n) { // ta.percentrank
    return a.map((v, i) => {
      if (i < n || v == null) return nan;
      let c = 0;
      for (let k = 1; k <= n; k++) if (a[i - k] != null && a[i - k] <= v) c++;
      return c / n * 100;
    });
  }
  function correl(a, b, n) {
    const r = new Array(a.length).fill(nan);
    for (let i = n - 1; i < a.length; i++) {
      let sa = 0, sb = 0, ok = true;
      for (let j = 0; j < n; j++) { if (a[i - j] == null || b[i - j] == null) { ok = false; break; } sa += a[i - j]; sb += b[i - j]; }
      if (!ok) continue;
      const ma = sa / n, mb = sb / n;
      let cov = 0, va = 0, vb = 0;
      for (let j = 0; j < n; j++) { const da = a[i - j] - ma, db = b[i - j] - mb; cov += da * db; va += da * da; vb += db * db; }
      r[i] = va && vb ? cov / Math.sqrt(va * vb) : 0;
    }
    return r;
  }
  const swma = (a) => a.map((v, i) => i < 3 || [v, a[i - 1], a[i - 2], a[i - 3]].some((x) => x == null) ? nan : (a[i - 3] + 2 * a[i - 2] + 2 * a[i - 1] + v) / 6);
  const roc = (a, n) => a.map((v, i) => i < n || v == null || !a[i - n] ? nan : 100 * (v - a[i - n]) / a[i - n]);
  const dsmooth = (a, l1, l2) => ema(ema(a, l1), l2);
  const tsiRaw = (s, short, long) => { const pc = change(s); return zip(dsmooth(pc, long, short), dsmooth(pc.map((v) => v == null ? nan : Math.abs(v)), long, short), (x, y) => y === 0 ? 0 : x / y); };
  function barsSince(a, n, cmp) { // so nen ke tu gia tri cao/thap nhat trong n+1 nen
    return a.map((v, i) => {
      if (i < n) return nan;
      let best = i;
      for (let j = i - n; j <= i; j++) if (cmp(a[j], a[best])) best = j;
      return i - best;
    });
  }
  const ret = (a) => a.map((v) => v == null || !isFinite(v) ? nan : v);
  // Khung chu ky cho Pivot: tu dong theo khoang cach nen
  function autoPeriod(b) {
    if (b.length < 2) return "D";
    const d = b[b.length - 1].time - b[b.length - 2].time;
    return d < 86400 ? "D" : d < 604800 ? "W" : d < 2000000 ? "M" : "Y";
  }
  function periodKey(t, m) {
    if (m === "D") return Math.floor(t / 86400);
    if (m === "W") return Math.floor((t / 86400 + 3) / 7);
    const d = new Date(t * 1000);
    return m === "M" ? d.getUTCFullYear() * 12 + d.getUTCMonth() : d.getUTCFullYear();
  }
  const MA_TYPES = [["sma", "SMA"], ["ema", "EMA"], ["wma", "WMA"], ["rma", "SMMA (RMA)"], ["vwma", "VWMA"]];
  function maBy(type, a, n, bars) {
    if (type === "ema") return ema(a, n);
    if (type === "wma") return wma(a, n);
    if (type === "rma") return rma(a, n);
    if (type === "vwma") { const v = bars.map((x) => x.volume); return zip(sma(a.map((x, i) => x == null ? nan : x * v[i]), n), sma(v, n), (x, y) => y ? x / y : nan); }
    return sma(a, n);
  }

  // ---------- Danh sach chi bao ----------
  const SRC = { key: "source", label: "Nguồn", type: "source", def: "close" };
  const L = (label, def, extra) => Object.assign({ key: "length", label, type: "int", def }, extra || {});

  const IND = [
    // ===== Tren chart gia =====
    { id: "sma", name: "Moving Average Simple", short: "SMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 20), SRC], plots: [{ key: "v", name: "SMA", color: "#2962ff" }],
      calc: (b, p) => ({ v: sma(src(b, p.source), p.length) }) },
    { id: "ema", name: "Moving Average Exponential", short: "EMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 20), SRC], plots: [{ key: "v", name: "EMA", color: "#f7a600" }],
      calc: (b, p) => ({ v: ema(src(b, p.source), p.length) }) },
    { id: "wma", name: "Moving Average Weighted", short: "WMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "WMA", color: "#e040fb" }],
      calc: (b, p) => ({ v: wma(src(b, p.source), p.length) }) },
    { id: "hma", name: "Hull Moving Average", short: "HMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "HMA", color: "#00bcd4" }],
      calc: (b, p) => {
        const s = src(b, p.source), n = p.length;
        const d = zip(wma(s, Math.max(1, Math.floor(n / 2))), wma(s, n), (x, y) => 2 * x - y);
        return { v: wma(d, Math.max(1, Math.round(Math.sqrt(n)))) };
      } },
    { id: "vwma", name: "Volume Weighted Moving Average", short: "VWMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 20), SRC], plots: [{ key: "v", name: "VWMA", color: "#4caf50" }],
      calc: (b, p) => {
        const s = src(b, p.source), v = b.map((x) => x.volume);
        return { v: zip(sma(s.map((x, i) => x * v[i]), p.length), sma(v, p.length), (a, c) => c === 0 ? nan : a / c) };
      } },
    { id: "vwap", name: "VWAP (theo ngày)", short: "VWAP", pane: "main", cat: "Đường trung bình",
      inputs: [{ key: "source", label: "Nguồn", type: "source", def: "hlc3" }], plots: [{ key: "v", name: "VWAP", color: "#2962ff", width: 2 }],
      calc: (b, p) => {
        const s = src(b, p.source), r = [];
        let day = null, pv = 0, vv = 0;
        b.forEach((x, i) => {
          const d = Math.floor(x.time / 86400);
          if (d !== day) { day = d; pv = 0; vv = 0; }
          pv += s[i] * x.volume; vv += x.volume;
          r.push(vv ? pv / vv : s[i]);
        });
        return { v: r };
      } },
    { id: "bb", name: "Bollinger Bands", short: "BB", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Chu kỳ", 20), SRC, { key: "mult", label: "Độ lệch chuẩn", type: "float", def: 2 }],
      plots: [{ key: "basis", name: "Basis", color: "#ff6d00" }, { key: "upper", name: "Upper", color: "#2962ff" }, { key: "lower", name: "Lower", color: "#2962ff" }],
      calc: (b, p) => {
        const s = src(b, p.source), m = sma(s, p.length), sd = stdev(s, p.length);
        return { basis: m, upper: zip(m, sd, (x, y) => x + p.mult * y), lower: zip(m, sd, (x, y) => x - p.mult * y) };
      } },
    { id: "kc", name: "Keltner Channels", short: "KC", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Chu kỳ", 20), { key: "mult", label: "Hệ số ATR", type: "float", def: 2 }, { key: "atrLen", label: "Chu kỳ ATR", type: "int", def: 10 }],
      plots: [{ key: "basis", name: "Basis", color: "#2962ff" }, { key: "upper", name: "Upper", color: "#2962ff" }, { key: "lower", name: "Lower", color: "#2962ff" }],
      calc: (b, p) => {
        const m = ema(src(b, "close"), p.length), a = atr(b, p.atrLen);
        return { basis: m, upper: zip(m, a, (x, y) => x + p.mult * y), lower: zip(m, a, (x, y) => x - p.mult * y) };
      } },
    { id: "dc", name: "Donchian Channels", short: "DC", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Chu kỳ", 20)],
      plots: [{ key: "upper", name: "Upper", color: "#2962ff" }, { key: "basis", name: "Basis", color: "#ff6d00" }, { key: "lower", name: "Lower", color: "#2962ff" }],
      calc: (b, p) => {
        const h = highest(b.map((x) => x.high), p.length), l = lowest(b.map((x) => x.low), p.length);
        return { upper: h, lower: l, basis: zip(h, l, (x, y) => (x + y) / 2) };
      } },
    { id: "env", name: "Envelope", short: "ENV", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Chu kỳ", 20), { key: "pct", label: "Phần trăm", type: "float", def: 10 }, SRC],
      plots: [{ key: "basis", name: "Basis", color: "#ff6d00" }, { key: "upper", name: "Upper", color: "#2962ff" }, { key: "lower", name: "Lower", color: "#2962ff" }],
      calc: (b, p) => {
        const m = sma(src(b, p.source), p.length), k = p.pct / 100;
        return { basis: m, upper: m.map((x) => x == null ? nan : x * (1 + k)), lower: m.map((x) => x == null ? nan : x * (1 - k)) };
      } },
    { id: "ichi", name: "Ichimoku Cloud", short: "Ichimoku", pane: "main", cat: "Xu hướng",
      inputs: [{ key: "conv", label: "Tenkan", type: "int", def: 9 }, { key: "base", label: "Kijun", type: "int", def: 26 },
               { key: "spanB", label: "Senkou B", type: "int", def: 52 }, { key: "disp", label: "Dịch chuyển", type: "int", def: 26 }],
      plots: [{ key: "conv", name: "Tenkan", color: "#2962ff" }, { key: "base", name: "Kijun", color: "#b71c1c" },
              { key: "lag", name: "Chikou", color: "#43a047" }, { key: "a", name: "Senkou A", color: "#a5d6a7" }, { key: "b", name: "Senkou B", color: "#ef9a9a" }],
      calc: (b, p) => {
        const h = b.map((x) => x.high), l = b.map((x) => x.low);
        const mid = (n) => zip(highest(h, n), lowest(l, n), (x, y) => (x + y) / 2);
        const conv = mid(p.conv), base = mid(p.base);
        const a = zip(conv, base, (x, y) => (x + y) / 2);
        return { conv, base, lag: shift(b.map((x) => x.close), -(p.disp - 1)), a: shift(a, p.disp - 1), b: shift(mid(p.spanB), p.disp - 1) };
      } },
    { id: "psar", name: "Parabolic SAR", short: "SAR", pane: "main", cat: "Xu hướng",
      inputs: [{ key: "start", label: "Bắt đầu", type: "float", def: 0.02 }, { key: "inc", label: "Bước tăng", type: "float", def: 0.02 },
               { key: "max", label: "Tối đa", type: "float", def: 0.2 }],
      plots: [{ key: "v", name: "SAR", color: "#2962ff", style: "dots" }],
      calc: (b, p) => {
        const r = new Array(b.length).fill(nan);
        if (b.length < 2) return { v: r };
        let up = b[1].close >= b[0].close, af = p.start, ep = up ? b[0].high : b[0].low, sar = up ? b[0].low : b[0].high;
        for (let i = 1; i < b.length; i++) {
          sar = sar + af * (ep - sar);
          if (up) {
            sar = Math.min(sar, b[i - 1].low, i > 1 ? b[i - 2].low : b[i - 1].low);
            if (b[i].low < sar) { up = false; sar = ep; ep = b[i].low; af = p.start; }
            else if (b[i].high > ep) { ep = b[i].high; af = Math.min(af + p.inc, p.max); }
          } else {
            sar = Math.max(sar, b[i - 1].high, i > 1 ? b[i - 2].high : b[i - 1].high);
            if (b[i].high > sar) { up = true; sar = ep; ep = b[i].high; af = p.start; }
            else if (b[i].low < ep) { ep = b[i].low; af = Math.min(af + p.inc, p.max); }
          }
          r[i] = sar;
        }
        return { v: r };
      } },
    { id: "st", name: "Supertrend", short: "Supertrend", pane: "main", cat: "Xu hướng",
      inputs: [{ key: "atrLen", label: "Chu kỳ ATR", type: "int", def: 10 }, { key: "mult", label: "Hệ số", type: "float", def: 3 }],
      plots: [{ key: "up", name: "Up", color: "#089981", width: 2 }, { key: "dn", name: "Down", color: "#f23645", width: 2 }],
      calc: (b, p) => {
        const a = atr(b, p.atrLen), up = new Array(b.length).fill(nan), dn = new Array(b.length).fill(nan);
        let ub = null, lb = null, dir = 1;
        for (let i = 0; i < b.length; i++) {
          if (a[i] == null) continue;
          const hl2 = (b[i].high + b[i].low) / 2;
          let nu = hl2 + p.mult * a[i], nl = hl2 - p.mult * a[i];
          const pc = i > 0 ? b[i - 1].close : b[i].close;
          if (lb !== null) nl = nl > lb || pc < lb ? nl : lb;
          if (ub !== null) nu = nu < ub || pc > ub ? nu : ub;
          if (ub !== null) dir = dir === -1 && b[i].close > ub ? 1 : dir === 1 && b[i].close < lb ? -1 : dir;
          ub = nu; lb = nl;
          if (dir === 1) up[i] = lb; else dn[i] = ub;
        }
        return { up, dn };
      } },

    // ===== Khung rieng =====
    { id: "rsi", name: "Relative Strength Index", short: "RSI", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 14), SRC], plots: [{ key: "v", name: "RSI", color: "#7e57c2" }], levels: [70, 50, 30],
      calc: (b, p) => ({ v: rsiCalc(src(b, p.source), p.length) }) },
    { id: "macd", name: "MACD", short: "MACD", pane: "new", cat: "Dao động",
      inputs: [{ key: "fast", label: "Nhanh", type: "int", def: 12 }, { key: "slow", label: "Chậm", type: "int", def: 26 },
               { key: "signal", label: "Tín hiệu", type: "int", def: 9 }, SRC],
      plots: [{ key: "hist", name: "Histogram", color: "#26a69a", style: "hist" }, { key: "macd", name: "MACD", color: "#2962ff" },
              { key: "sig", name: "Signal", color: "#ff6d00" }],
      levels: [0],
      calc: (b, p) => {
        const s = src(b, p.source), m = zip(ema(s, p.fast), ema(s, p.slow), (x, y) => x - y);
        const first = m.findIndex((x) => x != null);
        const sg = first < 0 ? m.map(() => nan) : new Array(first).fill(nan).concat(ema(m.slice(first), p.signal));
        return { macd: m, sig: sg, hist: zip(m, sg, (x, y) => x - y) };
      },
      colors: { hist: (v, prev) => v >= 0 ? (prev != null && prev > v ? "#b2dfdb" : "#26a69a") : (prev != null && prev < v ? "#ffcdd2" : "#ff5252") } },
    { id: "stoch", name: "Stochastic", short: "Stoch", pane: "new", cat: "Dao động",
      inputs: [{ key: "k", label: "%K", type: "int", def: 14 }, { key: "ks", label: "Làm mượt %K", type: "int", def: 1 }, { key: "d", label: "%D", type: "int", def: 3 }],
      plots: [{ key: "k", name: "%K", color: "#2962ff" }, { key: "d", name: "%D", color: "#ff6d00" }], levels: [80, 20],
      calc: (b, p) => {
        const raw = stochCalc(b.map((x) => x.close), b.map((x) => x.high), b.map((x) => x.low), p.k);
        const k = p.ks > 1 ? sma(raw, p.ks) : raw;
        return { k, d: sma(k, p.d) };
      } },
    { id: "srsi", name: "Stochastic RSI", short: "Stoch RSI", pane: "new", cat: "Dao động",
      inputs: [{ key: "rsiLen", label: "Chu kỳ RSI", type: "int", def: 14 }, { key: "stLen", label: "Chu kỳ Stoch", type: "int", def: 14 },
               { key: "k", label: "%K", type: "int", def: 3 }, { key: "d", label: "%D", type: "int", def: 3 }, SRC],
      plots: [{ key: "k", name: "%K", color: "#2962ff" }, { key: "d", name: "%D", color: "#ff6d00" }], levels: [80, 20],
      calc: (b, p) => {
        const r = rsiCalc(src(b, p.source), p.rsiLen);
        const k = sma(stochCalc(r, r, r, p.stLen).map((v, i) => r[i] == null ? nan : v), p.k);
        return { k, d: sma(k, p.d) };
      } },
    { id: "cci", name: "Commodity Channel Index", short: "CCI", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 20), { key: "source", label: "Nguồn", type: "source", def: "hlc3" }],
      plots: [{ key: "v", name: "CCI", color: "#2962ff" }], levels: [100, 0, -100],
      calc: (b, p) => {
        const s = src(b, p.source), m = sma(s, p.length), r = new Array(b.length).fill(nan);
        for (let i = p.length - 1; i < s.length; i++) {
          let md = 0;
          for (let j = 0; j < p.length; j++) md += Math.abs(s[i - j] - m[i]);
          md /= p.length;
          r[i] = md === 0 ? 0 : (s[i] - m[i]) / (0.015 * md);
        }
        return { v: r };
      } },
    { id: "wr", name: "Williams %R", short: "%R", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "%R", color: "#7e57c2" }], levels: [-20, -80],
      calc: (b, p) => {
        const hh = highest(b.map((x) => x.high), p.length), ll = lowest(b.map((x) => x.low), p.length);
        return { v: b.map((x, i) => hh[i] == null || hh[i] === ll[i] ? nan : -100 * (hh[i] - x.close) / (hh[i] - ll[i])) };
      } },
    { id: "mom", name: "Momentum", short: "Mom", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 10), SRC], plots: [{ key: "v", name: "Mom", color: "#2962ff" }], levels: [0],
      calc: (b, p) => ({ v: change(src(b, p.source), p.length) }) },
    { id: "roc", name: "Rate Of Change", short: "ROC", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "ROC", color: "#2962ff" }], levels: [0],
      calc: (b, p) => { const s = src(b, p.source); return { v: s.map((v, i) => i < p.length || !s[i - p.length] ? nan : 100 * (v - s[i - p.length]) / s[i - p.length]) }; } },
    { id: "ao", name: "Awesome Oscillator", short: "AO", pane: "new", cat: "Dao động",
      inputs: [], plots: [{ key: "v", name: "AO", color: "#089981", style: "hist" }], levels: [0],
      calc: (b) => { const s = src(b, "hl2"); return { v: zip(sma(s, 5), sma(s, 34), (x, y) => x - y) }; },
      colors: { v: (v, prev) => prev != null && v < prev ? "#f23645" : "#089981" } },
    { id: "trix", name: "TRIX", short: "TRIX", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 18)], plots: [{ key: "v", name: "TRIX", color: "#f23645" }], levels: [0],
      calc: (b, p) => {
        const lg = b.map((x) => Math.log(x.close));
        const strip = (a) => { const f = a.findIndex((x) => x != null); return f < 0 ? a : new Array(f).fill(nan).concat(ema(a.slice(f), p.length)); };
        const e3 = strip(strip(ema(lg, p.length)));
        return { v: change(e3).map((v) => v == null ? nan : v * 10000) };
      } },
    { id: "atr", name: "Average True Range", short: "ATR", pane: "new", cat: "Biến động",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "ATR", color: "#b71c1c" }],
      calc: (b, p) => ({ v: atr(b, p.length) }) },
    { id: "bbw", name: "Bollinger BandWidth", short: "BBW", pane: "new", cat: "Biến động",
      inputs: [L("Chu kỳ", 20), { key: "mult", label: "Độ lệch chuẩn", type: "float", def: 2 }],
      plots: [{ key: "v", name: "BBW", color: "#2962ff" }],
      calc: (b, p) => { const s = src(b, "close"), m = sma(s, p.length), sd = stdev(s, p.length); return { v: zip(m, sd, (x, y) => x === 0 ? nan : 2 * p.mult * y / x) }; } },
    { id: "adx", name: "Directional Movement Index (ADX)", short: "DMI", pane: "new", cat: "Xu hướng",
      inputs: [{ key: "di", label: "Chu kỳ DI", type: "int", def: 14 }, { key: "adx", label: "Làm mượt ADX", type: "int", def: 14 }],
      plots: [{ key: "adx", name: "ADX", color: "#f50057", width: 2 }, { key: "plus", name: "+DI", color: "#2962ff" }, { key: "minus", name: "-DI", color: "#ff6d00" }],
      calc: (b, p) => {
        const pdm = b.map((x, i) => { if (!i) return 0; const u = x.high - b[i - 1].high, d = b[i - 1].low - x.low; return u > d && u > 0 ? u : 0; });
        const mdm = b.map((x, i) => { if (!i) return 0; const u = x.high - b[i - 1].high, d = b[i - 1].low - x.low; return d > u && d > 0 ? d : 0; });
        const t = rma(tr(b), p.di);
        const plus = zip(rma(pdm, p.di), t, (x, y) => y === 0 ? 0 : 100 * x / y);
        const minus = zip(rma(mdm, p.di), t, (x, y) => y === 0 ? 0 : 100 * x / y);
        const dx = zip(plus, minus, (x, y) => x + y === 0 ? 0 : 100 * Math.abs(x - y) / (x + y));
        const f = dx.findIndex((x) => x != null);
        const adx = f < 0 ? dx : new Array(f).fill(nan).concat(rma(dx.slice(f), p.adx));
        return { adx, plus, minus };
      } },
    { id: "mfi", name: "Money Flow Index", short: "MFI", pane: "new", cat: "Khối lượng",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "MFI", color: "#7e57c2" }], levels: [80, 20],
      calc: (b, p) => {
        const tp = src(b, "hlc3"), r = new Array(b.length).fill(nan);
        for (let i = p.length; i < b.length; i++) {
          let pos = 0, neg = 0;
          for (let j = i - p.length + 1; j <= i; j++) {
            const f = tp[j] * b[j].volume;
            if (tp[j] > tp[j - 1]) pos += f; else if (tp[j] < tp[j - 1]) neg += f;
          }
          r[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
        }
        return { v: r };
      } },
    { id: "obv", name: "On Balance Volume", short: "OBV", pane: "new", cat: "Khối lượng",
      inputs: [], plots: [{ key: "v", name: "OBV", color: "#2962ff" }],
      calc: (b) => { let s = 0; return { v: b.map((x, i) => { if (i) s += x.close > b[i - 1].close ? x.volume : x.close < b[i - 1].close ? -x.volume : 0; return s; }) }; } },
    { id: "cmf", name: "Chaikin Money Flow", short: "CMF", pane: "new", cat: "Khối lượng",
      inputs: [L("Chu kỳ", 20)], plots: [{ key: "v", name: "CMF", color: "#43a047" }], levels: [0],
      calc: (b, p) => {
        const mfv = b.map((x) => x.high === x.low ? 0 : ((x.close - x.low) - (x.high - x.close)) / (x.high - x.low) * x.volume);
        return { v: zip(sma(mfv, p.length), sma(b.map((x) => x.volume), p.length), (x, y) => y === 0 ? 0 : x / y) };
      } },

    // ===================== Bo sung: duong trung binh =====================
    { id: "smma", name: "Smoothed Moving Average", short: "SMMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 7), SRC], plots: [{ key: "v", name: "SMMA", color: "#673ab7" }],
      calc: (b, p) => ({ v: rma(src(b, p.source), p.length) }) },
    { id: "dema", name: "Double EMA", short: "DEMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "DEMA", color: "#43a047" }],
      calc: (b, p) => { const e1 = ema(src(b, p.source), p.length), e2 = ema(e1, p.length); return { v: zip(e1, e2, (x, y) => 2 * x - y) }; } },
    { id: "tema", name: "Triple EMA", short: "TEMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "TEMA", color: "#2962ff" }],
      calc: (b, p) => {
        const e1 = ema(src(b, p.source), p.length), e2 = ema(e1, p.length), e3 = ema(e2, p.length);
        return { v: e1.map((x, i) => x == null || e2[i] == null || e3[i] == null ? nan : 3 * (x - e2[i]) + e3[i]) };
      } },
    { id: "lsma", name: "Least Squares Moving Average", short: "LSMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 25), { key: "off", label: "Offset", type: "int", def: 0, min: 0 }, SRC], plots: [{ key: "v", name: "LSMA", color: "#2962ff" }],
      calc: (b, p) => ({ v: linreg(src(b, p.source), p.length, p.off) }) },
    { id: "alma", name: "Arnaud Legoux Moving Average", short: "ALMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 9), { key: "offset", label: "Offset", type: "float", def: 0.85 }, { key: "sigma", label: "Sigma", type: "float", def: 6 }, SRC],
      plots: [{ key: "v", name: "ALMA", color: "#2962ff" }],
      calc: (b, p) => {
        const s = src(b, p.source), n = p.length, m = p.offset * (n - 1), sg = n / p.sigma, r = new Array(s.length).fill(nan);
        const w = []; let ws = 0;
        for (let k = 0; k < n; k++) { const x = Math.exp(-((k - m) ** 2) / (2 * sg * sg)); w.push(x); ws += x; }
        for (let i = n - 1; i < s.length; i++) { let t = 0; for (let k = 0; k < n; k++) t += w[k] * s[i - n + 1 + k]; r[i] = t / ws; }
        return { v: r };
      } },
    { id: "kama", name: "Kaufman Adaptive Moving Average", short: "KAMA", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 10), { key: "fast", label: "Nhanh", type: "int", def: 2 }, { key: "slow", label: "Chậm", type: "int", def: 30 }, SRC],
      plots: [{ key: "v", name: "KAMA", color: "#f57c00" }],
      calc: (b, p) => {
        const s = src(b, p.source), n = p.length, f = 2 / (p.fast + 1), sl = 2 / (p.slow + 1), r = new Array(s.length).fill(nan);
        let k = null;
        for (let i = n; i < s.length; i++) {
          let vol = 0;
          for (let j = i - n + 1; j <= i; j++) vol += Math.abs(s[j] - s[j - 1]);
          const er = vol ? Math.abs(s[i] - s[i - n]) / vol : 0, sc = (er * (f - sl) + sl) ** 2;
          k = k == null ? s[i] : k + sc * (s[i] - k);
          r[i] = k;
        }
        return { v: r };
      } },
    { id: "mcg", name: "McGinley Dynamic", short: "McGinley", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 14), SRC], plots: [{ key: "v", name: "McGinley", color: "#00897b" }],
      calc: (b, p) => {
        const s = src(b, p.source), e = ema(s, p.length), r = new Array(s.length).fill(nan);
        let mg = null;
        for (let i = 0; i < s.length; i++) {
          if (mg == null) { if (e[i] != null) mg = e[i]; }
          else mg = mg + (s[i] - mg) / (p.length * Math.pow(s[i] / mg, 4));
          r[i] = mg;
        }
        return { v: r };
      } },
    { id: "median", name: "Median", short: "Median", pane: "main", cat: "Đường trung bình",
      inputs: [L("Chu kỳ", 3), { key: "source", label: "Nguồn", type: "source", def: "hl2" }], plots: [{ key: "v", name: "Median", color: "#ff6d00" }],
      calc: (b, p) => ({ v: median(src(b, p.source), p.length) }) },
    { id: "macross", name: "MA Cross", short: "MA Cross", pane: "main", cat: "Đường trung bình",
      inputs: [{ key: "fast", label: "Nhanh", type: "int", def: 9 }, { key: "slow", label: "Chậm", type: "int", def: 21 },
               { key: "type", label: "Loại MA", type: "select", def: "sma", options: MA_TYPES }],
      plots: [{ key: "f", name: "Nhanh", color: "#43a047" }, { key: "s", name: "Chậm", color: "#f23645" }],
      calc: (b, p) => { const c = src(b, "close"); return { f: maBy(p.type, c, p.fast, b), s: maBy(p.type, c, p.slow, b) }; } },
    { id: "ribbon", name: "Moving Average Ribbon", short: "MA Ribbon", pane: "main", cat: "Đường trung bình",
      inputs: [{ key: "type", label: "Loại MA", type: "select", def: "ema", options: MA_TYPES },
               { key: "l1", label: "MA 1", type: "int", def: 20 }, { key: "l2", label: "MA 2", type: "int", def: 50 },
               { key: "l3", label: "MA 3", type: "int", def: 100 }, { key: "l4", label: "MA 4", type: "int", def: 200 }],
      plots: [{ key: "a", name: "MA 1", color: "#f6c309" }, { key: "b", name: "MA 2", color: "#fb9800" }, { key: "c", name: "MA 3", color: "#fb6500" }, { key: "d", name: "MA 4", color: "#f60c0c" }],
      calc: (b, p) => { const c = src(b, "close"); return { a: maBy(p.type, c, p.l1, b), b: maBy(p.type, c, p.l2, b), c: maBy(p.type, c, p.l3, b), d: maBy(p.type, c, p.l4, b) }; } },
    { id: "gmma", name: "Guppy Multiple Moving Average", short: "GMMA", pane: "main", cat: "Đường trung bình",
      inputs: [],
      plots: [3, 5, 8, 10, 12, 15].map((n, i) => ({ key: "s" + n, name: "EMA " + n, color: ["#00bcd4", "#26c6da", "#4dd0e1", "#2196f3", "#42a5f5", "#64b5f6"][i] }))
        .concat([30, 35, 40, 45, 50, 60].map((n, i) => ({ key: "l" + n, name: "EMA " + n, color: ["#f23645", "#ef5350", "#e57373", "#ff7043", "#ff8a65", "#ffab91"][i] }))),
      calc: (b) => { const c = src(b, "close"), o = {}; [3, 5, 8, 10, 12, 15].forEach((n) => (o["s" + n] = ema(c, n))); [30, 35, 40, 45, 50, 60].forEach((n) => (o["l" + n] = ema(c, n))); return o; } },
    { id: "alligator", name: "Williams Alligator", short: "Alligator", pane: "main", cat: "Đường trung bình",
      inputs: [{ key: "jaw", label: "Hàm (Jaw)", type: "int", def: 13 }, { key: "teeth", label: "Răng (Teeth)", type: "int", def: 8 }, { key: "lips", label: "Môi (Lips)", type: "int", def: 5 },
               { key: "jo", label: "Dịch Jaw", type: "int", def: 8 }, { key: "to", label: "Dịch Teeth", type: "int", def: 5 }, { key: "lo", label: "Dịch Lips", type: "int", def: 3 }],
      plots: [{ key: "jaw", name: "Jaw", color: "#2962ff" }, { key: "teeth", name: "Teeth", color: "#e91e63" }, { key: "lips", name: "Lips", color: "#66bb6a" }],
      calc: (b, p) => { const s = src(b, "hl2"); return { jaw: shift(rma(s, p.jaw), p.jo), teeth: shift(rma(s, p.teeth), p.to), lips: shift(rma(s, p.lips), p.lo) }; } },

    // ===================== Bo sung: dai gia / kenh =====================
    { id: "mac", name: "Moving Average Channel", short: "MAC", pane: "main", cat: "Dải giá / kênh",
      inputs: [{ key: "up", label: "Chu kỳ trên", type: "int", def: 20 }, { key: "dn", label: "Chu kỳ dưới", type: "int", def: 20 }],
      plots: [{ key: "u", name: "Upper", color: "#2962ff" }, { key: "l", name: "Lower", color: "#f23645" }],
      calc: (b, p) => ({ u: sma(b.map((x) => x.high), p.up), l: sma(b.map((x) => x.low), p.dn) }) },
    { id: "lrc", name: "Linear Regression Channel", short: "LinReg", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Số nến", 100), { key: "dev", label: "Độ lệch", type: "float", def: 2 }, SRC],
      plots: [{ key: "u", name: "Upper", color: "#2962ff" }, { key: "m", name: "Basis", color: "#f23645" }, { key: "l", name: "Lower", color: "#2962ff" }],
      calc: (b, p) => {
        const s = src(b, p.source), N = s.length, n = Math.min(p.length, N), u = new Array(N).fill(nan), m = u.slice(), l = u.slice();
        if (n < 2) return { u, m, l };
        let sx = 0, sy = 0, sxy = 0, sxx = 0;
        for (let j = 0; j < n; j++) { const y = s[N - n + j]; sx += j; sy += y; sxy += j * y; sxx += j * j; }
        const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx), icp = (sy - slope * sx) / n;
        let dv = 0;
        for (let j = 0; j < n; j++) dv += (s[N - n + j] - (icp + slope * j)) ** 2;
        const sd = Math.sqrt(dv / n) * p.dev;
        for (let j = 0; j < n; j++) { const v = icp + slope * j; m[N - n + j] = v; u[N - n + j] = v + sd; l[N - n + j] = v - sd; }
        return { u, m, l };
      } },
    { id: "ckstop", name: "Chande Kroll Stop", short: "CKS", pane: "main", cat: "Dải giá / kênh",
      inputs: [{ key: "p", label: "ATR chu kỳ", type: "int", def: 10 }, { key: "x", label: "Hệ số ATR", type: "float", def: 1 }, { key: "q", label: "Chu kỳ dừng", type: "int", def: 9 }],
      plots: [{ key: "s", name: "Stop Short", color: "#f23645" }, { key: "l", name: "Stop Long", color: "#089981" }],
      calc: (b, p) => {
        const a = atr(b, p.p);
        const fh = zip(highest(b.map((x) => x.high), p.p), a, (h, v) => h - p.x * v);
        const fl = zip(lowest(b.map((x) => x.low), p.p), a, (lo, v) => lo + p.x * v);
        const hi = (arr, n) => arr.map((v, i) => { if (i < n - 1) return nan; let m = -Infinity; for (let j = 0; j < n; j++) { if (arr[i - j] == null) return nan; m = Math.max(m, arr[i - j]); } return m; });
        const lo = (arr, n) => arr.map((v, i) => { if (i < n - 1) return nan; let m = Infinity; for (let j = 0; j < n; j++) { if (arr[i - j] == null) return nan; m = Math.min(m, arr[i - j]); } return m; });
        return { s: hi(fh, p.q), l: lo(fl, p.q) };
      } },
    { id: "vstop", name: "Volatility Stop", short: "VStop", pane: "main", cat: "Dải giá / kênh",
      inputs: [L("Chu kỳ", 20), { key: "mult", label: "Hệ số ATR", type: "float", def: 2 }, SRC],
      plots: [{ key: "v", name: "VStop", color: "#089981", style: "dots", radius: 2 }],
      calc: (b, p) => {
        const s = src(b, p.source), a = atr(b, p.length), r = new Array(s.length).fill(nan), up = new Array(s.length).fill(true);
        let mx = null, mn = null, upTrend = true, stop = null;
        for (let i = 0; i < s.length; i++) {
          if (a[i] == null) continue;
          const am = a[i] * p.mult;
          mx = mx == null ? s[i] : Math.max(mx, s[i]); mn = mn == null ? s[i] : Math.min(mn, s[i]);
          stop = stop == null ? (upTrend ? mx - am : mn + am) : upTrend ? Math.max(stop, mx - am) : Math.min(stop, mn + am);
          const nu = s[i] - stop >= 0;
          if (nu !== upTrend) { mx = s[i]; mn = s[i]; stop = nu ? mx - am : mn + am; }
          upTrend = nu; r[i] = stop; up[i] = upTrend;
        }
        return { v: r, _up: up };
      },
      colors: { v: (v, prev, i, d) => d._up && d._up[i] ? "#089981" : "#f23645" } },

    // ===================== Bo sung: pivot & cau truc =====================
    { id: "pivots", name: "Pivot Points Standard", short: "Pivots", pane: "main", cat: "Pivot & cấu trúc",
      inputs: [{ key: "type", label: "Kiểu", type: "select", def: "trad", options: [["trad", "Traditional"], ["fib", "Fibonacci"], ["woodie", "Woodie"], ["classic", "Classic"], ["cam", "Camarilla"]] },
               { key: "tf", label: "Khung", type: "select", def: "auto", options: [["auto", "Tự động"], ["D", "Ngày"], ["W", "Tuần"], ["M", "Tháng"], ["Y", "Năm"]] }],
      plots: [{ key: "r3", name: "R3", color: "#f23645", style: "step" }, { key: "r2", name: "R2", color: "#f23645", style: "step" }, { key: "r1", name: "R1", color: "#f23645", style: "step" },
              { key: "p", name: "P", color: "#ff9800", style: "step" },
              { key: "s1", name: "S1", color: "#089981", style: "step" }, { key: "s2", name: "S2", color: "#089981", style: "step" }, { key: "s3", name: "S3", color: "#089981", style: "step" }],
      calc: (b, p) => {
        const mode = p.tf === "auto" ? autoPeriod(b) : p.tf, out = {};
        ["r3", "r2", "r1", "p", "s1", "s2", "s3"].forEach((k) => (out[k] = new Array(b.length).fill(nan)));
        let key = null, cur = null, prev = null;
        for (let i = 0; i < b.length; i++) {
          const k = periodKey(b[i].time, mode);
          if (k !== key) { prev = cur; key = k; cur = { h: b[i].high, l: b[i].low, c: b[i].close, o: b[i].open }; }
          else { cur.h = Math.max(cur.h, b[i].high); cur.l = Math.min(cur.l, b[i].low); cur.c = b[i].close; }
          if (!prev) continue;
          const H = prev.h, Lo = prev.l, C = prev.c, R = H - Lo;
          let P = (H + Lo + C) / 3, lv;
          if (p.type === "fib") lv = [P + R, P + 0.618 * R, P + 0.382 * R, P - 0.382 * R, P - 0.618 * R, P - R];
          else if (p.type === "woodie") { P = (H + Lo + 2 * cur.o) / 4; lv = [H + 2 * (P - Lo), P + R, 2 * P - Lo, 2 * P - H, P - R, Lo - 2 * (H - P)]; }
          else if (p.type === "classic") lv = [P + 2 * R, P + R, 2 * P - Lo, 2 * P - H, P - R, P - 2 * R];
          else if (p.type === "cam") lv = [C + R * 1.1 / 4, C + R * 1.1 / 6, C + R * 1.1 / 12, C - R * 1.1 / 12, C - R * 1.1 / 6, C - R * 1.1 / 4];
          else lv = [H + 2 * (P - Lo), P + R, 2 * P - Lo, 2 * P - H, P - R, Lo - 2 * (H - P)];
          out.r3[i] = lv[0]; out.r2[i] = lv[1]; out.r1[i] = lv[2]; out.p[i] = P; out.s1[i] = lv[3]; out.s2[i] = lv[4]; out.s3[i] = lv[5];
        }
        return out;
      } },
    { id: "pivhl", name: "Pivot Points High Low", short: "Pivots HL", pane: "main", cat: "Pivot & cấu trúc",
      inputs: [{ key: "left", label: "Số nến trái", type: "int", def: 10 }, { key: "right", label: "Số nến phải", type: "int", def: 10 }],
      plots: [{ key: "h", name: "Pivot High", color: "#f23645", style: "dots", radius: 3 }, { key: "l", name: "Pivot Low", color: "#089981", style: "dots", radius: 3 }],
      calc: (b, p) => {
        const h = new Array(b.length).fill(nan), l = h.slice();
        for (let i = p.left; i < b.length - p.right; i++) {
          let isH = true, isL = true;
          for (let j = i - p.left; j <= i + p.right && (isH || isL); j++) {
            if (j === i) continue;
            if (b[j].high >= b[i].high) isH = false;
            if (b[j].low <= b[i].low) isL = false;
          }
          if (isH) h[i] = b[i].high;
          if (isL) l[i] = b[i].low;
        }
        return { h, l };
      } },
    { id: "fractals", name: "Williams Fractals", short: "Fractals", pane: "main", cat: "Pivot & cấu trúc",
      inputs: [{ key: "n", label: "Chu kỳ", type: "int", def: 2 }],
      plots: [{ key: "up", name: "Fractal trên", color: "#f23645", style: "dots", radius: 3 }, { key: "dn", name: "Fractal dưới", color: "#089981", style: "dots", radius: 3 }],
      calc: (b, p) => {
        const up = new Array(b.length).fill(nan), dn = up.slice(), n = p.n;
        for (let i = n; i < b.length - n; i++) {
          let u = true, d = true;
          for (let k = 1; k <= n; k++) {
            if (!(b[i].high > b[i - k].high && b[i].high > b[i + k].high)) u = false;
            if (!(b[i].low < b[i - k].low && b[i].low < b[i + k].low)) d = false;
          }
          if (u) up[i] = b[i].high;
          if (d) dn[i] = b[i].low;
        }
        return { up, dn };
      } },
    { id: "zigzag", name: "Zig Zag", short: "ZigZag", pane: "main", cat: "Pivot & cấu trúc",
      inputs: [{ key: "dev", label: "Độ lệch (%)", type: "float", def: 0.5 }],
      plots: [{ key: "v", name: "ZigZag", color: "#2962ff", width: 2 }],
      calc: (b, p) => {
        const dev = p.dev / 100, piv = [[0, b.length ? b[0].close : 0]];
        let dir = 0, ei = 0, ev = b.length ? b[0].close : 0;
        for (let i = 1; i < b.length; i++) {
          const hi = b[i].high, lo = b[i].low;
          if (dir >= 0) {
            if (dir === 0 && lo <= ev * (1 - dev)) { dir = -1; ei = i; ev = lo; continue; }
            if (hi >= ev || (dir === 0 && hi >= piv[0][1] * (1 + dev))) { if (dir === 0) dir = 1; if (hi >= ev) { ev = hi; ei = i; } }
            else if (dir === 1 && lo <= ev * (1 - dev)) { piv.push([ei, ev]); dir = -1; ev = lo; ei = i; }
          } else {
            if (lo <= ev) { ev = lo; ei = i; }
            else if (hi >= ev * (1 + dev)) { piv.push([ei, ev]); dir = 1; ev = hi; ei = i; }
          }
        }
        piv.push([ei, ev]);
        const r = new Array(b.length).fill(nan);
        for (let k = 1; k < piv.length; k++) {
          const [i0, v0] = piv[k - 1], [i1, v1] = piv[k];
          for (let i = i0; i <= i1; i++) r[i] = i1 === i0 ? v1 : v0 + (v1 - v0) * (i - i0) / (i1 - i0);
        }
        return { v: r };
      } },

    // ===================== Bo sung: xu huong =====================
    { id: "adxonly", name: "Average Directional Index", short: "ADX", pane: "new", cat: "Xu hướng",
      inputs: [{ key: "adx", label: "Làm mượt ADX", type: "int", def: 14 }, { key: "di", label: "Chu kỳ DI", type: "int", def: 14 }],
      plots: [{ key: "adx", name: "ADX", color: "#f50057", width: 2 }],
      calc: (b, p) => ({ adx: IND.find((x) => x.id === "adx").calc(b, p).adx }) },
    { id: "aroon", name: "Aroon", short: "Aroon", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "up", name: "Aroon Up", color: "#ff6d00" }, { key: "dn", name: "Aroon Down", color: "#2962ff" }],
      calc: (b, p) => ({
        up: barsSince(b.map((x) => x.high), p.length, (a, c) => a >= c).map((k) => k == null ? nan : 100 * (p.length - k) / p.length),
        dn: barsSince(b.map((x) => x.low), p.length, (a, c) => a <= c).map((k) => k == null ? nan : 100 * (p.length - k) / p.length) }) },
    { id: "vortex", name: "Vortex Indicator", short: "VI", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "p", name: "VI+", color: "#2962ff" }, { key: "m", name: "VI-", color: "#f23645" }],
      calc: (b, p) => {
        const vmp = b.map((x, i) => i ? Math.abs(x.high - b[i - 1].low) : nan), vmm = b.map((x, i) => i ? Math.abs(x.low - b[i - 1].high) : nan);
        const st = sum(tr(b), p.length);
        return { p: zip(sum(vmp, p.length), st, (x, y) => y ? x / y : nan), m: zip(sum(vmm, p.length), st, (x, y) => y ? x / y : nan) };
      } },
    { id: "trendstr", name: "Trend Strength Index", short: "TSI Trend", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "TSI", color: "#2962ff" }], levels: [0],
      calc: (b, p) => ({ v: correl(src(b, "close"), b.map((x, i) => i), p.length) }) },
    { id: "chop", name: "Choppiness Index", short: "CHOP", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "CHOP", color: "#2962ff" }], levels: [61.8, 38.2],
      calc: (b, p) => {
        const s = sum(tr(b), p.length), hh = highest(b.map((x) => x.high), p.length), ll = lowest(b.map((x) => x.low), p.length);
        return { v: s.map((v, i) => v == null || hh[i] == null || hh[i] === ll[i] ? nan : 100 * Math.log10(v / (hh[i] - ll[i])) / Math.log10(p.length)) };
      } },
    { id: "chopzone", name: "Chop Zone", short: "Chop Zone", pane: "new", cat: "Xu hướng",
      inputs: [], plots: [{ key: "v", name: "Chop Zone", color: "#fdd835", style: "hist" }],
      calc: (b) => {
        const c = src(b, "close"), avg = src(b, "hlc3"), hh = highest(b.map((x) => x.high), 30), ll = lowest(b.map((x) => x.low), 30), e = ema(c, 34);
        const ang = b.map((x, i) => {
          if (!i || e[i] == null || e[i - 1] == null || hh[i] == null || hh[i] === ll[i]) return nan;
          const span = 25 / (hh[i] - ll[i]) * ll[i], y2 = (e[i - 1] - e[i]) / avg[i] * span;
          const a = Math.round(180 * Math.acos(1 / Math.sqrt(1 + y2 * y2)) / Math.PI);
          return y2 > 0 ? -a : a;
        });
        return { v: ang.map((a) => a == null ? nan : 1), _a: ang };
      },
      colors: { v: (v, prev, i, d) => { const a = d._a[i]; return a >= 5 ? "#26c6da" : a >= 3.57 ? "#43a047" : a >= 2.14 ? "#a5d6a7" : a >= 0.71 ? "#009688"
        : a <= -5 ? "#d50000" : a <= -3.57 ? "#e91e63" : a <= -2.14 ? "#ff6d00" : a <= -0.71 ? "#ffb74d" : "#fdd835"; } } },
    { id: "massi", name: "Mass Index", short: "Mass", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 10)], plots: [{ key: "v", name: "Mass Index", color: "#2962ff" }],
      calc: (b, p) => { const span = b.map((x) => x.high - x.low), e1 = ema(span, 9), e2 = ema(e1, 9); return { v: sum(zip(e1, e2, (x, y) => y ? x / y : nan), p.length) }; } },
    { id: "dpo", name: "Detrended Price Oscillator", short: "DPO", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 21)], plots: [{ key: "v", name: "DPO", color: "#43a047" }], levels: [0],
      calc: (b, p) => { const c = src(b, "close"), m = shift(sma(c, p.length), Math.floor(p.length / 2) + 1); return { v: zip(c, m, (x, y) => x - y) }; } },
    { id: "bbp", name: "Bull Bear Power", short: "BBP", pane: "new", cat: "Xu hướng",
      inputs: [L("Chu kỳ", 13)], plots: [{ key: "v", name: "BBP", color: "#089981", style: "hist" }], levels: [0],
      calc: (b, p) => { const e = ema(src(b, "close"), p.length); return { v: b.map((x, i) => e[i] == null ? nan : x.high + x.low - 2 * e[i]) }; },
      colors: { v: (v, prev) => v >= 0 ? (prev != null && v < prev ? "#b2dfdb" : "#26a69a") : (prev != null && v > prev ? "#ffcdd2" : "#ff5252") } },

    // ===================== Bo sung: dao dong =====================
    { id: "cmo", name: "Chande Momentum Oscillator", short: "ChandeMO", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "CMO", color: "#2962ff" }], levels: [50, 0, -50],
      calc: (b, p) => {
        const m = change(src(b, p.source)), u = sum(m.map((v) => v == null ? nan : Math.max(v, 0)), p.length), d = sum(m.map((v) => v == null ? nan : Math.max(-v, 0)), p.length);
        return { v: zip(u, d, (x, y) => x + y ? 100 * (x - y) / (x + y) : 0) };
      } },
    { id: "crsi", name: "Connors RSI", short: "CRSI", pane: "new", cat: "Dao động",
      inputs: [{ key: "rsi", label: "RSI", type: "int", def: 3 }, { key: "ud", label: "Chuỗi tăng/giảm", type: "int", def: 2 }, { key: "roc", label: "ROC Rank", type: "int", def: 100 }],
      plots: [{ key: "v", name: "CRSI", color: "#2962ff" }], levels: [70, 30],
      calc: (b, p) => {
        const c = src(b, "close"); let st = 0;
        const streak = c.map((v, i) => { if (!i) return 0; st = v > c[i - 1] ? (st > 0 ? st + 1 : 1) : v < c[i - 1] ? (st < 0 ? st - 1 : -1) : 0; return st; });
        const r1 = rsiCalc(c, p.rsi), r2 = rsiCalc(streak, p.ud), r3 = prank(roc(c, 1), p.roc);
        return { v: r1.map((v, i) => v == null || r2[i] == null || r3[i] == null ? nan : (v + r2[i] + r3[i]) / 3) };
      } },
    { id: "fisher", name: "Fisher Transform", short: "Fisher", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 9)], plots: [{ key: "f", name: "Fisher", color: "#2962ff" }, { key: "t", name: "Trigger", color: "#ff6d00" }], levels: [1.5, 0.75, 0, -0.75, -1.5],
      calc: (b, p) => {
        const s = src(b, "hl2"), hh = highest(s, p.length), ll = lowest(s, p.length), f = new Array(s.length).fill(nan), t = f.slice();
        let val = 0, fish = 0;
        for (let i = 0; i < s.length; i++) {
          if (hh[i] == null) continue;
          val = 0.66 * ((s[i] - ll[i]) / Math.max(hh[i] - ll[i], 0.001) - 0.5) + 0.67 * val;
          val = Math.max(-0.999, Math.min(0.999, val));
          const prev = fish;
          fish = 0.5 * Math.log((1 + val) / Math.max(1 - val, 0.001)) + 0.5 * fish;
          f[i] = fish; t[i] = prev;
        }
        return { f, t };
      } },
    { id: "kst", name: "Know Sure Thing", short: "KST", pane: "new", cat: "Dao động",
      inputs: [{ key: "r1", label: "ROC 1", type: "int", def: 10 }, { key: "r2", label: "ROC 2", type: "int", def: 15 }, { key: "r3", label: "ROC 3", type: "int", def: 20 }, { key: "r4", label: "ROC 4", type: "int", def: 30 },
               { key: "s1", label: "SMA 1", type: "int", def: 10 }, { key: "s2", label: "SMA 2", type: "int", def: 10 }, { key: "s3", label: "SMA 3", type: "int", def: 10 }, { key: "s4", label: "SMA 4", type: "int", def: 15 },
               { key: "sig", label: "Tín hiệu", type: "int", def: 9 }],
      plots: [{ key: "k", name: "KST", color: "#089981" }, { key: "s", name: "Signal", color: "#f23645" }], levels: [0],
      calc: (b, p) => {
        const c = src(b, "close"), a = [sma(roc(c, p.r1), p.s1), sma(roc(c, p.r2), p.s2), sma(roc(c, p.r3), p.s3), sma(roc(c, p.r4), p.s4)];
        const k = c.map((v, i) => a.some((x) => x[i] == null) ? nan : a[0][i] + 2 * a[1][i] + 3 * a[2][i] + 4 * a[3][i]);
        return { k, s: sma(k, p.sig) };
      } },
    { id: "ppo", name: "Price Oscillator (PPO)", short: "PPO", pane: "new", cat: "Dao động",
      inputs: [{ key: "fast", label: "Nhanh", type: "int", def: 12 }, { key: "slow", label: "Chậm", type: "int", def: 26 }, { key: "sig", label: "Tín hiệu", type: "int", def: 9 }, SRC],
      plots: [{ key: "h", name: "Histogram", color: "#26a69a", style: "hist" }, { key: "p", name: "PPO", color: "#2962ff" }, { key: "s", name: "Signal", color: "#ff6d00" }], levels: [0],
      calc: (b, p) => { const s = src(b, p.source), sl = ema(s, p.slow), v = zip(ema(s, p.fast), sl, (x, y) => y ? (x - y) / y * 100 : nan), sg = ema(v, p.sig); return { p: v, s: sg, h: zip(v, sg, (x, y) => x - y) }; },
      colors: { h: (v, prev) => v >= 0 ? (prev != null && prev > v ? "#b2dfdb" : "#26a69a") : (prev != null && prev < v ? "#ffcdd2" : "#ff5252") } },
    { id: "rvgi", name: "Relative Vigor Index", short: "RVGI", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 10)], plots: [{ key: "r", name: "RVGI", color: "#089981" }, { key: "s", name: "Signal", color: "#f23645" }], levels: [0],
      calc: (b, p) => {
        const r = zip(sum(swma(b.map((x) => x.close - x.open)), p.length), sum(swma(b.map((x) => x.high - x.low)), p.length), (x, y) => y ? x / y : nan);
        return { r, s: swma(r) };
      } },
    { id: "rci", name: "Rank Correlation Index", short: "RCI", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 9), SRC], plots: [{ key: "v", name: "RCI", color: "#2962ff" }], levels: [80, 0, -80],
      calc: (b, p) => {
        const s = src(b, p.source), n = p.length, r = new Array(s.length).fill(nan);
        for (let i = n - 1; i < s.length; i++) {
          const w = [];
          for (let k = 0; k < n; k++) w.push({ v: s[i - k], t: k + 1 });
          const sorted = w.slice().sort((a, c) => c.v - a.v);
          let d2 = 0;
          w.forEach((x) => { const ties = sorted.map((y, j) => y.v === x.v ? j + 1 : 0).filter(Boolean); const pr = ties.reduce((a, c) => a + c, 0) / ties.length; d2 += (x.t - pr) ** 2; });
          r[i] = (1 - 6 * d2 / (n * (n * n - 1))) * 100;
        }
        return { v: r };
      } },
    { id: "smi", name: "Stochastic Momentum Index", short: "SMI", pane: "new", cat: "Dao động",
      inputs: [{ key: "k", label: "%K", type: "int", def: 10 }, { key: "d", label: "%D", type: "int", def: 3 }, { key: "e", label: "EMA", type: "int", def: 3 }],
      plots: [{ key: "s", name: "SMI", color: "#2962ff" }, { key: "g", name: "Signal", color: "#ff6d00" }], levels: [40, 0, -40],
      calc: (b, p) => {
        const hh = highest(b.map((x) => x.high), p.k), ll = lowest(b.map((x) => x.low), p.k);
        const diff = zip(hh, ll, (h, l) => h - l), rd = b.map((x, i) => hh[i] == null ? nan : x.close - (hh[i] + ll[i]) / 2);
        const s = zip(dsmooth(rd, p.d, p.d), dsmooth(diff, p.d, p.d), (x, y) => y ? x / (y / 2) * 100 : 0);
        return { s, g: ema(s, p.e) };
      } },
    { id: "smiei", name: "SMI Ergodic Indicator", short: "SMII", pane: "new", cat: "Dao động",
      inputs: [{ key: "long", label: "Dài", type: "int", def: 20 }, { key: "short", label: "Ngắn", type: "int", def: 5 }, { key: "sig", label: "Tín hiệu", type: "int", def: 5 }],
      plots: [{ key: "e", name: "SMI", color: "#2962ff" }, { key: "s", name: "Signal", color: "#ff6d00" }], levels: [0],
      calc: (b, p) => { const e = tsiRaw(src(b, "close"), p.short, p.long); return { e, s: ema(e, p.sig) }; } },
    { id: "smieo", name: "SMI Ergodic Oscillator", short: "SMIO", pane: "new", cat: "Dao động",
      inputs: [{ key: "long", label: "Dài", type: "int", def: 20 }, { key: "short", label: "Ngắn", type: "int", def: 5 }, { key: "sig", label: "Tín hiệu", type: "int", def: 5 }],
      plots: [{ key: "v", name: "SMIO", color: "#ff5252", style: "hist" }], levels: [0],
      calc: (b, p) => { const e = tsiRaw(src(b, "close"), p.short, p.long); return { v: zip(e, ema(e, p.sig), (x, y) => x - y) }; },
      colors: { v: (v, prev) => v >= 0 ? (prev != null && prev > v ? "#b2dfdb" : "#26a69a") : (prev != null && prev < v ? "#ffcdd2" : "#ff5252") } },
    { id: "tsi", name: "True Strength Index", short: "TSI", pane: "new", cat: "Dao động",
      inputs: [{ key: "long", label: "Dài", type: "int", def: 25 }, { key: "short", label: "Ngắn", type: "int", def: 13 }, { key: "sig", label: "Tín hiệu", type: "int", def: 13 }],
      plots: [{ key: "t", name: "TSI", color: "#2962ff" }, { key: "s", name: "Signal", color: "#f23645" }], levels: [0],
      calc: (b, p) => { const t = tsiRaw(src(b, "close"), p.short, p.long).map((v) => v == null ? nan : 100 * v); return { t, s: ema(t, p.sig) }; } },
    { id: "uo", name: "Ultimate Oscillator", short: "UO", pane: "new", cat: "Dao động",
      inputs: [{ key: "f", label: "Nhanh", type: "int", def: 7 }, { key: "m", label: "Trung", type: "int", def: 14 }, { key: "s", label: "Chậm", type: "int", def: 28 }],
      plots: [{ key: "v", name: "UO", color: "#f23645" }], levels: [70, 30],
      calc: (b, p) => {
        const bp = b.map((x, i) => i ? x.close - Math.min(x.low, b[i - 1].close) : nan), t = b.map((x, i) => i ? Math.max(x.high, b[i - 1].close) - Math.min(x.low, b[i - 1].close) : nan);
        const av = (n) => zip(sum(bp, n), sum(t, n), (x, y) => y ? x / y : 0);
        const a = av(p.f), m = av(p.m), s = av(p.s);
        return { v: a.map((x, i) => x == null || m[i] == null || s[i] == null ? nan : 100 * (4 * x + 2 * m[i] + s[i]) / 7) };
      } },
    { id: "coppock", name: "Coppock Curve", short: "Coppock", pane: "new", cat: "Dao động",
      inputs: [{ key: "wma", label: "WMA", type: "int", def: 10 }, { key: "long", label: "ROC dài", type: "int", def: 14 }, { key: "short", label: "ROC ngắn", type: "int", def: 11 }],
      plots: [{ key: "v", name: "Coppock", color: "#2962ff" }], levels: [0],
      calc: (b, p) => { const c = src(b, "close"); return { v: wma(zip(roc(c, p.long), roc(c, p.short), (x, y) => x + y), p.wma) }; } },
    { id: "pctb", name: "Bollinger Bands %B", short: "%B", pane: "new", cat: "Dao động",
      inputs: [L("Chu kỳ", 20), SRC, { key: "mult", label: "Độ lệch chuẩn", type: "float", def: 2 }],
      plots: [{ key: "v", name: "%B", color: "#26a69a" }], levels: [1, 0.5, 0],
      calc: (b, p) => { const s = src(b, p.source), m = sma(s, p.length), sd = stdev(s, p.length); return { v: s.map((v, i) => m[i] == null || !sd[i] ? nan : (v - (m[i] - p.mult * sd[i])) / (2 * p.mult * sd[i])) }; } },
    { id: "bop", name: "Balance of Power", short: "BOP", pane: "new", cat: "Dao động",
      inputs: [], plots: [{ key: "v", name: "BOP", color: "#f23645" }], levels: [0],
      calc: (b) => ({ v: b.map((x) => x.high === x.low ? 0 : (x.close - x.open) / (x.high - x.low)) }) },

    // ===================== Bo sung: bien dong =====================
    { id: "stdev", name: "Standard Deviation", short: "StdDev", pane: "new", cat: "Biến động",
      inputs: [L("Chu kỳ", 20), SRC], plots: [{ key: "v", name: "StdDev", color: "#2962ff" }],
      calc: (b, p) => ({ v: stdev(src(b, p.source), p.length) }) },
    { id: "hv", name: "Historical Volatility", short: "HV", pane: "new", cat: "Biến động",
      inputs: [L("Chu kỳ", 10)], plots: [{ key: "v", name: "HV", color: "#2962ff" }],
      calc: (b, p) => {
        const c = src(b, "close"), lr = c.map((v, i) => i ? Math.log(v / c[i - 1]) : nan);
        const per = b.length > 1 && b[b.length - 1].time - b[b.length - 2].time > 86400 ? 7 : 1;
        return { v: stdev(lr, p.length).map((v) => v == null ? nan : 100 * v * Math.sqrt(365 / per)) };
      } },
    { id: "rvi", name: "Relative Volatility Index", short: "RVI", pane: "new", cat: "Biến động",
      inputs: [L("StdDev", 10), { key: "ema", label: "Làm mượt", type: "int", def: 14 }, SRC], plots: [{ key: "v", name: "RVI", color: "#7e57c2" }], levels: [80, 50, 20],
      calc: (b, p) => {
        const s = src(b, p.source), sd = stdev(s, p.length), ch = change(s);
        const u = ema(sd.map((v, i) => v == null || ch[i] == null ? nan : ch[i] <= 0 ? 0 : v), p.ema), d = ema(sd.map((v, i) => v == null || ch[i] == null ? nan : ch[i] > 0 ? 0 : v), p.ema);
        return { v: zip(u, d, (x, y) => x + y ? x / (x + y) * 100 : 50) };
      } },
    { id: "adr", name: "Average Range (ADR)", short: "ADR", pane: "new", cat: "Biến động",
      inputs: [L("Chu kỳ", 14)], plots: [{ key: "v", name: "ADR", color: "#2962ff" }],
      calc: (b, p) => ({ v: sma(b.map((x) => x.high - x.low), p.length) }) },

    // ===================== Bo sung: khoi luong =====================
    { id: "adl", name: "Accumulation/Distribution", short: "Accum/Dist", pane: "new", cat: "Khối lượng",
      inputs: [], plots: [{ key: "v", name: "A/D", color: "#999915" }],
      calc: (b) => ({ v: cum(b.map((x) => x.high === x.low ? 0 : ((x.close - x.low) - (x.high - x.close)) / (x.high - x.low) * x.volume)) }) },
    { id: "chaikin", name: "Chaikin Oscillator", short: "Chaikin Osc", pane: "new", cat: "Khối lượng",
      inputs: [{ key: "fast", label: "Nhanh", type: "int", def: 3 }, { key: "slow", label: "Chậm", type: "int", def: 10 }],
      plots: [{ key: "v", name: "Chaikin", color: "#ec407a" }], levels: [0],
      calc: (b, p) => { const ad = cum(b.map((x) => x.high === x.low ? 0 : ((x.close - x.low) - (x.high - x.close)) / (x.high - x.low) * x.volume)); return { v: zip(ema(ad, p.fast), ema(ad, p.slow), (x, y) => x - y) }; } },
    { id: "eom", name: "Ease of Movement", short: "EOM", pane: "new", cat: "Khối lượng",
      inputs: [L("Chu kỳ", 14), { key: "div", label: "Hệ số chia", type: "int", def: 10000 }], plots: [{ key: "v", name: "EOM", color: "#43a047" }], levels: [0],
      calc: (b, p) => { const h = src(b, "hl2"), c = change(h); return { v: sma(b.map((x, i) => c[i] == null || !x.volume ? nan : p.div * c[i] * (x.high - x.low) / x.volume), p.length) }; } },
    { id: "efi", name: "Elder Force Index", short: "EFI", pane: "new", cat: "Khối lượng",
      inputs: [L("Chu kỳ", 13)], plots: [{ key: "v", name: "EFI", color: "#f23645" }], levels: [0],
      calc: (b, p) => { const c = change(src(b, "close")); return { v: ema(b.map((x, i) => c[i] == null ? nan : c[i] * x.volume), p.length) }; } },
    { id: "klinger", name: "Klinger Oscillator", short: "KVO", pane: "new", cat: "Khối lượng",
      inputs: [{ key: "fast", label: "Nhanh", type: "int", def: 34 }, { key: "slow", label: "Chậm", type: "int", def: 55 }, { key: "sig", label: "Tín hiệu", type: "int", def: 13 }],
      plots: [{ key: "k", name: "KVO", color: "#2962ff" }, { key: "s", name: "Signal", color: "#43a047" }], levels: [0],
      calc: (b, p) => { const c = change(src(b, "hlc3")), sv = b.map((x, i) => c[i] == null ? nan : c[i] >= 0 ? x.volume : -x.volume), k = zip(ema(sv, p.fast), ema(sv, p.slow), (x, y) => x - y); return { k, s: ema(k, p.sig) }; } },
    { id: "netvol", name: "Net Volume", short: "Net Vol", pane: "new", cat: "Khối lượng",
      inputs: [], plots: [{ key: "v", name: "Net Volume", color: "#2962ff" }], levels: [0],
      calc: (b) => ({ v: b.map((x, i) => !i ? 0 : x.close > b[i - 1].close ? x.volume : x.close < b[i - 1].close ? -x.volume : 0) }) },
    { id: "pvt", name: "Price Volume Trend", short: "PVT", pane: "new", cat: "Khối lượng",
      inputs: [], plots: [{ key: "v", name: "PVT", color: "#2962ff" }],
      calc: (b) => ({ v: cum(b.map((x, i) => i && b[i - 1].close ? (x.close - b[i - 1].close) / b[i - 1].close * x.volume : 0)) }) },
    { id: "volosc", name: "Volume Oscillator", short: "Vol Osc", pane: "new", cat: "Khối lượng",
      inputs: [{ key: "short", label: "Ngắn", type: "int", def: 5 }, { key: "long", label: "Dài", type: "int", def: 10 }],
      plots: [{ key: "v", name: "Vol Osc", color: "#2962ff" }], levels: [0],
      calc: (b, p) => { const v = b.map((x) => x.volume), l = ema(v, p.long); return { v: zip(ema(v, p.short), l, (x, y) => y ? 100 * (x - y) / y : nan) }; } }
  ];

  window.TVIndicators = { list: IND, byId: Object.fromEntries(IND.map((i) => [i.id, i])),
    sources: [["close", "Close"], ["open", "Open"], ["high", "High"], ["low", "Low"], ["hl2", "HL2"], ["hlc3", "HLC3"], ["ohlc4", "OHLC4"]],
    // Ham tinh toan dung chung cho Pine Editor (pine.js)
    lib: { src, sma, ema, rma, wma, stdev, highest, lowest, tr, atr, rsiCalc, stochCalc, sum, cum, linreg, median, prank, correl, swma, roc, change, shift, zip } };
})();
