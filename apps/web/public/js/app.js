// ForexHub Chart - ung dung chinh
(() => {
  "use strict";
  const LW = window.LightweightCharts;
  const IND = window.TVIndicators;
  const UP = "#089981", DOWN = "#f23645";
  // ---- Khung thoi gian (giong TradingView): khung goc MT5 + khung ghep tu khung goc (2m, 3m, 45m, 2h, 3M...)
  // tfParse(k) -> [key, nhan ngan, so giay, khung goc, he so ghep, ten day du, don vi]
  const BASE_TF = { M1: 60, M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400, W1: 604800, MN1: 2592000 };
  function tfParse(k) {
    const m = /^(MN|M|H|D|W)(\d+)$/.exec(k || "");
    if (!m) return null;
    const u = m[1], n = +m[2];
    if (!n || n > 999) return null;
    let sec, base, short, long;
    if (u === "M") { sec = n * 60; base = "M" + [30, 15, 5, 1].find((b) => n % b === 0); short = n + "m"; long = n + " phút"; }
    if (u === "H") { sec = n * 3600; base = n % 4 === 0 ? "H4" : "H1"; short = n + "h"; long = n + " giờ"; }
    if (u === "D") { sec = n * 86400; base = "D1"; short = n === 1 ? "D" : n + "D"; long = n + " ngày"; }
    if (u === "W") { sec = n * 604800; base = "W1"; short = n === 1 ? "W" : n + "W"; long = n + " tuần"; }
    if (u === "MN") { sec = n * 2592000; base = "MN1"; short = n === 1 ? "M" : n + "M"; long = n + " tháng"; }
    return [k, short, sec, base, Math.round(sec / BASE_TF[base]), long, u];
  }
  // TFS: chi cac khung goc (dung cho canh bao, replay, server)
  const TFS = Object.keys(BASE_TF).map(tfParse);
  const baseOf = (k) => (tfParse(k) || tfParse("M15"))[3];
  // Kieu bieu do giong menu cua TradingView (nhom ngan bang null)
  const TYPES = [["bars", "Bars"], ["candles", "Candles"], ["hollow", "Hollow candles"], ["volcandles", "Volume candles"], null,
    ["line", "Line"], ["linemark", "Line with markers"], ["step", "Step line"], null,
    ["area", "Area"], ["hlcarea", "HLC area"], ["baseline", "Baseline"], null,
    ["columns", "Columns"], ["highlow", "High-low"], null,
    ["heikin", "Heikin Ashi"]];
  const TYPE_LIST = TYPES.filter(Boolean);
  // Kieu can du lieu tick / khong theo thoi gian: hien mo trong menu (chua ho tro)
  const TYPES_SOON = [["Volume footprint", "cần dữ liệu tick"], ["Time price opportunity", "cần dữ liệu tick"], ["Session volume profile", "cần dữ liệu tick"],
    ["Renko", "sắp có"], ["Line break", "sắp có"], ["Kagi", "sắp có"], ["Point & figure", "sắp có"], ["Range", "sắp có"]];

  // ---------------- Tien ich ----------------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const local = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  async function api(path, opts) {
    const r = await fetch(path, Object.assign({ cache: "no-store" }, opts || {}));
    if (r.status === 401) { if (!S.guest) location.replace("/login.html"); throw new Error("401"); }
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }
  const isMobile = () => innerWidth <= 700;
  const putStore = (key, val) => S.guest ? Promise.resolve() : fetch("/api/store/" + encodeURIComponent(key), {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(val) }).catch(() => {});
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  const uid = () => Math.random().toString(36).slice(2, 9);

  // ---------------- Trang thai ----------------
  const DEF = { theme: "dark", tf: "M15", type: "candles", vol: true, broker: null, symbols: {},
    inds: [{ uid: "e20", id: "ema", params: { length: 20, source: "close" }, visible: true },
           { uid: "e50", id: "ema", params: { length: 50, source: "close" }, visible: true, colors: { v: "#2962ff" } }] };
  const S = {
    me: null, brokers: [], broker: null, symbol: null, digits: 2,
    cfg: Object.assign({}, DEF, local.get("tvw:cfg", {})),
    bars: [], gen: 0, hover: null, live: null, es: null, offset: 0, lastTick: 0
  };
  S.cfg.theme = local.get("tvw:theme", S.cfg.theme);
  const tfInfo = () => tfParse(S.cfg.tf) || tfParse("M15");
  // Ghep nen khung goc thanh khung lon hon (vd 3 nen M1 -> 1 nen 3m), moc thoi gian theo dau khung nhu TradingView
  function tfBucket(time, info) {
    if (info[6] === "MN") { const d = new Date(time * 1000); return Math.floor((d.getUTCFullYear() * 12 + d.getUTCMonth()) / info[4]); }
    return Math.floor(time / info[2]);
  }
  function aggregateBars(base, info) {
    if (!info || info[4] === 1) return base.slice();
    const out = [];
    let key = null, cur = null;
    for (const b of base) {
      const k = tfBucket(b.time, info);
      if (k !== key) {
        key = k;
        const t0 = info[6] === "MN" || info[6] === "W" ? b.time : k * info[2];
        cur = { time: Math.max(t0, out.length ? out[out.length - 1].time + 1 : t0), open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume };
        out.push(cur);
      } else {
        if (b.high > cur.high) cur.high = b.high;
        if (b.low < cur.low) cur.low = b.low;
        cur.close = b.close; cur.volume += b.volume;
      }
    }
    return out;
  }
  const fmt = (v) => v == null || isNaN(v) ? "—" : Number(v).toFixed(S.digits);
  const fmtV = (v) => v == null || isNaN(v) ? "—" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(2) + "K" : (+v).toFixed(Math.abs(v) < 10 ? 2 : 0);

  const saveCfg = debounce(() => { local.set("tvw:cfg", S.cfg); putStore("settings", S.cfg); }, 800);

  // ---------------- Chart ----------------
  const el = { chart: $("chart"), wrap: $("wrap") };
  const chart = LW.createChart(el.chart, {
    autoSize: true,
    crosshair: { mode: LW.CrosshairMode.Normal },
    timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 12, barSpacing: 8 },
    rightPriceScale: { scaleMargins: { top: 0.1, bottom: 0.08 } },
    // Ghi cong TradingView bang dong chu nho #credit thay cho logo tren chart
    layout: { attributionLogo: false, panes: { enableResize: true } }
  });
  let main = null, mainType = null;
  const volume = chart.addSeries(LW.HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false });
  chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });

  function themeColors() {
    const dark = S.cfg.theme === "dark";
    return { dark, bg: dark ? "#131722" : "#ffffff", text: dark ? "#b2b5be" : "#131722", grid: dark ? "#1e222d" : "#f0f3fa",
      border: dark ? "#2a2e39" : "#e0e3eb", label: dark ? "#363a45" : "#131722" };
  }
  function applyTheme() {
    const c = themeColors();
    document.documentElement.dataset.theme = c.dark ? "dark" : "light";
    $("themeBtn").innerHTML = c.dark
      ? '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/></svg>'
      : '<svg viewBox="0 0 20 20"><path d="M16 12.5A7 7 0 0 1 7.5 4a7 7 0 1 0 8.5 8.5z"/></svg>';
    chart.applyOptions({
      layout: { background: { type: "solid", color: c.bg }, textColor: c.text, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        panes: { separatorColor: c.border, separatorHoverColor: c.border } },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      rightPriceScale: { borderColor: c.border }, timeScale: { borderColor: c.border },
      crosshair: { vertLine: { color: "#787b86", labelBackgroundColor: c.label }, horzLine: { color: "#787b86", labelBackgroundColor: c.label } }
    });
    if (S.bars.length) setVolume();
    if (mainType === "baseline" || mainType === "area" || mainType === "line") makeMain(mainType, true);
  }

  // --- Chuoi gia chinh theo kieu chart
  function heikin(bars) {
    const r = [];
    bars.forEach((b, i) => {
      const c = (b.open + b.high + b.low + b.close) / 4;
      const o = i ? (r[i - 1].open + r[i - 1].close) / 2 : (b.open + b.close) / 2;
      r.push({ time: b.time, open: o, close: c, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c) });
    });
    return r;
  }
  const VALUE_TYPES = ["line", "linemark", "step", "area", "baseline"];
  // Doi 1 nen sang diem du lieu theo kieu chart; avgVol dung cho Volume candles (nen dam/nhat theo khoi luong)
  function mainPoint(b, avgVol) {
    const t = S.cfg.type;
    if (VALUE_TYPES.includes(t)) return { time: b.time, value: b.close };
    if (t === "columns") return { time: b.time, value: b.close, color: (b.close >= b.open ? UP : DOWN) + "b3" };
    if (t === "highlow") return { time: b.time, open: b.high, high: b.high, low: b.low, close: b.low };
    if (t === "hlcarea") return { time: b.time, high: b.high, low: b.low, close: b.close };
    const p = { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
    if (t === "volcandles" && avgVol > 0) {
      const a = Math.round(Math.max(0.25, Math.min(1, 0.25 + 0.5 * b.volume / avgVol)) * 255).toString(16).padStart(2, "0");
      const c = (b.close >= b.open ? UP : DOWN) + a;
      p.color = c; p.borderColor = c; p.wickColor = c;
    }
    return p;
  }
  const avgVolOf = (arr) => { const n = Math.min(100, arr.length); let s = 0; for (let i = arr.length - n; i < arr.length; i++) s += arr[i].volume; return n ? s / n : 0; };
  function mainData() {
    if (S.cfg.type === "heikin") return heikin(S.bars);
    const av = S.cfg.type === "volcandles" ? avgVolOf(S.bars) : 0;
    return S.bars.map((b) => mainPoint(b, av));
  }
  function lastMainPoint() {
    const n = S.bars.length;
    if (S.cfg.type === "heikin") return heikin(S.bars.slice(Math.max(0, n - 300))).pop();
    return mainPoint(S.bars[n - 1], S.cfg.type === "volcandles" ? avgVolOf(S.bars) : 0);
  }
  // Columns: cot ve tu day vung gia (thay vi tu 0) giong TradingView
  function fixColumnsBase() {
    if (mainType !== "columns" || !S.bars.length) return;
    let lo = Infinity;
    for (const b of S.bars) if (b.low < lo) lo = b.low;
    main.applyOptions({ base: lo });
  }

  // ---- HLC area: series tu ve (custom series cua Lightweight Charts) - vung xanh giua High-Close, do giua Close-Low
  class HLCAreaRenderer {
    update(data, opts) { this._d = data; this._o = opts; }
    draw(target, toY) {
      const d = this._d, o = this._o;
      if (!d || !d.visibleRange) return;
      target.useBitmapCoordinateSpace((sc) => {
        const ctx = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, P = [];
        for (let i = d.visibleRange.from; i < d.visibleRange.to; i++) {
          const b = d.bars[i], od = b && b.originalData;
          if (!od || od.close == null) continue;
          const yh = toY(od.high), yl = toY(od.low), yc = toY(od.close);
          if (yh == null || yl == null || yc == null) continue;
          P.push([b.x * hr, yh * vr, yl * vr, yc * vr]);
        }
        if (P.length < 2) return;
        const band = (a, b, col) => {
          ctx.beginPath(); ctx.moveTo(P[0][0], P[0][a]);
          for (const p of P) ctx.lineTo(p[0], p[a]);
          for (let i = P.length - 1; i >= 0; i--) ctx.lineTo(P[i][0], P[i][b]);
          ctx.closePath(); ctx.fillStyle = col; ctx.fill();
        };
        band(1, 3, o.upFill); band(3, 2, o.downFill);
        const stroke = (k, col, w) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[k]) : ctx.moveTo(p[0], p[k]))); ctx.strokeStyle = col; ctx.lineWidth = w * hr; ctx.stroke(); };
        stroke(1, o.highColor, 1); stroke(2, o.lowColor, 1); stroke(3, o.closeColor, 2);
      });
    }
  }
  class HLCAreaSeries {
    constructor() { this._r = new HLCAreaRenderer(); }
    priceValueBuilder(d) { return [d.low, d.high, d.close]; }
    isWhitespace(d) { return d.close === undefined; }
    renderer() { return this._r; }
    update(data, opts) { this._r.update(data, opts); }
    defaultOptions() { return { upFill: "rgba(8,153,129,0.22)", downFill: "rgba(242,54,69,0.22)", highColor: UP, lowColor: DOWN, closeColor: "#2962ff" }; }
  }
  function makeMain(type, keepData) {
    const pf = { type: "price", precision: S.digits, minMove: 1 / Math.pow(10, S.digits) };
    const c = themeColors();
    let def, o;
    switch (type) {
      case "bars": def = LW.BarSeries; o = { upColor: UP, downColor: DOWN, thinBars: false }; break;
      case "line": def = LW.LineSeries; o = { color: "#2962ff", lineWidth: 2 }; break;
      case "linemark": def = LW.LineSeries; o = { color: "#2962ff", lineWidth: 2, pointMarkersVisible: true, pointMarkersRadius: 2.5 }; break;
      case "step": def = LW.LineSeries; o = { color: "#2962ff", lineWidth: 2, lineType: LW.LineType.WithSteps }; break;
      case "columns": def = LW.HistogramSeries; o = { color: UP }; break;
      case "highlow": def = LW.CandlestickSeries; o = { upColor: "#2962ff", downColor: "#2962ff", borderVisible: false, wickVisible: false }; break;
      case "volcandles": def = LW.CandlestickSeries; o = { upColor: UP, downColor: DOWN, borderVisible: true, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }; break;
      case "hlcarea": def = "custom"; o = {}; break;
      case "area": def = LW.AreaSeries; o = { lineColor: "#2962ff", topColor: "rgba(41,98,255,0.35)", bottomColor: c.dark ? "rgba(41,98,255,0.02)" : "rgba(41,98,255,0.05)", lineWidth: 2 }; break;
      case "baseline": def = LW.BaselineSeries; o = { topLineColor: UP, bottomLineColor: DOWN, topFillColor1: "rgba(8,153,129,0.28)", topFillColor2: "rgba(8,153,129,0.05)", bottomFillColor1: "rgba(242,54,69,0.05)", bottomFillColor2: "rgba(242,54,69,0.28)" }; break;
      case "hollow": def = LW.CandlestickSeries; o = { upColor: "rgba(0,0,0,0)", downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }; break;
      default: def = LW.CandlestickSeries; o = { upColor: UP, downColor: DOWN, borderVisible: false, wickUpColor: UP, wickDownColor: DOWN };
    }
    o.priceFormat = pf;
    const old = main;
    main = def === "custom" ? chart.addCustomSeries(new HLCAreaSeries(), o, 0) : chart.addSeries(def, o, 0);
    mainType = type;
    if (old) chart.removeSeries(old);
    if (S.bars.length) {
      main.setData(mainData());
      fixColumnsBase();
      if (type === "baseline") main.applyOptions({ baseValue: { type: "price", price: S.bars[Math.max(0, S.bars.length - 100)].close } });
    }
    if (!keepData) draw.redraw();
    if (live.length) applyMarkers(); // gan lai tin hieu len chuoi gia moi
    if (S.alerts) refreshAlertLines();
  }

  function setVolume() {
    const a = S.cfg.theme === "dark" ? "66" : "80";
    volume.setData(S.cfg.vol ? S.bars.map((b) => ({ time: b.time, value: b.volume, color: (b.close >= b.open ? UP : DOWN) + a })) : []);
  }
  function updateVolumeLast() {
    if (!S.cfg.vol) return;
    const b = S.bars[S.bars.length - 1], a = S.cfg.theme === "dark" ? "66" : "80";
    volume.update({ time: b.time, value: b.volume, color: (b.close >= b.open ? UP : DOWN) + a });
  }

  // ---------------- Chi bao ----------------
  let live = []; // [{ inst, def, series: {plotKey: series}, data: {plotKey: number[]}, pane }]

  // Script Pine tu viet: id dang "custom:<scriptId>", bien dich thanh dinh nghia giong chi bao co san
  const scriptCache = {};
  function customDef(id) {
    const sid = id.slice(7), sc = (S.scripts || []).find((x) => x.id === sid);
    if (!sc) return null;
    const c = scriptCache[sid];
    if (c && c.code === sc.code) return c.def;
    let comp;
    try { comp = window.TVPine.compile(sc.code); } catch (e) { scriptCache[sid] = { code: sc.code, def: null, err: e }; return null; }
    const def = {
      id, name: comp.meta.name, short: comp.meta.short, pane: comp.meta.overlay ? "main" : "new", cat: "Script của tôi", custom: true,
      inputs: comp.inputs.filter((i) => i.type !== "skip"),
      plots: comp.plots.filter((p) => p.style !== "shape").map((p) => ({ key: p.key, name: p.name, color: p.color, width: p.width, style: p.style === "line" ? undefined : p.style })),
      levels: comp.levels.length ? comp.levels : undefined,
      colors: {}, strategy: !!comp.meta.strategy,
      // __mintick: buoc gia nho nhat cua ma (dung cho profit/loss tinh theo tick)
      calc: (bars, params) => comp.run(bars, params, pineCtx())
    };
    comp.plots.forEach((p) => { if (p.dynColor) def.colors[p.key] = (v, prev, i, data) => (data["_c_" + p.key] || [])[i]; });
    (comp.needTfs || []).forEach((tf) => setTimeout(() => loadHtf(tf), 0)); // tai truoc khung cho request.security
    scriptCache[sid] = { code: sc.code, def };
    return def;
  }
  const getDef = (id) => (String(id).startsWith("custom:") ? customDef(id) : IND.byId[id]);

  // Danh dau tin hieu (plotshape) cua script len chart
  let mainMarkers = null;
  function applyMarkers() {
    if (!LW.createSeriesMarkers || !main) return;
    const groups = new Map([[main, []]]);
    for (const l of live) {
      if (!l.def.custom || !l.data || !l.data._markers) continue;
      const target = l.pane === 0 ? main : Object.values(l.series)[0] || main;
      if (!groups.has(target)) groups.set(target, []);
      if (l.inst.visible === false || S.hideInds) continue;
      l.data._markers.forEach((m) => { const b = S.bars[m.i]; if (b) groups.get(target).push({ time: b.time, position: m.position, shape: m.shape, color: m.color, text: m.text }); });
    }
    for (const [s, arr] of groups) {
      arr.sort((a, b) => a.time - b.time);
      try {
        if (s === main) { if (!mainMarkers || mainMarkers.__s !== main) { mainMarkers = LW.createSeriesMarkers(main, []); mainMarkers.__s = main; } mainMarkers.setMarkers(arr); }
        else { if (!s.__mk) s.__mk = LW.createSeriesMarkers(s, []); s.__mk.setMarkers(arr); }
      } catch (e) { console.error(e); }
    }
  }

  function instLabel(inst) {
    const d = getDef(inst.id);
    if (!d) return "Script lỗi";
    const vals = d.inputs.filter((i) => i.type !== "source").map((i) => {
      const v = inst.params[i.key];
      if (i.type !== "select") return v;
      const o = i.options.find((x) => x[0] === v);
      return o ? o[1] : v;
    });
    const srcIn = d.inputs.find((i) => i.type === "source");
    if (srcIn && inst.params.source && inst.params.source !== srcIn.def) vals.push(inst.params.source);
    return d.short + (vals.length ? " " + vals.join(" ") : "");
  }
  function plotColor(inst, p) { return (inst.colors && inst.colors[p.key]) || p.color; }
  function plotWidth(inst, p) { return (inst.widths && inst.widths[p.key]) || p.width || 1; }

  function rebuildIndicators() {
    live.forEach((l) => Object.values(l.series).forEach((s) => chart.removeSeries(s)));
    live = [];
    // Xoa khung trong
    try { const ps = chart.panes(); for (let i = ps.length - 1; i > 0; i--) if (!ps[i].getSeries().length) chart.removePane(i); } catch (e) {}
    let paneIdx = 0;
    for (const inst of S.cfg.inds) {
      const def = getDef(inst.id);
      if (!def) continue;
      const pane = def.pane === "main" ? 0 : ++paneIdx;
      const l = { inst, def, series: {}, data: {}, pane };
      for (const p of def.plots) {
        const color = plotColor(inst, p);
        const shown = inst.visible !== false && !S.hideInds;
        const common = { priceLineVisible: false, lastValueVisible: shown && def.pane !== "main", visible: shown,
          priceFormat: def.pane === "main" ? { type: "price", precision: S.digits, minMove: 1 / Math.pow(10, S.digits) } : { type: "price", precision: 2, minMove: 0.01 } };
        let s;
        if (p.style === "hist") s = chart.addSeries(LW.HistogramSeries, Object.assign(common, { color }), pane);
        else if (p.style === "dots") s = chart.addSeries(LW.LineSeries, Object.assign(common, { color, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: p.radius || 1.5, crosshairMarkerVisible: false }), pane);
        else s = chart.addSeries(LW.LineSeries, Object.assign(common, { color, lineWidth: plotWidth(inst, p), crosshairMarkerVisible: false,
          lineType: p.style === "step" ? LW.LineType.WithSteps : LW.LineType.Simple, lineStyle: p.dash ? 2 : 0 }), pane);
        l.series[p.key] = s;
      }
      if (def.levels) {
        const first = (def.plots.length && l.series[def.plots[def.plots.length - 1].key]) || Object.values(l.series)[0] || (pane === 0 ? main : null);
        if (first) def.levels.forEach((v) => first.createPriceLine({ price: v, color: "#787b86", lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
      }
      live.push(l);
    }
    calcIndicators(true);
    renderLegend();
    histRecord(); // them/xoa/sua chi bao cung hoan tac duoc
    // Chia chieu cao khung phu sau khi thu vien da tao xong cac khung.
    // setHeight lay bot tu khung ben canh nen dat tu duoi len cho on dinh.
    requestAnimationFrame(() => {
      try {
        const ps = chart.panes();
        if (ps.length > 1) {
          const tot = ps.reduce((s, p) => s + p.getHeight(), 0);
          // Khung gia luon giu it nhat ~1/2 chieu cao
          const sub = Math.max(30, Math.min(150, Math.floor(tot * 0.5 / (ps.length - 1))));
          const tgt = ps.map((p, i) => (i ? sub : tot - sub * (ps.length - 1)));
          for (let i = ps.length - 1; i >= 0; i--) ps[i].setHeight(tgt[i]);
        }
      } catch (e) {}
      requestAnimationFrame(layoutPaneLegends);
    });
  }

  function toPoints(l, key, arr) {
    const colorFn = l.def.colors && l.def.colors[key];
    return S.bars.map((b, i) => {
      const v = arr[i];
      if (v == null || !isFinite(v)) return { time: b.time };
      const pt = { time: b.time, value: v };
      if (colorFn) { const cc = colorFn(v, i ? arr[i - 1] : null, i, l.data); if (cc) pt.color = cc; }
      return pt;
    });
  }
  // only: "builtin" = chi tinh chi bao co san (nhanh), "custom" = chi tinh script Pine
  function calcIndicators(full, only) {
    if (!S.bars.length) return;
    let ranCustom = false;
    for (const l of live) {
      if (only === "builtin" && l.def.custom) continue;
      if (only === "custom" && !l.def.custom) continue;
      // Script Pine chay lai ca chuoi: khi gia nhay lien tuc thi gian nhip theo do nang cua script
      // (script 100 ms -> toi da 1 lan/giay, 300 ms -> 1 lan/3 giay) de chart van muot khi ve
      if (!full && l.def.custom && Date.now() - (l.lastRun || 0) < Math.max(1000, (l.lastMs || 0) * 10) && l.lastLen === S.bars.length) continue;
      const t0 = performance.now();
      try { l.data = l.def.calc(S.bars, l.inst.params); l.err = null; }
      catch (e) { l.data = {}; l.err = (e.line ? `Dòng ${e.line}: ` : "") + e.message; if (full) console.error(e); }
      l.lastMs = performance.now() - t0;
      if (l.def.custom) ranCustom = true;
      l.lastRun = Date.now(); l.lastLen = S.bars.length;
      if (l.data && l.data._needTfs && l.data._needTfs.length) l.data._needTfs.forEach(loadHtf);
      for (const p of l.def.plots) {
        const arr = l.data[p.key] || [], s = l.series[p.key];
        if (full) s.setData(toPoints(l, p.key, arr));
        else {
          const i = S.bars.length - 1, v = arr[i];
          const pt = v == null || !isFinite(v) ? { time: S.bars[i].time } : { time: S.bars[i].time, value: v };
          const colorFn = l.def.colors && l.def.colors[p.key];
          if (colorFn && pt.value != null) { const cc = colorFn(v, arr[i - 1], i, l.data); if (cc) pt.color = cc; }
          try { s.update(pt); } catch (e) { s.setData(toPoints(l, p.key, arr)); }
        }
      }
    }
    if (only === "builtin") return;
    // tin hieu / nhan / bang / Strategy Tester chi doi khi script Pine vua chay lai
    if (!full && !ranCustom) return;
    applyMarkers();
    applyScriptDrawings();
    updateTester();
  }

  // ---- Du lieu khung khac cho request.security
  S.htf = {};
  const htfLoading = new Set();
  function pineCtx() {
    const k = S.broker ? S.broker.key + "|" + S.symbol : "";
    return { mintick: 1 / Math.pow(10, S.digits), symbol: S.symbol, tfKey: S.cfg.tf, tfSec: tfInfo()[2],
      getBars: (tf) => (S.htf[tf] && S.htf[tf].k === k ? S.htf[tf].bars : null) };
  }
  async function loadHtf(tf) {
    if (!S.broker) return;
    const k = S.broker.key + "|" + S.symbol, id = k + "|" + tf;
    if (htfLoading.has(id) || (S.htf[tf] && S.htf[tf].k === k)) return;
    htfLoading.add(id);
    try {
      const d = await api(`/api/bars?broker=${encodeURIComponent(S.broker.key)}&symbol=${encodeURIComponent(S.symbol)}&tf=${tf}`);
      S.htf[tf] = { k, bars: d.bars.map(toBar) };
      if (k === S.broker.key + "|" + S.symbol) calcIndicators(true);
    } catch (e) { /* chua co du lieu khung nay */ }
    htfLoading.delete(id);
  }

  // ---- label / line / table do script ve
  function applyScriptDrawings() {
    const n = S.bars.length, tf = tfInfo()[2];
    const t = (i) => (i == null ? null : i < n && i >= 0 ? S.bars[i].time : n ? S.bars[n - 1].time + (i - (n - 1)) * tf : null);
    const labels = [], lines = [], tables = [];
    for (const l of live) {
      if (!l.def.custom || !l.data || l.inst.visible === false || S.hideInds) continue;
      (l.data._labels || []).forEach((o) => labels.push(Object.assign({}, o, { t: o.t != null ? o.t : t(o.i) })));
      (l.data._lines || []).forEach((o) => lines.push(Object.assign({}, o, { t1: o.t1 != null ? o.t1 : t(o.i1), t2: o.t2 != null ? o.t2 : t(o.i2) })));
      (l.data._tables || []).forEach((o) => tables.push(o));
    }
    draw.setScript({ labels, lines });
    renderTables(tables);
  }
  function renderTables(tables) {
    const box = $("scriptTables");
    if (!tables.length) { box.innerHTML = ""; return; }
    const pos = {};
    tables.forEach((tb) => (pos[tb.position] = pos[tb.position] || []).push(tb));
    const fs = { tiny: 10, small: 11, normal: 12, large: 14, huge: 18, auto: 12 };
    box.innerHTML = Object.entries(pos).map(([p, list]) => `<div class="st-pos st-${esc(p)}">` + list.map((tb) =>
      `<table style="${tb.bgcolor ? `background:${esc(tb.bgcolor)}` : ""}">` + tb.rows.filter((r) => r.some((c) => c)).map((r) => "<tr>" + r.map((c) => c
        ? `<td style="color:${esc(c.color || "inherit")};${c.bg ? `background:${esc(c.bg)};` : ""}font-size:${fs[c.size] || 12}px" title="${esc(c.tooltip || "")}">${esc(c.text)}</td>`
        : "<td></td>").join("") + "</tr>").join("") + "</table>").join("") + "</div>").join("");
  }

  function addIndicator(id) {
    const def = getDef(id);
    if (!def) return;
    const params = {};
    def.inputs.forEach((i) => (params[i.key] = i.def));
    S.cfg.inds.push({ uid: uid(), id, params, visible: true });
    saveCfg(); rebuildIndicators();
  }

  // ---------------- Legend ----------------
  function renderLegend() {
    const n = S.bars.length;
    if (!n) { $("legH").textContent = ""; $("legV").innerHTML = ""; $("legI").innerHTML = ""; return; }
    const i = S.hover != null && S.hover >= 0 && S.hover < n ? S.hover : n - 1;
    const b = S.bars[i], p = S.bars[i - 1];
    const chg = p ? b.close - p.close : 0, pct = p ? chg / p.close * 100 : 0;
    const c = b.close >= b.open ? UP : DOWN;
    $("legH").textContent = `${S.symbol} · ${tfInfo()[1]} · ${S.broker ? S.broker.name : ""}`;
    $("legV").innerHTML = `<span>O <b style="color:${c}">${fmt(b.open)}</b></span><span>H <b style="color:${c}">${fmt(b.high)}</b></span>` +
      `<span>L <b style="color:${c}">${fmt(b.low)}</b></span><span>C <b style="color:${c}">${fmt(b.close)}</b></span>` +
      `<span style="color:${c}">${chg >= 0 ? "+" : ""}${fmt(chg)} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)</span>` +
      (S.cfg.vol ? `<span class="muted">Vol ${fmtV(b.volume)}</span>` : "");
    const row = (l) => {
      const vis = l.inst.visible !== false;
      const vals = l.def.plots.map((pl) => {
        const v = (l.data[pl.key] || [])[i];
        return `<span style="color:${plotColor(l.inst, pl)}">${l.def.pane === "main" ? fmt(v) : fmtV(v)}</span>`;
      }).join("");
      return `<div class="ind-row${vis ? "" : " hidden"}" data-uid="${l.inst.uid}"><span class="nm">${esc(instLabel(l.inst))}</span>` +
        `<span class="vals">${vals}</span><span class="acts">` +
        `<button data-act="eye" title="Ẩn/hiện">${vis ? "👁" : "◌"}</button><button data-act="set" title="Cài đặt">⚙</button>` +
        `<button data-act="del" title="Xoá">✕</button></span></div>`;
    };
    const mainRows = live.filter((l) => l.pane === 0);
    const collapsed = !!S.cfg.legendCollapsed;
    $("legI").innerHTML = (collapsed ? "" : mainRows.map(row).join("")) +
      (mainRows.length ? `<button class="leg-toggle" data-act="fold" title="${collapsed ? "Hiện" : "Ẩn"} danh sách chỉ báo">${collapsed ? "▸ " + mainRows.length + " chỉ báo" : "▾"}</button>` : "");
    const pl = $("paneLegends");
    const sub = live.filter((l) => l.pane > 0);
    if (pl.children.length !== sub.length) pl.innerHTML = sub.map((l) => `<div class="pane-legend" data-pane="${l.pane}"></div>`).join("");
    sub.forEach((l, k) => { pl.children[k].innerHTML = row(l); pl.children[k].dataset.pane = l.pane; });
    layoutPaneLegends();
  }
  function layoutPaneLegends() {
    try {
      const ps = chart.panes();
      let top = 0;
      const tops = ps.map((p) => { const t = top; top += p.getHeight() + 1; return t; });
      [...$("paneLegends").children].forEach((d) => { const t = tops[Number(d.dataset.pane)]; if (t != null) d.style.top = t + 4 + "px"; });
    } catch (e) {}
  }
  function onLegendClick(e) {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    if (b.dataset.act === "fold") { S.cfg.legendCollapsed = !S.cfg.legendCollapsed; saveCfg(); renderLegend(); return; }
    const u = b.closest(".ind-row").dataset.uid;
    const inst = S.cfg.inds.find((x) => x.uid === u);
    if (!inst) return;
    if (b.dataset.act === "del") S.cfg.inds = S.cfg.inds.filter((x) => x !== inst);
    if (b.dataset.act === "eye") inst.visible = inst.visible === false;
    if (b.dataset.act === "set") { openIndSettings(inst); return; }
    saveCfg(); rebuildIndicators();
  }
  $("legend").addEventListener("click", onLegendClick);
  $("paneLegends").addEventListener("click", onLegendClick);

  chart.subscribeCrosshairMove((param) => {
    const idx = param.logical != null ? Math.round(param.logical) : null;
    const h = param.time != null && idx != null ? idx : null;
    if (h !== S.hover) { S.hover = h; renderLegend(); }
  });

  // ---------------- Cong cu ve ----------------
  const draw = window.TVDraw.create({
    chart, wrap: el.wrap, canvas: $("draw"), bar: $("drawbar"),
    getSeries: () => main, getBars: () => S.bars, tfSec: () => tfInfo()[2], fmt, theme: () => S.cfg.theme,
    onChange: (list) => { saveDrawings(list); histRecord(); },
    onHint: (t) => { const h = $("hint"); h.textContent = t; h.style.display = t ? "block" : "none"; },
    onToolChange: () => syncLeft(),
    onFlags: () => syncLeft(),
    onAlert: (d) => openAlertDialog(alertFromDrawing(d)),
    onSettings: (id, tab, isNew) => openDrawSettings(id, tab, isNew),
    onContext: (id, x, y) => openDrawMenu(id, x, y)
  });
  const drawKey = () => `draw.${S.broker.key}.${S.symbol}`.replace(/[^A-Za-z0-9._#-]/g, "_").slice(0, 64);
  const saveDrawings = debounce((list) => { if (S.broker) { local.set("tvw:" + drawKey(), list); putStore(drawKey(), list); } }, 600);
  async function loadDrawings() {
    const key = drawKey();
    draw.load(local.get("tvw:" + key, []));
    histInit();
    try {
      const list = await api("/api/store/" + encodeURIComponent(key));
      if (key === drawKey() && Array.isArray(list)) { draw.load(list); local.set("tvw:" + key, list); histInit(); }
    } catch (e) {}
  }

  // ---- Hoan tac / lam lai chung cho hinh ve + chi bao (nhu TradingView)
  const hist = { undo: [], redo: [], cur: null, busy: false };
  const histSnap = () => JSON.stringify({ d: draw.list(), i: S.cfg.inds });
  function histInit() { hist.undo = []; hist.redo = []; hist.cur = histSnap(); syncUndo(); }
  function histRecord() {
    if (hist.busy || hist.cur === null) return;
    const s = histSnap();
    if (s === hist.cur) return;
    hist.undo.push(hist.cur);
    if (hist.undo.length > 100) hist.undo.shift();
    hist.redo = []; hist.cur = s; syncUndo();
  }
  function histApply(s) {
    hist.busy = true;
    const o = JSON.parse(s);
    draw.load(o.d); saveDrawings(o.d);
    S.cfg.inds = o.i; saveCfg(); rebuildIndicators();
    hist.cur = s; hist.busy = false; syncUndo();
  }
  function undo() { if (!hist.undo.length) return; hist.redo.push(hist.cur); histApply(hist.undo.pop()); }
  function redo() { if (!hist.redo.length) return; hist.undo.push(hist.cur); histApply(hist.redo.pop()); }
  function syncUndo() {
    $("undoBtn").disabled = !hist.undo.length; $("redoBtn").disabled = !hist.redo.length;
    $("undoBtn").title = hist.undo.length ? `Hoàn tác (Ctrl+Z) – còn ${hist.undo.length} bước` : "Không có gì để hoàn tác";
    $("redoBtn").title = hist.redo.length ? "Làm lại (Ctrl+Y)" : "Không có gì để làm lại";
  }

  // --- Thanh cong cu trai
  const IC = {
    cursor: '<path d="M10 3v14M3 10h14"/>',
    trend: '<path d="M4 16 16 4"/><circle cx="4" cy="16" r="1.6"/><circle cx="16" cy="4" r="1.6"/>',
    ray: '<path d="M4 16 18 2"/><circle cx="4" cy="16" r="1.6"/><circle cx="11" cy="9" r="1.6"/>',
    extended: '<path d="M2 18 18 2"/><circle cx="7" cy="13" r="1.6"/><circle cx="13" cy="7" r="1.6"/>',
    arrow: '<path d="M4 16 16 4M9 4h7v7"/>',
    hline: '<path d="M2 10h16"/><circle cx="10" cy="10" r="1.6"/>',
    hray: '<path d="M6 10h12"/><circle cx="5" cy="10" r="1.6"/>',
    vline: '<path d="M10 2v16"/><circle cx="10" cy="10" r="1.6"/>',
    cross: '<path d="M10 2v16M2 10h16"/>',
    channel: '<path d="M2 12 14 4M6 16 18 8"/>',
    fib: '<path d="M2 4h16M2 8h16M2 12h16M2 16h16"/>',
    fibext: '<path d="M2 16 7 6l4 6M11 4h7M11 9h7M11 14h7"/>',
    fibtime: '<path d="M3 3v14M6 3v14M10 3v14M17 3v14"/>',
    rect: '<rect x="3" y="5" width="14" height="10" rx="1"/>',
    ellipse: '<ellipse cx="10" cy="10" rx="7.5" ry="5"/>',
    triangle: '<path d="M10 3 17 16H3z"/>',
    brush: '<path d="M3 14c3-6 5 2 8-4s4-3 6-5"/>',
    text: '<path d="M4 5V3h12v2M10 3v14M7 17h6"/>',
    pricelabel: '<path d="M3 7h10l4 3-4 3H3z"/>',
    arrowup: '<path d="M10 4 16 14H4z"/>',
    arrowdown: '<path d="M10 16 4 6h12z"/>',
    long: '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="M3 11h14M10 9V5M8 7l2-2 2 2"/>',
    short: '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="M3 9h14M10 11v4M8 13l2 2 2-2"/>',
    pricerange: '<path d="M4 3h12M4 17h12M10 5v10M8 7l2-2 2 2M8 13l2 2 2-2"/>',
    daterange: '<path d="M3 4v12M17 4v12M5 10h10M7 8l-2 2 2 2M13 8l2 2-2 2"/>',
    measure: '<path d="M3 13 13 3l4 4L7 17z"/><path d="M6 10l1.5 1.5M8.5 7.5 10 9M11 5l1.5 1.5"/>',
    magnet: '<path d="M5 3v7a5 5 0 0 0 10 0V3h-3v7a2 2 0 0 1-4 0V3z"/>',
    stay: '<path d="M4 16l1-4 8-8 3 3-8 8z"/><path d="M12 5l3 3"/>',
    lock: '<rect x="4" y="9" width="12" height="8" rx="1"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/>',
    hide: '<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.5"/>',
    trash: '<path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/>'
  };
  Object.assign(IC, {
    dot: '<circle cx="10" cy="10" r="2.5" fill="currentColor"/>',
    arrowcur: '<path d="M5 3l10 7-5 1-2 5z"/>',
    eraser: '<path d="M3 13l7-7 6 6-5 5H6z"/><path d="M9 17h8"/>',
    info: '<path d="M3 16 15 5"/><rect x="11" y="11" width="7" height="5" rx="1"/>',
    angle: '<path d="M3 16h14M3 16 14 5"/><path d="M9 16a6 6 0 0 0-1.5-4"/>',
    regression: '<path d="M2 14 18 6M2 10 18 2M2 18 18 10" /><circle cx="2" cy="14" r="1"/>',
    pitchfork: '<path d="M3 17 10 10M10 10l8-3M10 10l8 3M10 10l7 0"/><circle cx="3" cy="17" r="1.4"/>',
    schiff: '<path d="M3 13 18 7M8 5l10 0M8 17h10"/>', modschiff: '<path d="M3 15 18 8M8 5h10M8 16h10"/>',
    fibchannel: '<path d="M2 12 12 4M5 15 15 7M8 18 18 10"/>', fibfan: '<path d="M3 17 17 3M3 17 17 8M3 17 17 13M3 17h14"/>',
    fibtimeext: '<path d="M3 16 7 6l3 8M12 3v14M15 3v14M18 3v14"/>', fibcircles: '<circle cx="10" cy="10" r="3"/><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="8.5"/>',
    fibspiral: '<path d="M10 10a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1 6 6"/>', fibarcs: '<path d="M3 17a7 7 0 0 1 7-7M3 17a11 11 0 0 1 11-11M3 17a15 15 0 0 1 14-14"/>',
    fibwedge: '<path d="M3 17 17 5M3 17h14M10 17a7 7 0 0 0-1.5-4.5M15 17a12 12 0 0 0-2.5-7.5"/>', pitchfan: '<path d="M3 17 17 3M3 17 17 8M3 17 17 13M17 3v10"/>',
    gannbox: '<rect x="3" y="3" width="14" height="14"/><path d="M3 10h14M10 3v14M3 3l14 14"/>', gannsqfixed: '<rect x="3" y="3" width="14" height="14"/><path d="M3 3l14 14M3 17 17 3"/>',
    gannsq: '<rect x="3" y="3" width="14" height="14"/><path d="M3 3l14 14M3 17 17 3M10 3v14"/>', gannfan: '<path d="M3 17 9 3M3 17l14-14M3 17 17 9M3 17h14"/>',
    xabcd: '<path d="M2 15 6 5l4 7 4-9 4 12"/><path d="M2 15l8-3" stroke-dasharray="2 2"/>', cypher: '<path d="M2 14 7 4l3 8 4-6 4 10"/>',
    hs: '<path d="M2 15l3-6 3 4 3-9 3 9 3-4 2 6"/><path d="M2 13h16" stroke-dasharray="2 2"/>', abcd: '<path d="M3 15 8 5l4 6 5-8"/>',
    tripattern: '<path d="M2 4l4 12 4-9 4 6 4-3"/><path d="M2 4l16 8M6 16l12-4" stroke-dasharray="2 2"/>', threedrives: '<path d="M2 16l3-4 2 2 3-6 2 2 3-6 2 2 1-4"/>',
    ew_impulse: '<path d="M2 16 6 8l2 4 4-9 2 5 4-3"/>', ew_corr: '<path d="M3 4l5 10 4-5 5 8"/>', ew_tri: '<path d="M2 3l4 13 3-10 3 7 3-4 3 3"/>',
    ew_double: '<path d="M2 4l5 9 3-4 5 8 3-4"/>', ew_triple: '<path d="M2 4l3 7 3-3 3 6 3-3 3 6"/>',
    cyclic: '<path d="M3 3v14M8 3v14M13 3v14M18 3v14"/>', timecycles: '<path d="M2 15a4 4 0 0 1 8 0 4 4 0 0 1 8 0"/>', sine: '<path d="M2 10c2-6 4-6 6 0s4 6 6 0 3-6 4-3"/>',
    sector: '<path d="M4 16 16 16A12 12 0 0 0 10 5.6z"/>', avwap: '<path d="M3 15c3-1 4-6 7-6s4 3 7 1"/><circle cx="3" cy="15" r="1.5"/>',
    frvp: '<path d="M3 3v14M3 5h6M3 8h10M3 11h13M3 14h7"/>', avp: '<path d="M17 3v14M17 5h-6M17 8H7M17 11H4M17 14h-7"/>',
    highlighter: '<path d="M4 16l2-5 7-7 3 3-7 7z"/><path d="M3 18h7" stroke-width="3"/>', arrowmarker: '<path d="M3 17 13 7M9 5h6v6" stroke-width="2.5"/>',
    rotrect: '<path d="M4 11 10 3l6 6-6 8z"/>', path: '<path d="M2 15l5-7 5 4 6-8M15 4h3v3"/>', circle: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="1"/>',
    polyline: '<path d="M3 15 6 4l8 3 3 9z"/>', arc: '<path d="M3 15c2-10 12-10 14 0"/>', curve: '<path d="M3 15C6 3 14 3 17 15"/>', dcurve: '<path d="M2 12c3-8 6-8 8 0s5 8 8 0"/>',
    note: '<rect x="3" y="4" width="14" height="10" rx="1"/><path d="M7 14v3l3-3M6 8h8M6 11h5"/>', pricenote: '<path d="M3 16 9 10"/><rect x="9" y="5" width="9" height="6" rx="1"/>',
    pin: '<path d="M10 18s-5-6-5-10a5 5 0 0 1 10 0c0 4-5 10-5 10z"/><circle cx="10" cy="8" r="1.8"/>', callout: '<rect x="3" y="3" width="14" height="9" rx="1"/><path d="M7 12l-3 5 7-5"/>',
    comment: '<path d="M3 4h14v9H8l-4 4v-4H3z"/>', signpost: '<path d="M10 18V8"/><rect x="4" y="3" width="12" height="5" rx="1"/>', flag: '<path d="M5 18V3M5 3h11l-3 4 3 4H5"/>',
    ruler: '<path d="M2 14 14 2l4 4L6 18z"/><path d="M5 11l1.5 1.5M8 8l1.5 1.5M11 5l1.5 1.5"/>', zoom: '<circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l5 5M8.5 6v5M6 8.5h5"/>',
    emoji: '<circle cx="10" cy="10" r="7.5"/><path d="M7 12a4 4 0 0 0 6 0"/><circle cx="7.5" cy="8" r=".8" fill="currentColor"/><circle cx="12.5" cy="8" r=".8" fill="currentColor"/>',
    hidemenu: '<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.5"/><path d="M3 17 17 3"/>',
    // Icon chinh cua thanh cong cu theo kieu TradingView
    fib: '<path d="M6 4h11M6 8h11M6 12h11M6 16h11"/><circle cx="3.5" cy="4" r="1.3"/><circle cx="3.5" cy="16" r="1.3"/>',
    xabcd: '<path d="M3 15 6 6l4 7 3-9 4 11"/><circle cx="3" cy="15" r="1.2"/><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="13" r="1.2"/><circle cx="13" cy="4" r="1.2"/><circle cx="17" cy="15" r="1.2"/>',
    long: '<path d="M3 5h14M3 10h14M3 15h14"/><path d="M7 7v6h4" stroke-width="1.6"/>',
    short: '<path d="M3 5h14M3 10h14M3 15h14"/><path d="M11 7.5a2 2 0 1 0-3 1.5h1a2 2 0 1 1-3 1.5" stroke-width="1.4"/>',
    brush: '<path d="M3 17c2 0 3-1 3-3 0-1.5 1-2.5 2.5-2.5S11 12.5 11 14"/><path d="M8.5 11.5 16 4l1 1-7.5 7.5"/>',
    stay: '<path d="M3 17l1-4 8-8 3 3-8 8z"/><rect x="12" y="13" width="6" height="5" rx="1"/><path d="M13.5 13v-1.5a1.5 1.5 0 0 1 3 0V13"/>',
    lockon: '<rect x="4" y="9" width="12" height="9" rx="1.5"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/><circle cx="10" cy="13.5" r="1" fill="currentColor"/>',
    lockoff: '<rect x="4" y="9" width="12" height="9" rx="1.5"/><path d="M7 9V6a3 3 0 0 1 5.8-1"/><circle cx="10" cy="13.5" r="1" fill="currentColor"/>',
    hide: '<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.5"/>',
    hidden: '<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.5"/><path d="M3 17 17 3"/>',
    magnet: '<path d="M4 3v7a6 6 0 0 0 12 0V3h-3.5v7a2.5 2.5 0 0 1-5 0V3z"/><path d="M4 6h3.5M12.5 6H16"/>'
  });
  const svg = (k) => `<svg viewBox="0 0 20 20">${IC[k] || IC.trend}</svg>`;
  // Nhom cong cu giong TradingView: [tieu de muc, danh sach cong cu]
  const GROUPS = [
    { id: "lines", sections: [["Lines", ["trend", "ray", "info", "extended", "angle", "hline", "hray", "vline", "cross"]],
                              ["Channels", ["channel", "regression"]], ["Pitchforks", ["pitchfork", "schiff", "modschiff"]]] },
    { id: "fib", sections: [["Fibonacci", ["fib", "fibext", "fibchannel", "fibtime", "fibfan", "fibtimeext", "fibcircles", "fibspiral", "fibarcs", "fibwedge", "pitchfan"]],
                            ["Gann", ["gannbox", "gannsqfixed", "gannsq", "gannfan"]]] },
    { id: "patterns", sections: [["Chart patterns", ["xabcd", "cypher", "hs", "abcd", "tripattern", "threedrives"]],
                                 ["Elliott waves", ["ew_impulse", "ew_corr", "ew_tri", "ew_double", "ew_triple"]], ["Cycles", ["cyclic", "timecycles", "sine"]]] },
    { id: "predict", sections: [["Forecasting", ["long", "short", "sector"]], ["Volume-based", ["avwap", "frvp", "avp"]],
                                ["Measurers", ["pricerange", "daterange", "measure"]]] },
    { id: "shapes", sections: [["Brushes", ["brush", "highlighter"]], ["Arrows", ["arrowmarker", "arrow", "arrowup", "arrowdown"]],
                               ["Shapes", ["rect", "rotrect", "path", "circle", "ellipse", "polyline", "triangle", "arc", "curve", "dcurve"]]] },
    { id: "notes", sections: [["Text and notes", ["text", "note", "pricenote", "pin", "callout", "comment", "pricelabel", "signpost", "flag"]]] }
  ];
  GROUPS.forEach((g) => (g.tools = g.sections.flatMap((s) => s[1])));
  const CURSORS = [["cross", "Chữ thập", "cursor"], ["dot", "Chấm", "dot"], ["arrow", "Mũi tên", "arrowcur"], ["eraser", "Cục tẩy", "eraser"]];
  const EMOJI = ["😀", "😂", "😍", "😎", "🤔", "😱", "😡", "👍", "👎", "👏", "🙏", "💪", "🔥", "🚀", "⭐", "❤️", "💰", "💎", "📈", "📉",
                 "⚠️", "✅", "❌", "❗", "❓", "🎯", "🐂", "🐻", "⏰", "🔔", "📌", "💡", "🏁", "🎉", "💥", "⚡"];
  const KEYS = { trend: "Alt+T", hline: "Alt+H", vline: "Alt+V", fib: "Alt+F", rect: "Alt+Shift+R", long: "Alt+L", short: "Alt+S", measure: "Alt+M", text: "Alt+X", hray: "Alt+J", cross: "Alt+C" };
  const groupTool = local.get("tvw:groups", {});
  let cursorMode = local.get("tvw:cursor", "cross");
  let lastEmoji = local.get("tvw:emoji", "🚀");
  const TT = window.TVDraw.TOOLS;
  function buildLeft() {
    const cur = CURSORS.find((c) => c[0] === cursorMode) || CURSORS[0];
    let h = `<div class="tg"><button class="main" data-cursor title="${cur[1]} (Esc)">${svg(cur[2])}</button>` +
            `<button class="more" data-more="cursor" title="Kiểu con trỏ">›</button></div>`;
    for (const g of GROUPS) {
      const t = groupTool[g.id] && g.tools.includes(groupTool[g.id]) ? groupTool[g.id] : g.tools[0];
      h += `<div class="tg" data-g="${g.id}"><button class="main" data-tool="${t}" title="${TT[t].name}">${svg(t)}</button>` +
           `<button class="more" data-more="${g.id}" title="Thêm công cụ">›</button></div>`;
    }
    h += `<div class="tg"><button class="main" data-tool="icon" data-emoji title="Icons (đang chọn ${lastEmoji})">${svg("emoji")}</button>` +
         `<button class="more" data-more="emoji" title="Chọn icon">›</button></div>`;
    h += '<div class="gap"></div>';
    h += `<div class="tg"><button class="main" data-tool="ruler" title="Measure (Shift + click)">${svg("ruler")}</button></div>`;
    h += `<div class="tg"><button class="main" data-tool="zoom" title="Zoom in">${svg("zoom")}</button></div>`;
    h += '<div class="gap"></div>';
    h += `<div class="tg"><button class="main" data-flag="magnet" title="Magnet mode: bám O/H/L/C">${svg("magnet")}</button>` +
         `<button class="more" data-more="magnet" title="Kiểu nam châm">›</button></div>`;
    h += `<div class="tg"><button class="main" data-flag="stay" title="Stay in drawing mode">${svg("stay")}</button></div>`;
    h += `<div class="tg"><button class="main" data-flag="locked" title="Lock all drawings">${svg("lockoff")}</button></div>`;
    h += `<div class="tg"><button class="main" data-hide title="Hide all drawings">${svg("hide")}</button>` +
         `<button class="more" data-more="hide" title="Tuỳ chọn ẩn">›</button></div>`;
    h += '<div class="gap"></div>';
    h += `<div class="tg"><button class="main" data-clear title="Remove drawings">${svg("trash")}</button>` +
         `<button class="more" data-more="trash" title="Tuỳ chọn xoá">›</button></div>`;
    $("left").innerHTML = h;
    syncLeft();
  }
  function syncLeft() {
    const t = draw.tool(), f = draw.flags();
    document.querySelectorAll("#left [data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    document.querySelectorAll("#favbar [data-fbtool]").forEach((b) => b.classList.toggle("on", b.dataset.fbtool === t));
    document.querySelectorAll("#left [data-cursor]").forEach((b) => b.classList.toggle("on", !t));
    document.querySelectorAll("#left [data-flag]").forEach((b) => b.classList.toggle("on", !!f[b.dataset.flag]));
    const hid = !!(f.hidden || S.hideInds);
    document.querySelectorAll("#left [data-hide]").forEach((b) => { b.classList.toggle("on", hid); b.innerHTML = svg(hid ? "hidden" : "hide"); });
    document.querySelectorAll('#left [data-flag="locked"]').forEach((b) => (b.innerHTML = svg(f.locked ? "lockon" : "lockoff")));
  }
  function removeAll(what) {
    if (what === "draw" || what === "all") draw.clear();
    if (what === "ind" || what === "all") { S.cfg.inds = []; saveCfg(); rebuildIndicators(); }
  }
  function pickTool(t, extra) {
    const g = GROUPS.find((x) => x.tools.includes(t));
    if (g && groupTool[g.id] !== t) { groupTool[g.id] = t; local.set("tvw:groups", groupTool); buildLeft(); }
    if (draw.eraser()) setCursor("cross");
    draw.setTool(draw.tool() === t && !extra ? null : t, extra);
  }
  function setCursor(mode) {
    cursorMode = mode; local.set("tvw:cursor", mode);
    const show = mode === "cross";
    chart.applyOptions({ crosshair: { vertLine: { visible: show, labelVisible: true }, horzLine: { visible: show, labelVisible: true } } });
    el.wrap.classList.toggle("cur-arrow", mode === "arrow");
    el.wrap.classList.toggle("cur-eraser", mode === "eraser");
    draw.setEraser(mode === "eraser");
    draw.setTool(null);
    buildLeft();
  }
  function setHide(what) {
    const f = draw.flags();
    if (what === "draw") draw.setFlag("hidden", !f.hidden);
    if (what === "ind") { S.hideInds = !S.hideInds; rebuildIndicators(); }
    if (what === "all") { const on = !(f.hidden && S.hideInds); draw.setFlag("hidden", on); S.hideInds = on; rebuildIndicators(); }
    syncLeft();
  }
  // ---- Cong cu yeu thich: ngoi sao trong menu -> thanh noi tren chart (Favorites toolbar cua TradingView)
  let favTools = local.get("tvw:favTools", []);
  const favStarTool = (t) => { const on = favTools.includes(t); return `<span class="fav-star${on ? " on" : ""}" data-fav-tool="${t}" title="${on ? "Bỏ khỏi" : "Thêm vào"} thanh Yêu thích">${on ? "★" : "☆"}</span>`; };
  function toggleFavTool(t) {
    favTools = favTools.includes(t) ? favTools.filter((x) => x !== t) : favTools.concat(t);
    local.set("tvw:favTools", favTools);
    buildFavBar();
  }
  function buildFavBar() {
    let fb = $("favbar");
    if (!favTools.length) { if (fb) fb.remove(); return; }
    if (!fb) {
      fb = document.createElement("div");
      fb.id = "favbar";
      el.wrap.appendChild(fb);
      const pos = local.get("tvw:favPos", null);
      if (pos) { fb.style.left = pos.x + "px"; fb.style.top = pos.y + "px"; fb.style.transform = "none"; }
      fb.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (!e.target.closest(".fb-grip")) return;
        e.preventDefault();
        const wr = el.wrap.getBoundingClientRect(), br = fb.getBoundingClientRect(), dx = e.clientX - br.left, dy = e.clientY - br.top;
        const mv = (ev) => {
          const x = Math.max(0, Math.min(wr.width - br.width, ev.clientX - wr.left - dx)), y = Math.max(0, Math.min(wr.height - br.height, ev.clientY - wr.top - dy));
          fb.style.left = x + "px"; fb.style.top = y + "px"; fb.style.transform = "none"; local.set("tvw:favPos", { x, y });
        };
        const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
        window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
      });
      fb.addEventListener("click", (e) => { const b = e.target.closest("[data-fbtool]"); if (b) pickTool(b.dataset.fbtool); });
    }
    fb.innerHTML = `<span class="fb-grip" title="Kéo để di chuyển"></span>` +
      favTools.filter((t) => TT[t]).map((t) => `<button data-fbtool="${t}" class="${draw.tool() === t ? "on" : ""}" title="${TT[t].name}">${svg(t)}</button>`).join("");
  }
  function toolItems(g) {
    const items = [];
    g.sections.forEach(([title, tools]) => {
      items.push({ title });
      tools.forEach((t) => items.push({ html: `${svg(t)}<span>${TT[t].name}</span>${KEYS[t] ? `<span class="key">${KEYS[t]}</span>` : ""}${favStarTool(t)}`, on: draw.tool() === t, run: () => pickTool(t) }));
    });
    return items;
  }
  // bam ngoi sao trong menu: bat/tat yeu thich, khong chon cong cu, khong dong menu
  function hookFavStars() {
    if (!menuEl) return;
    menuEl.addEventListener("click", (ev) => {
      const s = ev.target.closest("[data-fav-tool]");
      if (!s) return;
      ev.stopPropagation(); ev.preventDefault();
      toggleFavTool(s.dataset.favTool);
      const on = favTools.includes(s.dataset.favTool);
      s.classList.toggle("on", on); s.textContent = on ? "★" : "☆";
    }, true);
  }
  buildFavBar();
  $("left").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.cursor != null) { if (draw.tool()) draw.setTool(null); else setCursor(cursorMode); return; }
    if (b.dataset.emoji != null) { pickTool("icon", { icon: lastEmoji }); return; }
    if (b.dataset.tool) { pickTool(b.dataset.tool); return; }
    if (b.dataset.hide != null) { setHide("all"); return; }
    if (b.dataset.more) {
      const r = b.closest(".tg").getBoundingClientRect(), k = b.dataset.more;
      if (k === "cursor") { openMenu(r.right + 4, r.top, CURSORS.map(([m, n, ic]) => ({ html: `${svg(ic)}<span>${n}</span>`, on: cursorMode === m, run: () => setCursor(m) }))); return; }
      if (k === "hide") {
        const f = draw.flags();
        openMenu(r.right + 4, r.top, [{ html: (f.hidden ? "✓ " : "") + "Ẩn hình vẽ", run: () => setHide("draw") },
          { html: (S.hideInds ? "✓ " : "") + "Ẩn chỉ báo", run: () => setHide("ind") },
          { html: (f.hidden && S.hideInds ? "✓ " : "") + "Ẩn tất cả", run: () => setHide("all") }]);
        return;
      }
      if (k === "magnet") {
        const f = draw.flags();
        openMenu(r.right + 4, r.top, [
          { html: `${svg("magnet")}<span>Tắt nam châm</span>`, on: !f.magnet, run: () => { draw.setFlag("magnet", false); syncLeft(); } },
          { html: `${svg("magnet")}<span>Weak magnet (bám khi gần)</span>`, on: f.magnet && !f.magnetStrong, run: () => { draw.setFlag("magnet", true); draw.setFlag("magnetStrong", false); syncLeft(); } },
          { html: `${svg("magnet")}<span>Strong magnet (luôn bám)</span>`, on: f.magnet && f.magnetStrong, run: () => { draw.setFlag("magnet", true); draw.setFlag("magnetStrong", true); syncLeft(); } }]);
        return;
      }
      if (k === "trash") {
        const nd = draw.list().length, ni = S.cfg.inds.length;
        openMenu(r.right + 4, r.top, [
          { html: `${svg("trash")}<span>Xoá ${nd} hình vẽ</span>`, run: () => { if (nd && confirm(`Xoá ${nd} hình vẽ của mã này? (Ctrl+Z để hoàn tác)`)) removeAll("draw"); } },
          { html: `${svg("trash")}<span>Xoá ${ni} chỉ báo</span>`, run: () => { if (ni && confirm(`Xoá ${ni} chỉ báo trên chart?`)) removeAll("ind"); } },
          { html: `${svg("trash")}<span>Xoá ${nd} hình vẽ & ${ni} chỉ báo</span>`, run: () => { if ((nd || ni) && confirm("Xoá tất cả hình vẽ và chỉ báo?")) removeAll("all"); } }]);
        return;
      }
      if (k === "emoji") {
        openMenu(r.right + 4, r.top, [{ title: "Icons" }, { html: `<div class="emoji-grid">${EMOJI.map((x) => `<span data-e="${x}">${x}</span>`).join("")}</div>`, run: () => {} }]);
        menuEl.querySelector(".emoji-grid").addEventListener("click", (ev) => {
          const s = ev.target.closest("[data-e]");
          if (!s) return;
          ev.stopPropagation();
          lastEmoji = s.dataset.e; local.set("tvw:emoji", lastEmoji);
          closeMenu(); buildLeft(); pickTool("icon", { icon: lastEmoji });
        }, true);
        return;
      }
      openMenu(r.right + 4, r.top, toolItems(GROUPS.find((x) => x.id === k)));
      hookFavStars();
      return;
    }
    if (b.dataset.flag) { const k = b.dataset.flag; draw.setFlag(k, !draw.flags()[k]); syncLeft(); return; }
    if (b.dataset.clear != null) { if (confirm("Xoá tất cả hình vẽ của mã này? (Có thể hoàn tác bằng Ctrl+Z)")) draw.clear(); }
  });

  // ---------------- Cai dat hinh ve (giong hop Settings cua TradingView) ----------------
  const ALERT_TYPES = ["hline", "hray", "trend", "ray", "extended", "rect"];
  function openDrawMenu(id, x, y) {
    const d = draw.get(id);
    if (!d) return;
    const items = [{ title: TT[d.type] ? TT[d.type].name : d.type },
      { html: "⚙&nbsp; Cài đặt…", run: () => openDrawSettings(id) },
      { html: "⧉&nbsp; Nhân bản", run: () => draw.act(id, "clone") },
      { html: (d.lock ? "🔓&nbsp; Mở khoá" : "🔒&nbsp; Khoá"), run: () => draw.act(id, "lock") },
      { html: "👁&nbsp; Ẩn", run: () => draw.act(id, "hide") },
      { html: "⤒&nbsp; Đưa lên trên cùng", run: () => draw.act(id, "front") },
      { html: "⤓&nbsp; Đưa xuống dưới cùng", run: () => draw.act(id, "back") }];
    if (ALERT_TYPES.includes(d.type)) items.push({ html: "⏰&nbsp; Tạo cảnh báo…", run: () => draw.act(id, "alert") });
    items.push({ sep: true }, { html: '<span style="color:var(--down)">🗑&nbsp; Xoá</span>', run: () => draw.act(id, "del") });
    openMenu(x, y, items);
  }
  function openDrawSettings(id, startTab, isNew) {
    const d = draw.get(id);
    if (!d) return;
    const st = d.style || {};
    const name = TT[d.type] ? TT[d.type].name : d.type;
    const canColor = !draw.FIXED_COLOR.includes(d.type), canFill = draw.FILL_TOOLS.includes(d.type);
    const hasTxt = (draw.TEXT_STYLE_TOOLS.includes(d.type) && d.type !== "flag") || d.text != null || startTab === "text";
    const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#2962ff");
    const pad = (n) => String(n).padStart(2, "0");
    const iso = (t) => { const x = new Date(t * 1000); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}T${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`; };
    const sel = (cls, opts, v) => `<select class="${cls}">${opts.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    const tabs = [["style", "Kiểu"]].concat(hasTxt ? [["text", "Chữ"]] : [], [["coords", "Toạ độ"], ["vis", "Hiển thị"]]);
    const styleTab = (canColor ? `<div class="form-row"><label>Đường</label><input type="color" class="ds-color" value="${hex(st.color)}">` +
        sel("ds-width", [[1, "1px"], [2, "2px"], [3, "3px"], [4, "4px"]], st.width || 2) +
        sel("ds-ls", [["solid", "Liền ───"], ["dashed", "Gạch – – –"], ["dotted", "Chấm ·····"]], st.ls || "solid") + "</div>"
      : `<p class="muted">Công cụ này dùng bộ màu riêng (các mức Fibonacci / vùng lời-lỗ).</p>`) +
      (canFill ? `<div class="form-row"><label><input type="checkbox" class="ds-fillon" ${st.noFill ? "" : "checked"}> Nền</label><input type="color" class="ds-fill" value="${hex(st.fill || st.color)}">` +
        `<input type="range" class="ds-filla" min="0" max="100" value="${Math.round((st.fillA != null ? st.fillA : 0.2) * 100)}" title="Độ mờ"><span class="muted ds-fillav">${Math.round((st.fillA != null ? st.fillA : 0.2) * 100)}%</span></div>` : "");
    // Tab Chu giong TradingView: mau + co chu + Dam/Nghieng, o nhap nhieu dong, nen va vien
    const dark = S.cfg.theme === "dark", tipType = ["note", "pin"].includes(d.type);
    const defBox = d.type !== "text";
    const defTextC = d.type === "text" ? st.color : tipType ? (dark ? "#d1d4dc" : "#131722") : "#ffffff";
    const defBg = tipType ? (dark ? "#2a2e39" : "#ffffff") : st.color;
    const textTab = hasTxt ? `<div class="ds-trow"><input type="color" class="ds-tcolor" value="${hex(st.textColor || defTextC)}" title="Màu chữ">` +
        sel("ds-size", [10, 11, 12, 14, 16, 20, 24, 28, 32, 40, 48].map((s) => [s, s + ""]), d.size || (d.type === "text" ? 14 : 12)) +
        `<label class="ds-tog" title="Đậm"><input type="checkbox" class="ds-bold" ${(st.bold != null ? st.bold : d.type === "text") ? "checked" : ""}><b>B</b></label>` +
        `<label class="ds-tog" title="Nghiêng"><input type="checkbox" class="ds-italic" ${st.italic ? "checked" : ""}><i>I</i></label></div>` +
      `<textarea class="ds-text" rows="5" placeholder="Nhập chữ…">${esc(d.text || "")}</textarea>` +
      `<div class="form-row"><label><input type="checkbox" class="ds-bgon" ${(st.noBg ? false : (st.bg ? true : defBox)) ? "checked" : ""}> Nền</label><input type="color" class="ds-bg" value="${hex(st.bg || defBg)}"></div>` +
      `<div class="form-row"><label><input type="checkbox" class="ds-boron" ${st.border ? "checked" : ""}> Viền</label><input type="color" class="ds-bor" value="${hex(st.border || st.color)}"></div>` : "";
    const coords = d.pts.map((p, i) => `<div class="form-row"><label>Điểm ${i + 1}</label><input type="number" step="any" class="ds-p" data-i="${i}" value="${p.p}" title="Giá">` +
      `<input type="datetime-local" class="ds-t" data-i="${i}" value="${iso(p.t)}" title="Thời gian (UTC)"></div>`).join("") +
      (d.target != null ? `<div class="form-row"><label>Chốt lời</label><input type="number" step="any" class="ds-target" value="${d.target}"></div>` : "") +
      `<p class="muted" style="font-size:12px">Thời gian theo UTC, giống trục thời gian của chart.</p>`;
    const hid = d.hideTf || [];
    const visTab = `<p class="muted" style="margin-top:0">Hiện hình này trên các khung thời gian:</p><div class="ds-vis">` +
      TFS.map(([k, n, s]) => `<label><input type="checkbox" data-s="${s}" ${hid.includes(s) ? "" : "checked"}> ${n}</label>`).join("") + "</div>" +
      `<div style="margin-top:8px"><button class="btn ghost" type="button" data-visall="1">Chọn tất cả</button> <button class="btn ghost" type="button" data-visall="0">Bỏ tất cả</button></div>`;
    const body = `<div class="al-tabs ds-tabs">${tabs.map(([k, n], i) => `<button data-tab="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>` +
      `<div data-pane="style">${styleTab}</div>` + (hasTxt ? `<div data-pane="text" hidden>${textTab}</div>` : "") +
      `<div data-pane="coords" hidden>${coords}</div><div data-pane="vis" hidden>${visTab}</div>`;
    const dlg = dialog(name, body, `<button class="btn ghost" data-tpl>Mẫu ▾</button><span class="spacer"></span><button class="btn ghost" data-cancel>Huỷ</button><button class="btn" data-ok>OK</button>`);
    const q = (s) => dlg.el.querySelector(s), qa = (s) => [...dlg.el.querySelectorAll(s)];
    q(".ds-tabs").onclick = (e) => {
      const b = e.target.closest("[data-tab]"); if (!b) return;
      qa(".ds-tabs [data-tab]").forEach((x) => x.classList.toggle("on", x === b));
      qa("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab));
    };
    if (q(".ds-filla")) q(".ds-filla").oninput = (e) => (q(".ds-fillav").textContent = e.target.value + "%");
    qa("[data-visall]").forEach((b) => (b.onclick = () => qa(".ds-vis input").forEach((c) => (c.checked = b.dataset.visall === "1"))));
    // Hinh chu vua dat: Huy = bo hinh (giong TradingView); dong hop bang X cung vay
    let saved = false;
    const cancel = () => { dlg.close(); if (isNew && !saved) draw.discardNew(id); };
    q("[data-cancel]").onclick = cancel;
    dlg.el.querySelector("[data-x]").onclick = cancel;
    if (startTab && q(`.ds-tabs [data-tab="${startTab}"]`)) q(`.ds-tabs [data-tab="${startTab}"]`).click();
    if (startTab === "text" && q(".ds-text")) { const ta = q(".ds-text"); ta.focus(); ta.select(); }
    // Ctrl+Enter trong o chu = OK
    if (q(".ds-text")) q(".ds-text").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); q("[data-ok]").click(); } });
    const collect = () => {
      const s = Object.assign({}, st);
      if (canColor) { s.color = q(".ds-color").value; s.width = +q(".ds-width").value; s.ls = q(".ds-ls").value; }
      if (canFill) { s.noFill = !q(".ds-fillon").checked; s.fill = q(".ds-fill").value; s.fillA = q(".ds-filla").value / 100; }
      const patch = { style: s };
      if (hasTxt) {
        patch.text = q(".ds-text").value.slice(0, 1000);
        s.textColor = q(".ds-tcolor").value; patch.size = +q(".ds-size").value;
        s.bold = q(".ds-bold").checked; s.italic = q(".ds-italic").checked;
        s.noBg = !q(".ds-bgon").checked; s.bg = s.noBg ? s.bg : q(".ds-bg").value;
        s.border = q(".ds-boron").checked ? q(".ds-bor").value : null;
      }
      patch.pts = d.pts.map((p, i) => {
        const pv = parseFloat(q(`.ds-p[data-i="${i}"]`).value), tv = Date.parse(q(`.ds-t[data-i="${i}"]`).value + ":00Z") / 1000;
        return { t: isFinite(tv) ? tv : p.t, p: isFinite(pv) ? pv : p.p };
      });
      if (q(".ds-target")) { const tg = parseFloat(q(".ds-target").value); if (isFinite(tg)) patch.target = tg; }
      const hideTf = qa(".ds-vis input").filter((c) => !c.checked).map((c) => +c.dataset.s);
      patch.hideTf = hideTf.length ? hideTf : undefined;
      return patch;
    };
    q("[data-ok]").onclick = () => {
      const p = collect();
      saved = true;
      if (isNew && p.text != null && !p.text.trim()) { dlg.close(); draw.discardNew(id); return; } // chu rong: bo hinh
      draw.update(id, p); dlg.close();
    };
    q("[data-tpl]").onclick = (e) => {
      const r = e.target.getBoundingClientRect();
      openMenu(r.left, r.top - 90, [
        { html: "★&nbsp; Lưu làm mặc định cho " + esc(name), run: () => { draw.update(id, collect()); draw.act(id, "savedef"); toast("Đã lưu kiểu mặc định cho " + name, "ok"); dlg.close(); } },
        { html: "↺&nbsp; Bỏ kiểu mặc định đã lưu", run: () => { draw.act(id, "resetdef"); toast("Đã bỏ kiểu mặc định của " + name, "ok"); } }]);
    };
  }

  // ---------------- Menu / hop thoai ----------------
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(x, y, items) {
    closeMenu();
    menuEl = document.createElement("div");
    menuEl.className = "menu";
    items.forEach((it) => {
      if (it.sep) { menuEl.appendChild(document.createElement("hr")); return; }
      if (it.title) { const t = document.createElement("div"); t.className = "title"; t.textContent = it.title; menuEl.appendChild(t); return; }
      const b = document.createElement("button");
      b.className = "item" + (it.on ? " on" : "");
      b.innerHTML = it.html;
      b.onclick = () => { closeMenu(); it.run(); };
      menuEl.appendChild(b);
    });
    document.body.appendChild(menuEl);
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + "px";
    menuEl.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + "px";
  }
  document.addEventListener("pointerdown", (e) => { if (menuEl && !menuEl.contains(e.target) && !e.target.closest("[data-more], #typeBtn, #userBtn, #alertBtn, #pineNew, [data-tfmenu]")) closeMenu(); });

  function dialog(title, bodyHtml, buttons) {
    const ov = document.createElement("div");
    ov.className = "overlay";
    ov.innerHTML = `<div class="dialog" role="dialog"><header>${esc(title)}<button data-x title="Đóng">×</button></header><div class="body">${bodyHtml}</div>` +
      (buttons ? `<footer>${buttons}</footer>` : "") + "</div>";
    const close = () => ov.remove();
    ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
    ov.querySelector("[data-x]").onclick = close;
    document.body.appendChild(ov);
    return { el: ov, close };
  }

  function openIndicators() {
    const cats = {};
    // Script cua toi dat len dau, giong muc "My scripts" cua TradingView
    const mine = (S.scripts || []).map((sc) => { const d = getDef("custom:" + sc.id); return { id: "custom:" + sc.id, name: d ? d.name : sc.name + " (lỗi)", short: d ? "Pine" : "lỗi" }; });
    if (mine.length) cats["Script của tôi"] = mine;
    IND.list.forEach((d) => (cats[d.cat] = cats[d.cat] || []).push(d));
    const body = `<input class="search" id="indQ" placeholder="Tìm chỉ báo…" autocomplete="off">` +
      `<button class="btn ghost" id="indPine" style="width:100%;margin-bottom:8px">{ } Mở Pine Editor – tự viết chỉ báo</button><div class="ind-list" id="indL">` +
      Object.entries(cats).map(([c, ds]) => `<div class="cat">${esc(c)}</div>` +
        ds.map((d) => `<button data-id="${d.id}" data-q="${esc((d.name + " " + d.short).toLowerCase())}">${esc(d.name)} <span class="muted">${esc(d.short)}</span></button>`).join("")).join("") + "</div>";
    const dlg = dialog("Chỉ báo", body);
    const q = dlg.el.querySelector("#indQ");
    q.focus();
    q.addEventListener("input", () => {
      const v = q.value.trim().toLowerCase();
      dlg.el.querySelectorAll("#indL button").forEach((b) => (b.style.display = !v || b.dataset.q.includes(v) ? "" : "none"));
      dlg.el.querySelectorAll("#indL .cat").forEach((c) => (c.style.display = v ? "none" : ""));
    });
    dlg.el.querySelector("#indPine").onclick = () => { dlg.close(); openPine(); };
    dlg.el.querySelector("#indL").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-id]");
      if (!b) return;
      if (!getDef(b.dataset.id)) { dlg.close(); openPine(b.dataset.id.slice(7)); return; } // script loi: mo de sua
      addIndicator(b.dataset.id); dlg.close();
    });
  }

  function openIndSettings(inst) {
    const def = getDef(inst.id);
    if (!def) return;
    const inputs = def.inputs.map((i) => {
      const v = inst.params[i.key];
      if (i.type === "source" || i.type === "select") {
        const opts = i.type === "source" ? IND.sources : i.options;
        return `<div class="form-row"><label>${esc(i.label)}</label><select data-k="${i.key}">${opts.map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div>`;
      }
      const min = i.min != null ? i.min : i.type === "int" ? 1 : "";
      return `<div class="form-row"><label>${esc(i.label)}</label><input type="number" data-k="${i.key}" data-t="${i.type}" value="${v}" step="${i.type === "int" ? 1 : "any"}" min="${min}"></div>`;
    }).join("");
    const plots = def.plots.map((p) => `<div class="form-row"><label>${esc(p.name)}</label><input type="color" data-c="${p.key}" value="${plotColor(inst, p)}">` +
      (p.style ? "" : `<select data-w="${p.key}">${[1, 2, 3, 4].map((w) => `<option value="${w}"${w === plotWidth(inst, p) ? " selected" : ""}>${w}px</option>`).join("")}</select>`) + "</div>").join("");
    const dlg = dialog(def.name, (inputs ? `<div class="cat muted">Thông số</div>${inputs}` : "") + `<div class="cat muted" style="margin-top:12px">Kiểu hiển thị</div>${plots}`,
      `<button class="btn ghost" data-reset>Mặc định</button><button class="btn" data-ok>Áp dụng</button>`);
    dlg.el.querySelector("[data-reset]").onclick = () => {
      def.inputs.forEach((i) => (inst.params[i.key] = i.def)); delete inst.colors; delete inst.widths;
      dlg.close(); saveCfg(); rebuildIndicators();
    };
    dlg.el.querySelector("[data-ok]").onclick = () => {
      dlg.el.querySelectorAll("[data-k]").forEach((x) => {
        const i = def.inputs.find((y) => y.key === x.dataset.k);
        if (i.type === "source" || i.type === "select") inst.params[i.key] = x.value;
        else {
          const min = i.min != null ? i.min : i.type === "int" ? 1 : -Infinity;
          let n = Number(x.value);
          if (x.value === "" || !isFinite(n) || n < min || (i.min == null && i.type === "float" && n <= 0)) n = i.def;
          inst.params[i.key] = i.type === "int" ? Math.max(min, Math.min(5000, Math.round(n))) : n;
        }
      });
      inst.colors = {}; inst.widths = {};
      dlg.el.querySelectorAll("[data-c]").forEach((x) => (inst.colors[x.dataset.c] = x.value));
      dlg.el.querySelectorAll("[data-w]").forEach((x) => (inst.widths[x.dataset.w] = Number(x.value)));
      dlg.close(); saveCfg(); rebuildIndicators();
    };
  }

  function changePassword() {
    const dlg = dialog("Đổi mật khẩu",
      `<div class="form-row"><label>Mật khẩu hiện tại</label><input type="password" id="pwO" autocomplete="current-password"></div>` +
      `<div class="form-row"><label>Mật khẩu mới (≥ 8 ký tự)</label><input type="password" id="pwN" autocomplete="new-password"></div>` +
      `<div class="form-row"><label>Nhập lại mật khẩu mới</label><input type="password" id="pwN2" autocomplete="new-password"></div><p class="err" id="pwE"></p>`,
      `<button class="btn" data-ok>Đổi mật khẩu</button>`);
    dlg.el.querySelector("[data-ok]").onclick = async () => {
      const e = dlg.el.querySelector("#pwE"), n = dlg.el.querySelector("#pwN").value;
      if (n !== dlg.el.querySelector("#pwN2").value) { e.textContent = "Mật khẩu nhập lại không khớp"; return; }
      const r = await fetch("/api/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ old: dlg.el.querySelector("#pwO").value, new: n }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { dlg.close(); alert("Đã đổi mật khẩu"); return; }
      e.textContent = { "Mat khau moi toi thieu 8 ky tu": "Mật khẩu mới tối thiểu 8 ký tự", "Mat khau hien tai khong dung": "Mật khẩu hiện tại không đúng" }[j.error] || "Không đổi được mật khẩu";
    };
  }

  // ---------------- Thanh tren ----------------
  // ---- Khung thoi gian giong TradingView: nut Yeu thich tren thanh + menu ▾ co nhom (Ticks/Seconds/Minutes/Hours/Days) va ngoi sao
  const TF_GROUPS = [
    ["ticks", "TICKS", ["1 tick", "10 ticks", "100 ticks", "1000 ticks"]],
    ["seconds", "SECONDS", ["1 giây", "5 giây", "10 giây", "15 giây", "30 giây", "45 giây"]],
    ["minutes", "MINUTES", ["M1", "M2", "M3", "M5", "M10", "M15", "M30", "M45"]],
    ["hours", "HOURS", ["H1", "H2", "H3", "H4", "H6", "H8", "H12"]],
    ["days", "DAYS", ["D1", "W1", "MN1", "MN3", "MN6", "MN12"]]];
  const UNIT_GROUP = { M: "minutes", H: "hours", D: "days", W: "days", MN: "days" };
  let favTf = local.get("tvw:favTf", ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1", "MN1"]);
  let customTf = local.get("tvw:customTf", []);
  const tfFold = new Set(local.get("tvw:tfFold", ["ticks", "seconds"]));
  const tfSort = (a, b) => (tfParse(a) || [0, 0, 0])[2] - (tfParse(b) || [0, 0, 0])[2];
  function renderTfBar() {
    const keys = favTf.filter((k) => tfParse(k)).sort(tfSort);
    if (!keys.includes(S.cfg.tf) && tfParse(S.cfg.tf)) keys.push(S.cfg.tf); // khung dang xem khong nam trong yeu thich: van hien
    $("tfs").innerHTML = keys.map((k) => `<button data-tf="${k}" title="${tfParse(k)[5]}">${tfParse(k)[1]}</button>`).join("") +
      `<button data-tfmenu class="tf-dd" title="Chọn khung thời gian">▾</button>`;
  }
  function setTf(k) {
    if (!tfParse(k) || k === S.cfg.tf) return;
    S.cfg.tf = k; saveCfg(); renderTfBar(); syncTop();
    if (S.broker) loadBars(true);
  }
  function openTfMenu(anchor) {
    closeMenu();
    const r = anchor.getBoundingClientRect();
    menuEl = document.createElement("div");
    menuEl.className = "menu tf-menu";
    const row = (k) => {
      const p = tfParse(k), fav = favTf.includes(k), custom = customTf.includes(k);
      return `<div class="tf-row${S.cfg.tf === k ? " on" : ""}" data-pick="${k}"><span>${p[5]}</span>` +
        (custom ? `<button class="tf-x" data-delc="${k}" title="Xoá khung tuỳ chỉnh">×</button>` : "") +
        `<button class="tf-star${fav ? " on" : ""}" data-star="${k}" title="${fav ? "Bỏ khỏi" : "Thêm vào"} thanh trên">${fav ? "★" : "☆"}</button></div>`;
    };
    const html = [`<div class="tf-add" data-addtf>＋ Thêm khung tuỳ chỉnh…</div>`, `<form class="tf-form" hidden><input type="number" min="1" max="999" value="2" class="tf-n">` +
      `<select class="tf-u"><option value="M">phút</option><option value="H">giờ</option><option value="D">ngày</option><option value="W">tuần</option><option value="MN">tháng</option></select><button class="btn">Thêm</button></form>`];
    for (const [id, title, list] of TF_GROUPS) {
      const folded = tfFold.has(id), soon = id === "ticks" || id === "seconds";
      const keys = soon ? [] : list.concat(customTf.filter((k) => UNIT_GROUP[tfParse(k) ? tfParse(k)[6] : ""] === id && !list.includes(k))).sort(tfSort);
      html.push(`<div class="tf-sec" data-fold="${id}"><span>${title}</span><span class="tf-car">${folded ? "▾" : "▴"}</span></div>`);
      if (folded) continue;
      if (soon) html.push(list.map((n) => `<div class="tf-row dis" title="Cần dữ liệu tick từ MT5 - chưa hỗ trợ"><span>${n}</span><span class="muted tf-soon">cần dữ liệu tick</span></div>`).join(""));
      else html.push(keys.map(row).join(""));
    }
    menuEl.innerHTML = html.join("");
    document.body.appendChild(menuEl);
    menuEl.style.left = Math.max(4, Math.min(r.left, innerWidth - menuEl.offsetWidth - 4)) + "px";
    menuEl.style.top = r.bottom + 4 + "px";
    menuEl.style.maxHeight = (innerHeight - r.bottom - 16) + "px";
    menuEl.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-star]")) {
        const k = t.closest("[data-star]").dataset.star;
        favTf = favTf.includes(k) ? favTf.filter((x) => x !== k) : favTf.concat(k);
        local.set("tvw:favTf", favTf); renderTfBar(); syncTop(); openTfMenu(anchor); return;
      }
      if (t.closest("[data-delc]")) {
        const k = t.closest("[data-delc]").dataset.delc;
        customTf = customTf.filter((x) => x !== k); favTf = favTf.filter((x) => x !== k);
        local.set("tvw:customTf", customTf); local.set("tvw:favTf", favTf); renderTfBar(); syncTop(); openTfMenu(anchor); return;
      }
      if (t.closest("[data-fold]")) {
        const id = t.closest("[data-fold]").dataset.fold;
        if (tfFold.has(id)) tfFold.delete(id); else tfFold.add(id);
        local.set("tvw:tfFold", [...tfFold]); openTfMenu(anchor); return;
      }
      if (t.closest("[data-addtf]")) { menuEl.querySelector(".tf-form").hidden = false; menuEl.querySelector(".tf-n").focus(); return; }
      const p = t.closest("[data-pick]");
      if (p) { closeMenu(); setTf(p.dataset.pick); }
    });
    menuEl.querySelector(".tf-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const n = Math.max(1, Math.min(999, parseInt(menuEl.querySelector(".tf-n").value, 10) || 1)), u = menuEl.querySelector(".tf-u").value;
      const k = u + n;
      if (!tfParse(k)) return;
      if (!customTf.includes(k) && !TF_GROUPS.some((g) => g[2].includes(k))) { customTf.push(k); local.set("tvw:customTf", customTf); }
      if (!favTf.includes(k)) { favTf.push(k); local.set("tvw:favTf", favTf); }
      closeMenu(); setTf(k);
    });
  }
  function syncTop() {
    document.querySelectorAll("#tfs [data-tf]").forEach((b) => b.classList.toggle("on", b.dataset.tf === S.cfg.tf));
    const t = TYPE_LIST.find((x) => x[0] === S.cfg.type) || TYPE_LIST[1];
    $("typeBtn").innerHTML = `${typeIcon(t[0])} <span class="hide-sm">${t[1]}</span>`;
    $("typeBtn").title = "Kiểu biểu đồ: " + t[1];
  }
  $("tfs").addEventListener("click", (e) => {
    if (e.target.closest("[data-tfmenu]")) { if (menuEl && menuEl.classList.contains("tf-menu")) closeMenu(); else openTfMenu(e.target.closest("[data-tfmenu]")); return; }
    const b = e.target.closest("[data-tf]");
    if (b) setTf(b.dataset.tf);
  });
  renderTfBar();

  // ---- Kieu bieu do: menu co bieu tuong giong TradingView
  const TYPE_ICONS = {
    bars: '<path d="M7 4v12M7 7H4M7 13h3M14 3v12M14 6h-3M14 12h3"/>',
    candles: '<path d="M7 3v14M14 4v12"/><rect x="5" y="6" width="4" height="7"/><rect x="12" y="7" width="4" height="5" fill="currentColor"/>',
    hollow: '<path d="M7 3v3M7 13v4M14 4v3M14 12v4"/><rect x="5" y="6" width="4" height="7"/><rect x="12" y="7" width="4" height="5"/>',
    volcandles: '<path d="M6 4v12M14 3v14"/><rect x="4.5" y="7" width="3" height="5"/><rect x="11" y="6" width="6" height="8"/>',
    line: '<path d="M3 15l5-6 4 3 5-8"/>',
    linemark: '<path d="M3 15l5-6 4 3 5-8"/><circle cx="3" cy="15" r="1.2"/><circle cx="8" cy="9" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="17" cy="4" r="1.2"/>',
    step: '<path d="M3 15h4V9h5v3h5V4"/>',
    area: '<path d="M3 15l5-6 4 3 5-8v13H3z" fill="currentColor" fill-opacity=".25"/><path d="M3 15l5-6 4 3 5-8"/>',
    hlcarea: '<path d="M3 10l5-5 4 2 5-4M3 16l5-4 4 2 5-5M3 13l5-4 4 2 5-5"/>',
    baseline: '<path d="M3 10h14" stroke-dasharray="2 2"/><path d="M3 13l4-6 4 6 6-8"/>',
    columns: '<path d="M4 16V9h3v7M9 16V6h3v10M14 16v-5h3v5"/>',
    highlow: '<path d="M5 4v12M10 6v8M15 3v10" stroke-width="2.5"/>',
    heikin: '<path d="M7 3v14M14 4v12"/><rect x="5" y="6" width="4" height="7"/><rect x="12" y="8" width="4" height="4"/>'
  };
  const typeIcon = (k) => `<svg viewBox="0 0 20 20">${TYPE_ICONS[k] || TYPE_ICONS.candles}</svg>`;
  $("typeBtn").onclick = () => {
    if (menuEl && menuEl.classList.contains("type-menu")) { closeMenu(); return; }
    const r = $("typeBtn").getBoundingClientRect();
    const items = [];
    TYPES.forEach((t) => {
      if (!t) { items.push({ sep: true }); return; }
      items.push({ html: `${typeIcon(t[0])}<span>${t[1]}</span>`, on: S.cfg.type === t[0], run: () => { S.cfg.type = t[0]; saveCfg(); syncTop(); makeMain(t[0]); } });
    });
    items.push({ sep: true });
    TYPES_SOON.forEach(([n, why]) => items.push({ html: `<span class="dis">${n}</span><span class="key">${why}</span>`, run: () => toast(n + ": " + why, "ok") }));
    items.push({ sep: true }, { html: (S.cfg.vol ? "✓ " : "") + "Hiện Volume", run: () => { S.cfg.vol = !S.cfg.vol; saveCfg(); setVolume(); renderLegend(); } });
    openMenu(r.left, r.bottom + 4, items);
    menuEl.classList.add("type-menu");
    menuEl.style.maxHeight = (innerHeight - r.bottom - 16) + "px";
  };
  $("indBtn").onclick = openIndicators;
  $("undoBtn").onclick = undo;
  $("redoBtn").onclick = redo;
  $("themeBtn").onclick = () => { S.cfg.theme = S.cfg.theme === "dark" ? "light" : "dark"; local.set("tvw:theme", S.cfg.theme); saveCfg(); applyTheme(); };
  $("fullBtn").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  $("shotBtn").onclick = () => {
    const out = chartImage();
    const a = document.createElement("a");
    a.download = `ForexHub_${S.symbol}_${tfInfo()[1]}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.png`;
    a.href = out.toDataURL("image/png"); a.click();
  };
  // Anh chart (gom ca hinh ve) - dung cho nut chup anh va dang Y tuong
  function chartImage() {
    const c = chart.takeScreenshot(), d = $("draw");
    const out = document.createElement("canvas");
    out.width = c.width; out.height = c.height;
    const x = out.getContext("2d");
    x.drawImage(c, 0, 0);
    // Canvas hinh ve co dpr pixel / 1px CSS; anh chup co "scale" pixel / 1px CSS
    const dpr = window.devicePixelRatio || 1, scale = c.width / el.chart.clientWidth;
    x.drawImage(d, 0, 0, d.width / dpr * scale, d.height / dpr * scale);
    x.font = "bold 14px Segoe UI, sans-serif"; x.fillStyle = "#00d09c"; x.fillText(`ForexHub · ${S.symbol} · ${tfInfo()[1]}`, 12, out.height - 40);
    return out;
  }
  // ---- Khach chua dang nhap: xem chart tu do 1 phut (tinh tu lan vao dau tien), sau do phai dang ky / dang nhap
  const GUEST_MS = 60000;
  function startGuestGate() {
    try { if (sessionStorage.getItem("tvw:guestDismissed") === "1") return; } catch (e) {}
    let t0 = +local.get("tvw:guestStart", 0) || 0;
    if (!t0 || t0 > Date.now()) { t0 = Date.now(); local.set("tvw:guestStart", t0); }
    setTimeout(showGuestGate, Math.max(0, t0 + GUEST_MS - Date.now()));
  }
  function showGuestGate() {
    if ($("guestGate")) return;
    try { if (sessionStorage.getItem("tvw:guestDismissed") === "1") return; } catch (e) {}
    const g = document.createElement("div");
    g.id = "guestGate";
    g.innerHTML = `<div class="gg-card">
      <button type="button" class="gg-close" aria-label="Đóng" title="Đóng (Esc)">✕</button>
      <img src="/img/logo.svg" alt="ForexHub" class="gg-logo">
      <h2>Đăng ký miễn phí để tiếp tục</h2>
      <p class="muted">Tạo tài khoản ForexHub miễn phí để lưu hình vẽ, chỉ báo, cảnh báo giá, Pine Script và Watchlist trên mọi thiết bị.</p>
      <a class="btn" href="/register.html">Đăng ký miễn phí</a>
      <a class="btn ghost" href="/login.html">Đã có tài khoản? Đăng nhập</a>
      <button type="button" class="gg-skip">Để sau, tiếp tục xem chart</button></div>`;
    const closeGate = () => {
      try { sessionStorage.setItem("tvw:guestDismissed", "1"); } catch (e) {}
      g.remove();
      document.removeEventListener("keydown", onKey);
      if (S.broker && (!S.es || S.es.readyState === 2)) openStream();
    };
    const onKey = (ev) => { if (ev.key === "Escape") closeGate(); };
    g.querySelector(".gg-close").onclick = closeGate;
    g.querySelector(".gg-skip").onclick = closeGate;
    g.addEventListener("click", (ev) => { if (ev.target === g) closeGate(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(g);
  }
  // ---- Goc phai thanh tren: chon ngon ngu + profile (da dang nhap) / Dang nhap - Dang ky (khach)
  const LANGS = [["vi", "Tiếng Việt", "VI"], ["en", "English", "EN"]];
  const avColor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h},55%,45%)`; };
  function renderAccount() {
    const cur = LANGS.find((l) => l[0] === window.BTF_LANG) || LANGS[0];
    $("langBtn").innerHTML = `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 2.2 12 0 14M10 3c-2.2 2-2.2 12 0 14"/></svg><span data-noi18n class="lb-code">${cur[2]}</span>`;
    $("guestBtns").hidden = !S.guest;
    $("userBtn").hidden = !S.me;
    if (S.me) {
      const n = S.me.name || "?";
      $("userBtn").innerHTML = `<span class="av" style="background:${avColor(n)}" data-noi18n>${esc(n[0].toUpperCase())}</span><span class="un hide-sm" data-noi18n>${esc(n)}</span>`;
    }
  }
  $("langBtn").onclick = () => {
    const r = $("langBtn").getBoundingClientRect();
    const items = LANGS.map(([k, n]) => ({
      html: `<span data-noi18n>${k === window.BTF_LANG ? "✓ " : " "}${n}</span>`, run: () => { if (k !== window.BTF_LANG) window.BTF_setLang(k); } }));
    if (!matchMedia("(display-mode: standalone)").matches) items.push({ sep: true }, { html: "📲  Cài app", run: () => window.BTF_install() });
    openMenu(r.right - 180, r.bottom + 4, items);
  };
  renderAccount();
  $("userBtn").onclick = () => {
    const r = $("userBtn").getBoundingClientRect();
    if (!S.me) return;
    const n = S.me.name || "?";
    const items = [{ html: `<span class="um-h" data-noi18n><span class="av" style="background:${avColor(n)}">${esc(n[0].toUpperCase())}</span><b>${esc(n)}</b></span>` +
      `<span class="muted um-role">${S.me.role === "admin" ? "Quản trị viên" : "Thành viên"}</span>`, run: () => {} }, { sep: true }, { html: "Đổi mật khẩu", run: changePassword }];
    if (S.me && S.me.role === "admin") items.push({ html: "Quản trị tài khoản", run: () => (location.href = "/admin.html") });
    if (!matchMedia("(display-mode: standalone)").matches) items.push({ html: "📲  Cài app lên điện thoại / máy tính", run: () => window.BTF_install() });
    items.push({ sep: true }, { html: "Phím tắt", run: showKeys }, { html: "Đăng xuất", run: async () => { await fetch("/api/logout", { method: "POST" }); location.replace("/login.html"); } });
    openMenu(r.right - 220, r.bottom + 4, items);
  };
  function showKeys() {
    dialog("Phím tắt", `<table style="width:100%">${[
      ["Alt+T", "Trend line"], ["Alt+H", "Đường ngang"], ["Alt+J", "Tia ngang"], ["Alt+V", "Đường dọc"], ["Alt+C", "Đường chữ thập"],
      ["Alt+F", "Fib retracement"], ["Alt+Shift+R", "Hình chữ nhật"], ["Alt+X", "Chữ"], ["Alt+L / Alt+S", "Long / Short"], ["Alt+M", "Đo giá & thời gian"],
      ["Alt+R", "Reset chart"], ["Esc", "Huỷ công cụ / bỏ chọn"], ["Delete", "Xoá hình đang chọn"], ["Ctrl+Z / Ctrl+Y", "Hoàn tác / làm lại"],
      ["/", "Mở danh sách chỉ báo"], ["Lăn chuột", "Zoom"], ["Kéo trục giá", "Co giãn giá"], ["Double-click trục giá", "Tự co giãn lại"]
    ].map(([k, v]) => `<tr><td style="padding:4px 0"><b>${k}</b></td><td>${v}</td></tr>`).join("")}</table>`);
  }

  // ---------------- Phim tat ----------------
  window.addEventListener("keydown", (e) => {
    if ((e.target.closest && e.target.closest("input, textarea, select")) || document.querySelector(".overlay")) { if (e.key === "Escape") document.querySelector(".overlay") && document.querySelector(".overlay").remove(); return; }
    const k = e.key.toLowerCase();
    if (e.key === "Escape") { closeMenu(); draw.cancel(); return; }
    if (e.key === "Enter" && draw.finishPending()) { e.preventDefault(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && draw.deleteSelected()) { e.preventDefault(); return; }
    if (e.ctrlKey && k === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (e.ctrlKey && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); redo(); return; }
    if (e.key === "/") { e.preventDefault(); openIndicators(); return; }
    if (e.altKey) {
      const map = { t: "trend", h: "hline", j: "hray", v: "vline", c: "cross", f: "fib", x: "text", l: "long", s: "short", m: "measure" };
      if (k === "r" && e.shiftKey) { e.preventDefault(); pickTool("rect"); return; }
      if (k === "r") { e.preventDefault(); resetView(); return; }
      if (map[k]) { e.preventDefault(); pickTool(map[k]); }
    }
  });

  // ---------------- Keo chart len/xuong + auto scale ----------------
  let press = null;
  el.chart.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || draw.tool()) return;
    const ps = chart.priceScale("right");
    const wasAuto = ps.options().autoScale;
    if (wasAuto) ps.applyOptions({ autoScale: false });
    press = { y: e.clientY, wasAuto, moved: false };
  }, true);
  window.addEventListener("pointermove", (e) => { if (press && Math.abs(e.clientY - press.y) > 4) press.moved = true; });
  window.addEventListener("pointerup", () => {
    if (press && press.wasAuto && !press.moved) chart.priceScale("right").applyOptions({ autoScale: true });
    press = null; syncAuto();
  });
  function syncAuto() { $("autoBtn").classList.toggle("on", chart.priceScale("right").options().autoScale); }
  $("autoBtn").onclick = () => { chart.priceScale("right").applyOptions({ autoScale: true }); syncAuto(); };
  function resetView() {
    chart.priceScale("right").applyOptions({ autoScale: true });
    chart.timeScale().applyOptions({ barSpacing: 8, rightOffset: 12 });
    chart.timeScale().scrollToRealTime();
    syncAuto();
  }
  // Nhan cua khung phu di theo khi nguoi dung keo vach chia khung hoac doi kich thuoc
  new ResizeObserver(() => requestAnimationFrame(layoutPaneLegends)).observe(el.chart);
  setInterval(layoutPaneLegends, 400);

  // ---------------- Du lieu ----------------
  const toBar = (a) => ({ time: a[0], open: a[1], high: a[2], low: a[3], close: a[4], volume: a[5] });
  // Thanh tren qua dai so voi man hinh -> thu gon dan tung bac de cac nut ben phai (ngon ngu, profile...) luon nhin thay
  function fitTop() {
    const top = $("top");
    const lv = ["c1", "c2", "c3", "c4", "c5"];
    top.classList.remove(...lv);
    for (const c of lv) {
      if (top.scrollWidth <= top.clientWidth + 1) break;
      top.classList.add(c);
    }
  }
  window.addEventListener("resize", debounce(fitTop, 100));
  setInterval(fitTop, 3000); // noi dung thay doi (ten ma, so canh bao, ngon ngu...)
  setTimeout(fitTop, 300);
  function setStatus(ok, text) { $("dot").className = ok ? "live" : "off"; $("statusText").textContent = text; }

  async function loadBrokers(first) {
    let list;
    try { list = await api("/api/brokers"); } catch (e) { if (e.message !== "401") setStatus(false, "Mất kết nối server"); return; }
    S.brokers = list;
    const empty = $("empty");
    if (!list.length) {
      empty.style.display = "flex";
      empty.innerHTML = "<div>Chưa có dữ liệu sàn nào.<br>Đang chờ MT5 lấy giá kết nối (service <b>TVWebFeed</b>).</div>";
      return;
    }
    empty.style.display = "none";
    $("broker").innerHTML = list.map((b) => `<option value="${esc(b.key)}">${esc(b.name)}</option>`).join("");
    const want = S.broker ? S.broker.key : S.cfg.broker;
    const pick = list.find((b) => b.key === want) || list[0];
    $("broker").value = pick.key;
    if (first || !S.broker || S.broker.key !== pick.key) selectBroker(pick.key);
    else S.broker = pick;
    updateLiveStatus();
  }
  function selectBroker(key) {
    S.broker = S.brokers.find((b) => b.key === key);
    if (!S.broker) return;
    S.cfg.broker = key; saveCfg();
    const syms = S.broker.symbols || [];
    // nhom theo loai (Forex, Metals, Crypto...) lay tu duong dan ma trong MT5
    const groups = {};
    syms.forEach((s) => (groups[s.cat || "Khác"] = groups[s.cat || "Khác"] || []).push(s));
    $("symbol").innerHTML = Object.keys(groups).map((c) => `<optgroup label="${esc(c)}">` +
      groups[c].map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join("") + "</optgroup>").join("");
    const want = S.cfg.symbols[key];
    const pick = syms.find((s) => s.name === want) || syms.find((s) => s.core && s.name.startsWith("XAU")) ||
      syms.find((s) => s.name.startsWith("XAUUSD")) || syms.find((s) => s.core) || syms[0];
    if (pick) { $("symbol").value = pick.name; selectSymbol(pick.name); }
  }
  // Hop tim ma (giong Symbol Search cua TradingView): tim theo ten / mo ta, loc theo san va loai
  function openSymbolSearch(onPick, title, initial) {
    const all = [];
    S.brokers.forEach((b) => (b.symbols || []).forEach((s) => all.push({ b, s, q: (b.name + " " + b.key + " " + s.name + " " + (s.desc || "") + " " + (s.cat || "")).toLowerCase() })));
    const cats = [...new Set(all.map((x) => x.s.cat || "Khác"))];
    const dlg = dialog(title || "Tìm mã", `<input class="search" id="ssQ" placeholder="Tìm mã hoặc tên (vd: XAU, EURUSD, Bitcoin)…" autocomplete="off">
      <div class="ss-f"><select id="ssB"><option value="">Tất cả sàn</option>${S.brokers.map((b) => `<option value="${esc(b.key)}">${esc(b.name)}</option>`).join("")}</select>
      <select id="ssC"><option value="">Tất cả loại</option>${cats.map((c) => `<option>${esc(c)}</option>`).join("")}</select><span class="muted" id="ssN"></span></div>
      <div class="ss-list" id="ssL"></div>`);
    dlg.el.querySelector(".dialog").classList.add("ss-dlg");
    const q = (id) => dlg.el.querySelector("#" + id);
    let shown = [];
    const render = () => {
      const v = q("ssQ").value.trim().toLowerCase(), bk = q("ssB").value, cat = q("ssC").value;
      shown = all.filter((x) => (!bk || x.b.key === bk) && (!cat || (x.s.cat || "Khác") === cat) && (!v || x.q.includes(v)));
      // ma bat dau bang chu dang go len truoc
      if (v) shown.sort((a, c) => (c.s.name.toLowerCase().startsWith(v) ? 1 : 0) - (a.s.name.toLowerCase().startsWith(v) ? 1 : 0));
      q("ssN").textContent = shown.length + " mã";
      q("ssL").innerHTML = shown.slice(0, 300).map((x, i) => `<div data-i="${i}" class="ss-row" role="button" tabindex="0">` +
        `<span class="ss-fav${isFav(x.b.key, x.s.name) ? " on" : ""}" data-sfav="${i}" title="Yêu thích">${isFav(x.b.key, x.s.name) ? "★" : "☆"}</span>${symIcon(x.s.name)}<b>${esc(x.s.name)}</b>` +
        `<span class="muted ss-d">${esc(x.s.desc || "")}</span><span class="ss-c">${esc(x.s.cat || "")}</span><span class="ss-b">${esc(x.b.name)}</span></div>`).join("") ||
        '<p class="muted" style="padding:16px">Không tìm thấy mã nào</p>';
    };
    ["ssQ", "ssB", "ssC"].forEach((id) => q(id).addEventListener(id === "ssQ" ? "input" : "change", render));
    q("ssQ").addEventListener("keydown", (e) => { if (e.key === "Enter" && shown[0]) { dlg.close(); onPick(shown[0].b.key, shown[0].s.name); } });
    q("ssL").addEventListener("click", async (e) => {
      const f = e.target.closest("[data-sfav]");
      if (f) { const x = shown[+f.dataset.sfav]; await toggleFav(x.b.key, x.s.name); const st = q("ssL").scrollTop; render(); q("ssL").scrollTop = st; return; } // ngoi sao: khong dong hop
      const r = e.target.closest("[data-i]"); if (!r) return; const x = shown[+r.dataset.i]; dlg.close(); onPick(x.b.key, x.s.name);
    });
    if (initial) q("ssQ").value = initial;
    render();
    q("ssQ").focus();
  }
  $("symSearch").onclick = () => openSymbolSearch(goSymbol);
  // Go chu cai bat ky tren chart -> mo tim ma (giong TradingView)
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1 || !/[a-z0-9]/i.test(e.key)) return;
    if ((e.target.closest && e.target.closest("input, textarea, select")) || document.querySelector(".overlay") || menuEl) return;
    e.preventDefault();
    openSymbolSearch(goSymbol, "Tìm mã", e.key);
  });
  function selectSymbol(name) {
    if (isMobile() && SB.tab) openSide(SB.tab); // dien thoai: chon ma trong Watchlist -> dong bang, hien chart
    const info = (S.broker.symbols || []).find((s) => s.name === name);
    S.symbol = name;
    S.digits = info ? info.digits : 2;
    S.cfg.symbols[S.broker.key] = name; saveCfg();
    makeMain(S.cfg.type, true);
    loadDrawings();
    loadBars(true);
    openStream();
    refreshAlertLines();
    try { syncFav(); } catch (e) {} // ngoi sao Yeu thich cua ma moi
  }

  async function loadBars(resetViewToo) {
    if (S.replay && !S.replay.reloading) stopReplay(true); // doi khung/ma: thoat replay
    const gen = ++S.gen;
    const key = S.broker.key, sym = S.symbol, tf = baseOf(S.cfg.tf); // khung ghep: tai khung goc roi ghep
    let data;
    try { data = await api(`/api/bars?broker=${encodeURIComponent(key)}&symbol=${encodeURIComponent(sym)}&tf=${tf}`); }
    catch (e) {
      if (gen !== S.gen || e.message === "401") return;
      S.bars = []; main.setData([]); volume.setData([]); renderLegend();
      $("legH").textContent = `${sym} · ${tfInfo()[1]} · đang chờ dữ liệu từ MT5…`;
      setTimeout(() => { if (gen === S.gen) loadBars(resetViewToo); }, 2000);
      return;
    }
    if (gen !== S.gen) return;
    S.base = data.bars.map(toBar);
    S.bars = aggregateBars(S.base, tfInfo());
    drawnLen = S.bars.length;
    main.setData(mainData());
    fixColumnsBase();
    if (S.cfg.type === "baseline") main.applyOptions({ baseValue: { type: "price", price: S.bars[Math.max(0, S.bars.length - 100)].close } });
    setVolume();
    calcIndicators(true);
    if (resetViewToo) resetView();
    renderLegend();
    draw.redraw();
  }

  function applyTick(t) {
    if (!t || !S.bars.length) return;
    $("quote").innerHTML = `<span class="hide-sm">Bid</span> <span class="bid">${fmt(t.bid)}</span> <span class="hide-sm">Ask</span> <span class="ask">${fmt(t.ask)}</span>`;
    S.offset = t.time - Date.now() / 1000;
    S.lastTick = Date.now();
    if (S.replay) return; // dang replay: khong ve gia moi len chart
    const info = tfInfo(), a = t.bars && t.bars[info[3]];
    if (!a) return;
    const b = toBar(a);
    if (info[4] === 1) {
      const n = S.bars.length, last = S.bars[n - 1];
      if (b.time === last.time) S.bars[n - 1] = b;
      else if (b.time > last.time) S.bars.push(b);
      else return;
    } else {
      // khung ghep: cap nhat nen khung goc roi ghep lai nen cuoi
      const B = S.base || [], lb = B[B.length - 1];
      if (lb && b.time === lb.time) B[B.length - 1] = b;
      else if (!lb || b.time > lb.time) B.push(b);
      else return;
      const k = tfBucket(b.time, info);
      let i = B.length - 1;
      while (i > 0 && tfBucket(B[i - 1].time, info) === k) i--;
      const agg = aggregateBars(B.slice(i), info)[0], last = S.bars[S.bars.length - 1];
      if (last && agg.time === last.time) S.bars[S.bars.length - 1] = agg;
      else if (!last || agg.time > last.time) S.bars.push(agg);
      else return;
    }
    // Gom tick: gia co the ve toi 10 lan/giay, chart chi ve lai ~6 lan/giay de thao tac ve van muot
    if (!tickTimer) tickTimer = setTimeout(flushTick, TICK_MS);
  }
  // Dien thoai: CPU yeu hon -> gom tick lau hon mot chut (4 lan/giay) de cuon/zoom/ve muot
  const IS_TOUCH = matchMedia("(pointer: coarse)").matches;
  const TICK_MS = IS_TOUCH ? 250 : 150;
  let tickTimer = null, drawnLen = 0, lastIndCalc = 0;
  function flushTick() {
    tickTimer = null;
    if (S.replay || !S.bars.length) return;
    const n = S.bars.length;
    if (drawnLen && n - drawnLen > 1) { main.setData(mainData()); setVolume(); }
    else { try { main.update(lastMainPoint()); } catch (e) { main.setData(mainData()); } updateVolumeLast(); }
    const newBar = n !== drawnLen;
    drawnLen = n;
    // Chi bao: tinh ngay khi co nen moi, con lai toi da 2 lan/giay; dang keo/ve tren chart thi hoan lai
    if (!S.uiBusy && (newBar || Date.now() - lastIndCalc > 500)) { calcIndicators(false); lastIndCalc = Date.now(); }
    else if (!tickTimer) tickTimer = setTimeout(flushTick, 500);
    if (S.hover == null || S.hover >= n - 2) renderLegend();
  }
  // Dang nhan chuot tren chart (keo, ve, sua hinh): tam hoan tinh chi bao
  el.wrap.addEventListener("pointerdown", () => { S.uiBusy = true; }, true);
  window.addEventListener("pointerup", () => { if (S.uiBusy) { S.uiBusy = false; if (!tickTimer) tickTimer = setTimeout(flushTick, 50); } });

  function openStream() {
    if (S.es) S.es.close();
    const key = S.broker.key, sym = S.symbol;
    const es = new EventSource(`/api/stream?broker=${encodeURIComponent(key)}&symbol=${encodeURIComponent(sym)}`);
    S.es = es;
    let hadError = false;
    es.onmessage = (e) => { if (S.es !== es) return; try { applyTick(JSON.parse(e.data)); } catch (x) {} updateLiveStatus(); };
    es.onopen = () => { if (hadError) { hadError = false; if (!S.replay) loadBars(false); } updateLiveStatus(); };
    es.onerror = () => {
      hadError = true; setStatus(false, "Mất kết nối, đang thử lại…");
      if (!S.guest) fetch("/api/me").then((r) => { if (r.status === 401) location.replace("/login.html"); }).catch(() => {});
    };
  }
  // App chay nen (chuyen app khac / tat man hinh) qua 20 giay: dong luong gia de do ton pin, 3G/4G;
  // mo lai thi noi lai va tai nen moi ngay
  let bgTimer = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(bgTimer);
      bgTimer = setTimeout(() => { if (document.hidden && S.es) { S.es.close(); S.es = null; S.bgClosed = true; } }, 20000);
    } else {
      clearTimeout(bgTimer);
      if (S.bgClosed && S.broker && !$("guestGate")) { S.bgClosed = false; if (!S.replay) loadBars(false); openStream(); }
    }
  });
  function updateLiveStatus() {
    if (!S.broker) return;
    const tickFresh = S.lastTick && (Date.now() - S.lastTick < 120000);
    const age = Date.now() / 1000 - (S.broker.updated || 0);
    if (S.es && S.es.readyState === 2) return;
    if (tickFresh || age < 120) setStatus(true, `Live · ${S.broker.server || S.broker.name}`);
    else setStatus(false, "Đang kết nối dữ liệu…");
  }

  // Dem nguoc den khi dong nen: o rieng nam NGAY DUOI nhan gia cuoi tren truc gia (giong TradingView)
  const cdEl = document.createElement("div");
  cdEl.id = "barCd";
  $("wrap").appendChild(cdEl);
  let cdText = "";
  setInterval(() => {
    cdText = "";
    if (!main || !S.bars.length) return;
    const tf = tfInfo()[2], last = S.bars[S.bars.length - 1];
    const now = Date.now() / 1000 + S.offset;
    const left = Math.floor(last.time + tf - now);
    if (left > 0 && left <= tf && tf < 86400 && Date.now() - S.lastTick < 120000) {
      const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
      cdText = (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s).padStart(2, "0");
    }
  }, 250);
  (function cdLoop() {
    requestAnimationFrame(cdLoop);
    const last = main && S.bars.length ? S.bars[S.bars.length - 1] : null;
    const y = last && cdText ? main.priceToCoordinate(last.close) : null;
    let pw = 0;
    try { pw = chart.priceScale("right").width(); } catch (e) {}
    const paneH = $("chart").clientHeight - chart.timeScale().height();
    if (y == null || !pw || y < 0 || y > paneH - 30) { if (cdEl.style.display !== "none") cdEl.style.display = "none"; return; }
    const o = main.options(), up = last.close >= last.open;
    const bg = (up ? o.upColor : o.downColor) || o.lineColor || o.color || "#2962ff";
    const css = `display:block;left:${chart.timeScale().width()}px;top:${Math.round(y + 10)}px;width:${pw}px;background:${bg}`;
    if (cdEl._css !== css) { cdEl._css = css; cdEl.style.cssText = css; }
    if (cdEl.textContent !== cdText) cdEl.textContent = cdText;
  })();

  $("broker").onchange = () => selectBroker($("broker").value);
  $("symbol").onchange = () => selectSymbol($("symbol").value);

  // ---------------- Khoi dong ----------------
  async function init() {
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      if (r.status === 401) { S.guest = true; S.me = null; startGuestGate(); }
      else if (!r.ok) throw new Error(String(r.status));
      else S.me = await r.json();
      renderAccount();
    }
    catch (e) {
      const em = $("empty");
      em.style.display = "flex";
      em.innerHTML = "Không kết nối được server chart (lỗi " + esc(e.message) + ").<br>" +
        "Hãy đóng các cửa sổ server cũ rồi chạy lại <b>start.bat</b>.";
      setStatus(false, "Lỗi server");
      return;
    }
    if (!S.guest) try {
      const remote = await api("/api/store/settings");
      if (remote && typeof remote === "object") { S.cfg = Object.assign({}, DEF, remote); local.set("tvw:theme", S.cfg.theme); }
    } catch (e) {}
    try { const sc = S.guest ? [] : await api("/api/store/scripts"); S.scripts = Array.isArray(sc) ? sc : []; } catch (e) { S.scripts = []; }
    S.cfg.inds = (S.cfg.inds || []).filter((i) => String(i.id).startsWith("custom:") ? S.scripts.some((s) => "custom:" + s.id === i.id) : IND.byId[i.id])
      .map((i) => Object.assign({ uid: uid() }, i));
    applyTheme(); syncTop(); setCursor(cursorMode);
    makeMain(S.cfg.type, true);
    rebuildIndicators();
    await loadBrokers(true);
    setInterval(() => loadBrokers(false), 30000);
  }

  // ---------------- Pine Editor ----------------
  const saveScripts = () => putStore("scripts", S.scripts);
  let pineCur = null; // id script dang sua (null = script moi chua luu)
  function openPine(id) {
    const p = $("pine");
    $("tester").hidden = true; // dung chung khung duoi voi Strategy Tester
    p.hidden = false;
    el.wrap.classList.add("with-pine");
    const sc = id && S.scripts.find((x) => x.id === id);
    if (sc) { pineCur = sc.id; $("pineCode").value = sc.code; }
    else if (!$("pineCode").value) { pineCur = null; $("pineCode").value = window.TVPine.TEMPLATES[0].code; }
    fillPineSel();
    checkPine();
    $("pineCode").focus();
  }
  function closePine() { $("pine").hidden = true; el.wrap.classList.remove("with-pine"); }
  function fillPineSel() {
    $("pineSel").innerHTML = `<option value="">— Script mới (chưa lưu) —</option>` +
      S.scripts.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
    $("pineSel").value = pineCur || "";
  }
  function pineMsg(text, kind) { const m = $("pineMsg"); m.textContent = text; m.className = "pine-msg " + (kind || ""); }
  // Kiem tra cu phap, bao loi theo dong
  function checkPine() {
    try {
      const c = window.TVPine.compile($("pineCode").value);
      (c.needTfs || []).forEach(loadHtf);
      const test = S.bars.length ? c.run(S.bars, {}, pineCtx()) : null;
      const info = `✓ ${c.meta.name} · ${c.meta.overlay ? "vẽ trên chart giá" : "khung riêng"} · ${c.plots.length} plot, ${c.inputs.filter((i) => i.type !== "skip").length} input`;
      const st = test && test._strategy ? `  ·  ${test._strategy.stats.total} lệnh, lãi ${test._strategy.stats.net.toFixed(2)}` : test && test._markers.length ? `  ·  ${test._markers.length} tín hiệu` : "";
      pineMsg(info + st + (test ? `  ·  ${test._ms} ms` : "") + (c.warnings.length ? "  ·  ⚠ " + c.warnings.join("; ") : ""), c.warnings.length ? "warn" : "ok");
      return c;
    } catch (e) {
      pineMsg((e.line ? `Dòng ${e.line}: ` : "") + e.message, "err");
      return null;
    }
  }
  function savePine() {
    const code = $("pineCode").value;
    const c = checkPine();
    const name = c ? c.meta.name : (pineCur && (S.scripts.find((x) => x.id === pineCur) || {}).name) || "Script";
    let sc = pineCur && S.scripts.find((x) => x.id === pineCur);
    if (!sc) { if (S.scripts.length >= 50) { pineMsg("Tối đa 50 script. Hãy xoá bớt.", "err"); return null; } sc = { id: uid() }; S.scripts.push(sc); pineCur = sc.id; }
    Object.assign(sc, { name, code, updated: Date.now() });
    delete scriptCache[sc.id];
    saveScripts(); fillPineSel();
    if (S.cfg.inds.some((i) => i.id === "custom:" + sc.id)) rebuildIndicators(); // cap nhat ngay tren chart
    if (c) pineMsg(`Đã lưu "${name}"` + (c.warnings.length ? "  ·  ⚠ " + c.warnings.join("; ") : ""), "ok");
    return c ? sc : null;
  }
  $("pineBtn").onclick = () => ($("pine").hidden ? openPine(pineCur) : closePine());
  $("pineClose").onclick = closePine;
  $("pineSave").onclick = savePine;
  $("pineAdd").onclick = () => {
    const sc = savePine();
    if (!sc) return;
    const id = "custom:" + sc.id;
    if (S.cfg.inds.some((i) => i.id === id)) { pineMsg(`"${sc.name}" đã có trên chart (đã cập nhật)`, "ok"); return; }
    addIndicator(id);
    pineMsg(`Đã thêm "${sc.name}" vào chart`, "ok");
  };
  $("pineNew").onclick = () => {
    const r = $("pineNew").getBoundingClientRect();
    openMenu(r.left, r.bottom + 4, [{ title: "Bắt đầu từ mẫu" }].concat(window.TVPine.TEMPLATES.map((t) => ({ html: esc(t.name), run: () => {
      pineCur = null; $("pineCode").value = t.code; fillPineSel(); checkPine();
    } }))));
  };
  $("pineDel").onclick = () => {
    if (!pineCur) { $("pineCode").value = ""; checkPine(); return; }
    const sc = S.scripts.find((x) => x.id === pineCur);
    if (!sc || !confirm(`Xoá script "${sc.name}"? Chỉ báo này cũng bị gỡ khỏi chart.`)) return;
    S.scripts = S.scripts.filter((x) => x !== sc);
    S.cfg.inds = S.cfg.inds.filter((i) => i.id !== "custom:" + sc.id);
    saveScripts(); saveCfg(); rebuildIndicators();
    pineCur = null; $("pineCode").value = ""; fillPineSel(); pineMsg(`Đã xoá "${sc.name}"`, "ok");
  };
  $("pineSel").onchange = () => {
    const id = $("pineSel").value;
    const sc = S.scripts.find((x) => x.id === id);
    pineCur = sc ? sc.id : null;
    $("pineCode").value = sc ? sc.code : "";
    checkPine();
  };
  $("pineCode").addEventListener("keydown", (e) => {
    const ta = e.target;
    if (e.key === "Tab") { // Tab = 4 dau cach nhu Pine Editor
      e.preventDefault();
      const s = ta.selectionStart;
      ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(ta.selectionEnd);
      ta.selectionStart = ta.selectionEnd = s + 4;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); savePine(); }
    if (e.ctrlKey && e.key === "Enter") { e.preventDefault(); $("pineAdd").click(); }
    if (e.key === "Escape") closePine();
  });
  $("pineCode").addEventListener("input", debounce(checkPine, 500));
  // Keo mep tren de doi chieu cao khung soan
  $("pineGrip").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const startY = e.clientY, startH = $("pine").offsetHeight, max = el.wrap.clientHeight - 120;
    const mv = (ev) => { el.wrap.style.setProperty("--pine-h", Math.max(140, Math.min(max, startH - (ev.clientY - startY))) + "px"); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });

  // ---------------- Canh bao (Alert) ----------------
  const OPS = [["cross", "Cắt"], ["cross_up", "Cắt lên"], ["cross_down", "Cắt xuống"], ["gt", "Lớn hơn"], ["lt", "Nhỏ hơn"], ["enter", "Vào vùng"], ["exit", "Ra khỏi vùng"]];
  const LEFTS = [["price", "Giá"], ["rsi", "RSI"], ["sma", "SMA"], ["ema", "EMA"]];
  const TRIGGERS = [["once", "Chỉ một lần"], ["bar", "Mỗi nến một lần"], ["every", "Mỗi lần (tối đa 1 lần/phút)"]];
  const opName = (op) => (OPS.find((o) => o[0] === op) || OPS[0])[1].toLowerCase();
  S.alerts = null;

  function describeAlert(a) {
    const left = a.left === "price" ? "Giá" : a.left.toUpperCase() + " " + a.leftLen;
    let right;
    if (a.right === "value") right = fmt(a.value);
    else if (a.right === "channel") right = `${fmt(a.value)} – ${fmt(a.value2)}`;
    else if (a.right === "line") right = a.ray ? "tia xu hướng" : "đường xu hướng";
    else right = a.right.toUpperCase() + " " + a.rightLen;
    const tf = a.left !== "price" || a.right === "sma" || a.right === "ema" ? ` (${(TFS.find((t) => t[0] === a.tf) || [0, a.tf])[1]})` : "";
    return `${a.symbol}: ${left} ${opName(a.op)} ${right}${tf}`;
  }
  // Doi khoa JSON server (PascalCase) <-> client (camelCase)
  const fromSrv = (x) => { const o = {}; Object.keys(x).forEach((k) => (o[k[0].toLowerCase() + k.slice(1)] = x[k])); return o; };
  const toSrv = (x) => { const o = {}; Object.keys(x).forEach((k) => (o[k[0].toUpperCase() + k.slice(1)] = x[k])); return o; };

  async function loadAlerts() {
    try { const r = await api("/api/alerts"); S.alerts = r.alerts.map(fromSrv); S.alertEvents = r.events.map(fromSrv); }
    catch (e) { S.alerts = S.alerts || []; }
    refreshAlertLines(); syncAlertBtn();
  }
  function syncAlertBtn() {
    const n = (S.alerts || []).filter((a) => a.active).length;
    $("alertBtn").querySelector(".cnt").textContent = n ? n : "";
    // thanh ben phai: cap nhat danh sach canh bao / thong bao
    try { syncBadges(); if (SB.tab === "alerts" || SB.tab === "notif") renderSide(); } catch (e) {}
  }

  // Duong canh bao tren chart (gia) cho ma dang xem
  let alertLines = [];
  function refreshAlertLines() {
    alertLines.forEach((x) => { try { x.s.removePriceLine(x.l); } catch (e) {} });
    alertLines = [];
    if (!main || !S.broker || !S.alerts) return;
    S.alerts.filter((a) => a.active && a.broker === S.broker.key && a.symbol === S.symbol && a.left === "price" && (a.right === "value" || a.right === "channel"))
      .forEach((a) => [a.value].concat(a.right === "channel" ? [a.value2] : []).forEach((p) => {
        alertLines.push({ s: main, l: main.createPriceLine({ price: p, color: "#ff9800", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "⏰" }) });
      }));
  }

  function newAlert(extra) {
    const last = S.bars.length ? S.bars[S.bars.length - 1].close : 0;
    return Object.assign({ broker: S.broker ? S.broker.key : "", symbol: S.symbol, tf: baseOf(S.cfg.tf), left: "price", leftLen: 14, op: "cross",
      right: "value", value: +fmt(last), value2: +fmt(last), rightLen: 50, trigger: "once", expires: Math.floor(Date.now() / 1000) + 30 * 86400,
      message: "", email: false, ray: false }, extra || {});
  }
  function alertFromDrawing(d) {
    const p = d.pts.map((x) => x.p);
    if (d.type === "hline" || d.type === "hray") return newAlert({ right: "value", value: +fmt(p[0]), op: "cross", fromDrawing: "Đường ngang" });
    if (d.type === "rect") return newAlert({ right: "channel", value: +fmt(Math.min(p[0], p[1])), value2: +fmt(Math.max(p[0], p[1])), op: "enter", fromDrawing: "Hình chữ nhật" });
    return newAlert({ right: "line", t1: d.pts[0].t, p1: p[0], t2: d.pts[1].t, p2: p[1], ray: d.type !== "trend", op: "cross",
      fromDrawing: d.type === "trend" ? "Trend line" : d.type === "ray" ? "Ray" : "Extended line" });
  }

  function openAlertDialog(a) {
    if (!S.broker) return;
    a = Object.assign(newAlert(), a || {});
    const isEdit = !!a.id;
    const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
    const exp = new Date(a.expires * 1000), pad = (n) => String(n).padStart(2, "0");
    const expStr = `${exp.getFullYear()}-${pad(exp.getMonth() + 1)}-${pad(exp.getDate())}T${pad(exp.getHours())}:${pad(exp.getMinutes())}`;
    const rightOpts = [["value", "Giá trị"], ["sma", "SMA"], ["ema", "EMA"], ["channel", "Vùng giá (2 mức)"]].concat(a.right === "line" ? [["line", a.fromDrawing || "Đường xu hướng"]] : []);
    const body = `
      <div class="muted" style="margin-bottom:8px">${esc(a.symbol)} · ${esc(S.broker.name)}${a.fromDrawing ? " · theo " + esc(a.fromDrawing) : ""}</div>
      <div class="form-row"><label>Điều kiện</label>${sel("alL", LEFTS, a.left)}<input type="number" id="alLL" value="${a.leftLen}" min="1" max="500" style="width:70px" title="Chu kỳ"></div>
      <div class="form-row"><label></label>${sel("alOp", OPS, a.op)}</div>
      <div class="form-row"><label></label>${sel("alR", rightOpts, a.right)}<input type="number" id="alRL" value="${a.rightLen}" min="1" max="500" style="width:70px" title="Chu kỳ"></div>
      <div class="form-row" id="alValRow"><label>Mức giá</label><input type="number" id="alV" step="any" value="${a.value}"><input type="number" id="alV2" step="any" value="${a.value2}" title="Mức trên"></div>
      <div class="form-row" id="alTfRow"><label>Khung thời gian</label>${sel("alTf", TFS.map((t) => [t[0], t[1]]), a.tf)}</div>
      <div class="form-row"><label>Kích hoạt</label>${sel("alTr", TRIGGERS, a.trigger)}</div>
      <div class="form-row"><label>Hết hạn</label><input type="datetime-local" id="alExp" value="${expStr}"></div>
      <div class="form-row"><label>Tên / nội dung</label><input id="alMsg" value="${esc(a.message || "")}" placeholder="${esc(describeAlert(a))}" style="flex:2"></div>
      <div class="form-row"><label>Thông báo</label><div style="flex:2;line-height:1.9">
        <label style="display:block"><input type="checkbox" checked disabled> Popup + âm thanh trên web</label>
        <label style="display:block"><input type="checkbox" id="alPush" ${local.get("tvw:push", false) ? "checked" : ""}> Thông báo của trình duyệt</label>
        <label style="display:block"><input type="checkbox" id="alMail" ${a.email ? "checked" : ""}> Gửi email (cả khi đã tắt web)</label></div></div>
      <p class="err" id="alErr"></p>`;
    const dlg = dialog(isEdit ? "Sửa cảnh báo" : "Tạo cảnh báo", body, `<button class="btn" id="alOk">${isEdit ? "Lưu" : "Tạo"}</button>`);
    const q = (id) => dlg.el.querySelector("#" + id);
    const sync = () => {
      const L = q("alL").value, R = q("alR").value, op = q("alOp").value;
      q("alLL").style.display = L === "price" ? "none" : "";
      q("alRL").style.display = R === "sma" || R === "ema" ? "" : "none";
      q("alValRow").style.display = R === "value" || R === "channel" ? "" : "none";
      q("alV2").style.display = R === "channel" ? "" : "none";
      q("alTfRow").style.display = L !== "price" || R === "sma" || R === "ema" ? "" : "none";
      if ((op === "enter" || op === "exit") && R !== "channel") q("alR").value = "channel", sync();
    };
    ["alL", "alR", "alOp"].forEach((id) => q(id).addEventListener("change", sync));
    sync();
    q("alOk").onclick = async () => {
      const o = Object.assign({}, a, {
        left: q("alL").value, leftLen: +q("alLL").value || 14, op: q("alOp").value, right: q("alR").value, rightLen: +q("alRL").value || 50,
        value: +q("alV").value, value2: +q("alV2").value, tf: q("alTf").value, trigger: q("alTr").value,
        expires: Math.floor(new Date(q("alExp").value).getTime() / 1000) || 0, email: q("alMail").checked
      });
      o.title = describeAlert(o);
      o.message = q("alMsg").value.trim();
      delete o.fromDrawing;
      if (q("alPush").checked) askPush(); else local.set("tvw:push", false);
      try {
        const r = await fetch("/api/alerts/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(toSrv(o)) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { q("alErr").textContent = { "Toi da 50 canh bao": "Tối đa 50 cảnh báo" }[j.error] || j.error || "Không lưu được"; return; }
        dlg.close(); toast("⏰ " + (isEdit ? "Đã lưu: " : "Đã tạo: ") + o.title, "ok");
        loadAlerts();
      } catch (e) { q("alErr").textContent = "Không kết nối được server"; }
    };
  }

  function openAlertManager() {
    const list = S.alerts || [];
    const now = Date.now() / 1000;
    const status = (a) => a.active ? (a.expires && a.expires < now ? "Hết hạn" : "Đang chạy") : a.fired ? "Đã kích hoạt" : "Tạm dừng";
    const rows = list.length ? list.map((a) => `<div class="al-row"><div class="al-main"><b>${esc(a.message || a.title)}</b>
        <div class="muted">${esc(a.broker)} · ${status(a)} · đã báo ${a.fired || 0} lần${a.email ? " · email" : ""}</div></div>
        <button data-act="toggle" data-id="${a.id}">${a.active ? "Tạm dừng" : "Bật lại"}</button><button data-act="edit" data-id="${a.id}">Sửa</button>
        <button data-act="del" data-id="${a.id}" style="color:var(--down)">Xoá</button></div>`).join("") : '<p class="muted">Chưa có cảnh báo nào.</p>';
    const logs = (S.alertEvents || []).slice(0, 50).map((e) => `<div class="al-log"><span class="muted">${new Date(e.time).toLocaleString(BTF_LOC)}</span> ${esc(e.text)}</div>`).join("") || '<p class="muted">Chưa có lần kích hoạt nào.</p>';
    const dlg = dialog("Cảnh báo", `<div class="al-tabs"><button class="on" data-tab="a">Danh sách (${list.length})</button><button data-tab="l">Nhật ký</button></div>
      <div id="alTabA">${rows}</div><div id="alTabL" hidden>${logs}</div>`, `<button class="btn" id="alNew">＋ Tạo cảnh báo</button>`);
    dlg.el.querySelector(".al-tabs").onclick = (e) => {
      const b = e.target.closest("[data-tab]"); if (!b) return;
      dlg.el.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("on", x === b));
      dlg.el.querySelector("#alTabA").hidden = b.dataset.tab !== "a"; dlg.el.querySelector("#alTabL").hidden = b.dataset.tab !== "l";
    };
    dlg.el.querySelector("#alNew").onclick = () => { dlg.close(); openAlertDialog(); };
    dlg.el.querySelector("#alTabA").onclick = async (e) => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const a = list.find((x) => x.id === b.dataset.id); if (!a) return;
      if (b.dataset.act === "edit") { dlg.close(); openAlertDialog(a); return; }
      if (b.dataset.act === "del" && !confirm("Xoá cảnh báo này?")) return;
      await fetch("/api/alerts/" + (b.dataset.act === "del" ? "delete" : "toggle"), { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: a.id, active: !a.active }) });
      await loadAlerts(); dlg.close(); openAlertManager();
    };
  }

  // --- Bo hieu cau "Bao cho toi khi..." (theo mau, tieng Viet & tieng Anh)
  function parseAlertText(text) {
    const t = " " + text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/,/g, ".") + " ";
    const a = newAlert({ message: "" });
    const inds = [];
    t.replace(/\b(rsi|sma|ema|ma)(?![a-z])\s*\(?\s*(\d+)?/g, (m, k, n, pos) => { inds.push({ k: k === "ma" ? "sma" : k, n: n ? +n : null, pos }); return m; });
    const nums = [];
    t.replace(/(\d+(?:\.\d+)?)/g, (m, n, pos) => { if (!inds.some((x) => x.n != null && Math.abs(x.pos - pos) < 8 && String(x.n) === m)) nums.push(+n); return m; });
    let op = null;
    if (/(cat len|vuot len|vuot qua|vuot|pha len|crosses? (above|over|up)|breaks? (above|out)|len tren|tang qua)/.test(t)) op = "cross_up";
    else if (/(cat xuong|thung|pha xuong|rot xuong|crosses? (below|under|down)|breaks? (below|down)|xuong duoi|giam qua)/.test(t)) op = "cross_down";
    else if (/(cat|cham|crosses?|touch|cham toi|cham den|ve )/.test(t)) op = "cross";
    else if (/(lon hon|cao hon|tren|above|greater|>)/.test(t)) op = "gt";
    else if (/(nho hon|thap hon|duoi|below|less|<)/.test(t)) op = "lt";
    if (/(vao vung|enter)/.test(t)) op = "enter";
    if (/(ra khoi vung|exit)/.test(t)) op = "exit";
    if (!op) return null;
    a.op = op;
    if (inds.length && !/^\s*(gia|price)/.test(t) && (inds[0].pos < (t.search(/gia|price/) === -1 ? 1e9 : t.search(/gia|price/)))) {
      const L = inds.shift();
      a.left = L.k; a.leftLen = L.n || (L.k === "rsi" ? 14 : 20);
    }
    if (inds.length) { const R = inds.shift(); a.right = R.k === "rsi" ? "value" : R.k; a.rightLen = R.n || 50; }
    else if (nums.length) { a.right = op === "enter" || op === "exit" ? "channel" : "value"; a.value = nums[0]; a.value2 = nums[1] != null ? nums[1] : nums[0]; }
    else return null;
    if (a.right === "channel" && a.op !== "enter" && a.op !== "exit") a.op = "enter";
    if (/moi nen|every bar|once per bar/.test(t)) a.trigger = "bar";
    if (/email|mail/.test(t)) a.email = true;
    return a;
  }

  function openAlertMenu() {
    const r = $("alertBtn").getBoundingClientRect();
    closeMenu();
    menuEl = document.createElement("div");
    menuEl.className = "menu alert-pop";
    const sel = draw.selected();
    const last = S.bars.length ? S.bars[S.bars.length - 1].close : 0;
    const sugg = [];
    if (sel && ["hline", "hray", "trend", "ray", "extended", "rect"].includes(sel.type)) sugg.push([`Cảnh báo theo ${window.TVDraw.TOOLS[sel.type].name}`, () => openAlertDialog(alertFromDrawing(sel))]);
    sugg.push([`Giá cắt ${fmt(last)}`, () => openAlertDialog(newAlert({ value: +fmt(last) }))]);
    sugg.push(["RSI cắt 30", () => openAlertDialog(newAlert({ left: "rsi", leftLen: 14, value: 30 }))]);
    sugg.push(["RSI cắt 70", () => openAlertDialog(newAlert({ left: "rsi", leftLen: 14, value: 70 }))]);
    sugg.push(["Giá cắt SMA 50", () => openAlertDialog(newAlert({ right: "sma", rightLen: 50 }))]);
    sugg.push(["EMA 20 cắt EMA 50", () => openAlertDialog(newAlert({ left: "ema", leftLen: 20, right: "ema", rightLen: 50 }))]);
    const n = (S.alerts || []).length;
    menuEl.innerHTML = `<div class="ap-head"><b>Cảnh báo nhanh</b><button class="ap-link" data-manual>Tạo thủ công ›</button></div>` +
      sugg.map((s, i) => `<button class="item" data-s="${i}">✧&nbsp; ${esc(s[0])}</button>`).join("") +
      `<button class="item" data-manage>☰&nbsp; Quản lý cảnh báo${n ? ` (${n})` : ""}</button>` +
      `<form class="ap-ask"><input placeholder="Báo cho tôi khi… (vd: giá vượt 2700)" autocomplete="off"><button type="submit" title="Tạo">→</button></form><div class="ap-err err"></div>`;
    document.body.appendChild(menuEl);
    menuEl.style.left = Math.max(4, Math.min(r.left, innerWidth - menuEl.offsetWidth - 4)) + "px";
    menuEl.style.top = r.bottom + 4 + "px";
    menuEl.querySelector("input").focus();
    menuEl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.type === "submit") return;
      if (b.dataset.s != null) { closeMenu(); sugg[+b.dataset.s][1](); }
      if (b.dataset.manual != null) { closeMenu(); openAlertDialog(); }
      if (b.dataset.manage != null) { closeMenu(); openAlertManager(); }
    });
    menuEl.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = menuEl.querySelector("input").value.trim();
      if (!text) return;
      const a = parseAlertText(text);
      if (!a) { menuEl.querySelector(".ap-err").textContent = 'Chưa hiểu câu này. Thử: "giá vượt 2700", "RSI dưới 30", "giá cắt EMA 200".'; return; }
      a.message = "";
      closeMenu(); openAlertDialog(a);
    });
  }
  $("alertBtn").onclick = () => (menuEl && menuEl.classList.contains("alert-pop") ? closeMenu() : openAlertMenu());

  // --- Nhan thong bao: popup + am thanh + thong bao trinh duyet
  function toast(text, kind) {
    let box = $("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
    const t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.textContent = text;
    t.onclick = () => t.remove();
    box.appendChild(t);
    setTimeout(() => t.remove(), kind === "alert" ? 20000 : 5000);
  }
  function beep() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach((d) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.2, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d + 0.2); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.2); });
    } catch (e) {}
  }
  function askPush() {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") { local.set("tvw:push", true); return; }
    Notification.requestPermission().then((p) => local.set("tvw:push", p === "granted"));
  }
  let alertSince = local.get("tvw:alertSince", Date.now());
  async function pollAlerts() {
    try {
      const evs = await api("/api/alerts/events?since=" + alertSince);
      if (!evs.length) return;
      evs.map(fromSrv).forEach((e) => {
        alertSince = Math.max(alertSince, e.time);
        toast("⏰ " + e.text, "alert");
        if (local.get("tvw:push", false) && "Notification" in window && Notification.permission === "granted") {
          try { new Notification("Cảnh báo " + e.symbol + " – ForexHub", { body: e.text, tag: e.id }); } catch (x) {}
        }
      });
      beep();
      local.set("tvw:alertSince", alertSince);
      loadAlerts();
    } catch (e) {}
  }
  setInterval(pollAlerts, 5000);
  setTimeout(loadAlerts, 1500);

  // ---------------- Strategy Tester ----------------
  let testerUid = null, testerTab = "sum", testerT = 0;
  const strategies = () => live.filter((l) => l.def.strategy);
  const money = (v) => (v == null || !isFinite(v) ? "—" : (v >= 0 ? "" : "−") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 }));
  const tTime = (t) => { const d = new Date(t * 1000), p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear()).slice(2)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
  function openTester() {
    if (!strategies().length) { toast("Chưa có strategy nào trên chart. Thêm từ Pine Editor hoặc Chỉ báo → Script của tôi.", "ok"); return; }
    closePine();
    $("tester").hidden = false; el.wrap.classList.add("with-pine");
    renderTester();
  }
  function closeTester() { $("tester").hidden = true; if ($("pine").hidden) el.wrap.classList.remove("with-pine"); }
  function updateTester() {
    $("testerBtn").style.display = strategies().length ? "" : "none";
    if ($("tester").hidden) return;
    const now = Date.now();
    if (now - testerT < 1000) return; // cap nhat toi da 1 lan/giay khi gia chay
    testerT = now;
    renderTester();
  }
  function renderTester() {
    const list = strategies();
    if (!list.length) { closeTester(); return; }
    const l = list.find((x) => x.inst.uid === testerUid) || list[0];
    testerUid = l.inst.uid;
    $("testerSel").innerHTML = list.map((x) => `<option value="${x.inst.uid}"${x === l ? " selected" : ""}>${esc(instLabel(x.inst))}</option>`).join("");
    document.querySelectorAll("#tester [data-ttab]").forEach((b) => b.classList.toggle("on", b.dataset.ttab === testerTab));
    const r = l.data && l.data._strategy, box = $("testerBody");
    if (!r) { box.innerHTML = `<p class="err" style="padding:12px">${esc(l.err || "Strategy chưa chạy được")}</p>`; return; }
    const s = r.stats, cls = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
    if (testerTab === "sum") {
      const cell = (k, v, c, sub) => `<div class="ts-cell"><div class="muted">${k}</div><div class="ts-v ${c || ""}">${v}</div>${sub ? `<div class="muted ts-sub">${sub}</div>` : ""}</div>`;
      box.innerHTML = `<div class="ts-grid">` +
        cell("Lợi nhuận ròng", money(s.net), cls(s.net), (s.netPct >= 0 ? "+" : "") + s.netPct.toFixed(2) + "%") +
        cell("Tổng số lệnh", s.total, "", `${s.wins} thắng / ${s.losses} thua`) +
        cell("Tỷ lệ thắng", s.winRate.toFixed(1) + "%", s.winRate >= 50 ? "up" : "down") +
        cell("Profit factor", isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : "∞", s.profitFactor >= 1 ? "up" : "down") +
        cell("Sụt giảm tối đa", money(s.maxDD), "down", s.maxDDPct.toFixed(2) + "%") +
        cell("Lãi/lỗ TB mỗi lệnh", money(s.avg), cls(s.avg)) +
        cell("Lệnh lãi lớn nhất", money(s.maxWin), "up") +
        cell("Lệnh lỗ lớn nhất", money(s.maxLoss), "down") +
        cell("Lệnh đang mở", r.open.length ? `${r.open.length} (${money(s.openPL)})` : "0", cls(s.openPL)) +
        cell("Vốn ban đầu", money(s.capital)) +
        `</div><canvas id="eqCanvas"></canvas><div class="muted ts-note">Đường vốn theo từng nến (gồm cả lãi/lỗ của lệnh đang mở). Kết quả mô phỏng trên dữ liệu đang tải, không bao gồm trượt giá.</div>`;
      drawEquity(r.equity, s.capital);
    } else {
      const rows = r.trades.slice().reverse().map((t, k) => `<tr data-t1="${t.entryTime}" data-t2="${t.exitTime}">
        <td>${r.trades.length - k}</td><td class="${t.dir === "Long" ? "up" : "down"}">${t.dir}</td><td>${esc(t.id)}</td>
        <td>${tTime(t.entryTime)}<br><span class="muted">${fmt(t.entryPrice)}</span></td>
        <td>${tTime(t.exitTime)}<br><span class="muted">${fmt(t.exitPrice)} · ${esc(t.exit)}</span></td>
        <td>${+t.qty.toFixed(4)}</td><td class="${cls(t.pnl)}">${money(t.pnl)}<br><span class="muted">${t.pnlPct >= 0 ? "+" : ""}${t.pnlPct.toFixed(2)}%</span></td></tr>`).join("");
      const opens = r.open.map((t) => `<tr class="ts-open" data-t1="${t.entryTime}" data-t2="${t.entryTime}"><td>•</td><td class="${t.dir === "Long" ? "up" : "down"}">${t.dir}</td><td>${esc(t.id)}</td>
        <td>${tTime(t.entryTime)}<br><span class="muted">${fmt(t.entryPrice)}</span></td><td class="muted">đang mở</td><td>${+t.qty.toFixed(4)}</td><td>—</td></tr>`).join("");
      box.innerHTML = r.trades.length || r.open.length ? `<table class="ts-table"><thead><tr><th>#</th><th>Loại</th><th>Lệnh</th><th>Vào</th><th>Ra</th><th>KL</th><th>Lãi/Lỗ</th></tr></thead><tbody>${opens}${rows}</tbody></table>`
        : '<p class="muted" style="padding:12px">Chưa có lệnh nào trong dữ liệu đang tải.</p>';
    }
  }
  function drawEquity(eq, cap) {
    const cv = $("eqCanvas");
    if (!cv || !eq.length) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const x = cv.getContext("2d"); x.scale(dpr, dpr);
    const mn = Math.min(cap, ...eq), mx = Math.max(cap, ...eq), pad = (mx - mn) * 0.1 || 1;
    const X = (i) => (i / Math.max(1, eq.length - 1)) * (W - 8) + 4, Y = (v) => H - 4 - ((v - mn + pad) / (mx - mn + 2 * pad)) * (H - 8);
    x.strokeStyle = "#787b86"; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(0, Y(cap)); x.lineTo(W, Y(cap)); x.stroke(); x.setLineDash([]);
    const up = eq[eq.length - 1] >= cap, col = up ? "#089981" : "#f23645";
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col + "55"); g.addColorStop(1, col + "05");
    x.beginPath(); eq.forEach((v, i) => (i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)))); x.lineTo(X(eq.length - 1), H); x.lineTo(X(0), H); x.closePath(); x.fillStyle = g; x.fill();
    x.beginPath(); eq.forEach((v, i) => (i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)))); x.strokeStyle = col; x.lineWidth = 1.5; x.stroke();
  }
  $("testerBtn").onclick = () => ($("tester").hidden ? openTester() : closeTester());
  $("testerClose").onclick = closeTester;
  $("testerSel").onchange = () => { testerUid = $("testerSel").value; renderTester(); };
  document.querySelectorAll("#tester [data-ttab]").forEach((b) => (b.onclick = () => { testerTab = b.dataset.ttab; renderTester(); }));
  $("testerBody").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-t1]");
    if (!tr) return;
    const t1 = +tr.dataset.t1, t2 = +tr.dataset.t2, pad = Math.max(t2 - t1, tfInfo()[2] * 20);
    try { chart.timeScale().setVisibleRange({ from: t1 - pad, to: t2 + pad }); } catch (x) {}
  });

  // ---------------- Replay (giong Bar Replay cua TradingView) ----------------
  // r.cursor = moc thoi gian dang phat toi: hien cac nen da dong truoc moc + nen dang hinh thanh (tu khung cap nhat nho hon)
  S.replay = null;
  const RP_SPEEDS = [10, 7, 5, 3, 1, 0.5, 0.3, 0.1]; // so buoc moi giay
  const RPI = {
    sel: '<svg viewBox="0 0 20 20"><path d="M4 3v14M8 10h9M11 7l-3 3 3 3"/></svg>',
    play: '<svg viewBox="0 0 20 20" class="fill"><path d="M6 4.5v11l9-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 20 20" class="fill"><path d="M5.5 4.5h3v11h-3zM11.5 4.5h3v11h-3z"/></svg>',
    fwd: '<svg viewBox="0 0 20 20" class="fill"><path d="M4.5 4.5v11l8-5.5zM13.5 4.5h2v11h-2z"/></svg>',
    live: '<svg viewBox="0 0 20 20" class="fill"><path d="M2.5 4.5v11l7-5.5zM9.5 4.5v11l7-5.5zM16 4.5h2v11h-2z"/></svg>',
    cut: '<svg viewBox="0 0 20 20"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="14" r="2.5"/><path d="M8 7.5 17 15M8 12.5 17 5"/></svg>'
  };
  const rpTime = (t) => { const d = new Date(t * 1000), p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
  // vi tri dau tien co time >= t (mang da sap xep theo thoi gian)
  const lowerBound = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].time < t) lo = m + 1; else hi = m; } return lo; };
  function showReplayBar() {
    const r = S.replay, b = $("replayBar");
    b.hidden = !r;
    el.wrap.classList.toggle("with-replay", !!r);
    el.wrap.classList.toggle("rp-selecting", !!(r && r.selecting));
    $("replayBtn").classList.toggle("on", !!r);
    if (!r) { $("rpShade").hidden = true; return; }
    const ready = r.cursor != null && !r.selecting;
    const stepName = (TFS.find((t) => t[0] === r.stepTf) || tfInfo())[1];
    b.innerHTML = `<span class="rp-grip" title="Kéo để di chuyển"></span>` +
      `<button class="rp-sel${r.selecting ? " on" : ""}" data-rp="select" title="Chọn nến bắt đầu">${RPI.sel}<span class="hide-sm">Select bar</span></button>` +
      `<button class="rp-dd" data-rp="selmenu" title="Cách chọn điểm bắt đầu">▾</button><span class="rp-sep"></span>` +
      `<button data-rp="play" ${ready ? "" : "disabled"} title="Phát / tạm dừng (Shift+↓)">${r.playing ? RPI.pause : RPI.play}</button>` +
      `<button data-rp="step" ${ready ? "" : "disabled"} title="Tới 1 bước (Shift+→)">${RPI.fwd}</button>` +
      `<button class="rp-txt" data-rp="speed" title="Tốc độ phát (số bước mỗi giây)">${r.speed}x</button>` +
      `<button class="rp-txt" data-rp="steptf" title="Khung cập nhật (mỗi bước tiến bao lâu)">${stepName}</button><span class="rp-sep"></span>` +
      `<button data-rp="live" ${r.cursor != null ? "" : "disabled"} title="Nhảy về thời gian thực">${RPI.live}</button>` +
      (ready ? `<span class="rp-info muted">${rpTime(r.cursor)}</span>` : "") +
      `<span class="rp-sep"></span><button data-rp="close" title="Thoát replay (Esc)">✕</button>`;
  }
  function startReplay() {
    if (S.replay) { stopReplay(); return; }
    if (!S.bars.length) return;
    S.replay = { full: S.bars.slice(), selecting: true, cursor: null, stepTf: S.cfg.tf, lower: null, speed: 1, playing: false };
    showReplayBar();
    toast("Di chuột và click lên chart để chọn nến bắt đầu replay", "ok");
  }
  // Ghep du lieu den moc cursor (tim nhi phan, khong quet lai ca mang moi buoc)
  function rpBuild() {
    const r = S.replay, tf = tfInfo()[2], cur = r.cursor;
    const k = lowerBound(r.full, cur - tf + 1); // cac nen [0,k) da dong truoc cursor
    const out = r.full.slice(0, k), b = r.full[k];
    if (b && b.time < cur && r.lower) { // nen dang hinh thanh: ghep tu cac nen nho hon
      const i0 = lowerBound(r.lower, b.time), i1 = lowerBound(r.lower, cur);
      if (i1 > i0) {
        let h = -Infinity, l = Infinity, v = 0;
        for (let i = i0; i < i1; i++) { const x = r.lower[i]; if (x.high > h) h = x.high; if (x.low < l) l = x.low; v += x.volume; }
        out.push({ time: b.time, open: r.lower[i0].open, high: h, low: l, close: r.lower[i1 - 1].close, volume: v });
      }
    }
    return out;
  }
  // Script Pine chay lai ca chuoi nen nen tach rieng, khong de nen bi khung lai khi dang phat
  let rpCustomTimer = null, rpCustomMs = 0;
  function rpScheduleCustom(now) {
    if (!live.some((l) => l.def.custom)) { applyScriptDrawings(); return; }
    if (rpCustomTimer) return;
    const wait = now ? 0 : Math.max(150, rpCustomMs * 2);
    rpCustomTimer = setTimeout(() => {
      rpCustomTimer = null;
      if (!S.replay) return;
      const t0 = performance.now();
      calcIndicators(true, "custom");
      rpCustomMs = performance.now() - t0;
    }, wait);
  }
  function rpRender(full) {
    const prevLen = S.bars.length;
    S.bars = rpBuild();
    if (!S.bars.length) return;
    if (full || S.bars.length < prevLen || S.bars.length > prevLen + 1) {
      const vr = chart.timeScale().getVisibleLogicalRange();
      main.setData(mainData()); setVolume();
      calcIndicators(true, "builtin");
      if (vr) chart.timeScale().setVisibleLogicalRange(vr); // giu nguyen khung nhin
    } else {
      try { main.update(lastMainPoint()); } catch (e) { main.setData(mainData()); }
      updateVolumeLast();
      calcIndicators(false, "builtin");
    }
    rpScheduleCustom(full);
    if (S.hover == null || S.hover >= S.bars.length - 2) renderLegend();
    draw.redraw();
    const info = $("replayBar").querySelector(".rp-info"); if (info) info.textContent = rpTime(S.replay.cursor);
  }
  function setReplayIndex(idx, keepView) {
    const r = S.replay;
    idx = Math.max(1, Math.min(r.full.length - 1, idx));
    r.selecting = false;
    $("rpShade").hidden = true;
    r.cursor = r.full[idx].time + tfInfo()[2]; // hien den het nen da chon
    rpRender(true);
    const ts = chart.timeScale(), vr = ts.getVisibleLogicalRange();
    // chon bang click: giu nguyen vi tri nhu TradingView; chon theo ngay/ngau nhien: dua nen da chon ve ~70% chieu rong
    if (!keepView || !vr || idx < vr.from || idx > vr.to) {
      const w = vr ? vr.to - vr.from : 120;
      ts.setVisibleLogicalRange({ from: idx - w * 0.7, to: idx + w * 0.3 });
    }
    showReplayBar();
  }
  function stepReplay() {
    const r = S.replay;
    if (!r || r.cursor == null || r.selecting) return false;
    const tf = tfInfo()[2], last = r.full[r.full.length - 1];
    if (r.cursor >= last.time + tf) { pauseReplay(); toast("Replay đã tới thời gian thực", "ok"); return false; }
    const step = TF_SEC_OF(r.stepTf);
    r.cursor += step;
    // bo qua khoang trong (cuoi tuan / nghi le): nhay toi nen ke tiep
    const next = r.full[lowerBound(r.full, r.cursor - step - tf + 1)];
    if (next && next.time >= r.cursor) r.cursor = next.time + step;
    rpRender(false);
    return true;
  }
  const TF_SEC_OF = (k) => (TFS.find((t) => t[0] === k) || tfInfo())[2];
  // Vong phat: hen gio theo moc thoi gian dich (bu tre) de toc do dung 1x = 1 buoc/giay, khong troi nhip nhu setInterval
  function rpLoop() {
    const r = S.replay;
    if (!r || !r.playing) return;
    if (!stepReplay()) return;
    const every = 1000 / r.speed, now = performance.now();
    r.due = Math.max(now, r.due + every); // tre qua thi bo qua, khong don nhieu buoc 1 luc
    r.tm = setTimeout(rpLoop, r.due - now);
  }
  function pauseReplay() {
    const r = S.replay;
    if (r && r.playing) { r.playing = false; clearTimeout(r.tm); rpScheduleCustom(true); showReplayBar(); }
  }
  function playReplay() {
    const r = S.replay;
    if (!r || r.cursor == null || r.selecting) return;
    if (r.playing) { pauseReplay(); return; }
    r.playing = true;
    r.due = performance.now();
    showReplayBar();
    rpLoop();
  }
  function stopReplay(silent) {
    const r = S.replay;
    if (!r) return;
    clearTimeout(r.tm);
    clearTimeout(rpCustomTimer); rpCustomTimer = null;
    S.replay = null;
    showReplayBar();
    if (!silent) loadBars(false); // ve lai du lieu thoi gian thuc
  }
  function rpSelectMode() {
    const r = S.replay;
    pauseReplay();
    r.selecting = true;
    const vr = chart.timeScale().getVisibleLogicalRange();
    S.bars = r.full.slice(); main.setData(mainData()); setVolume(); calcIndicators(true);
    if (vr) chart.timeScale().setVisibleLogicalRange(vr);
    renderLegend(); draw.redraw();
    showReplayBar();
  }
  async function setStepTf(k) {
    const r = S.replay;
    pauseReplay();
    r.stepTf = k;
    r.lower = null;
    if (k !== S.cfg.tf) {
      try { const d = await api(`/api/bars?broker=${encodeURIComponent(S.broker.key)}&symbol=${encodeURIComponent(S.symbol)}&tf=${k}`); r.lower = d.bars.map(toBar); }
      catch (e) { toast("Chưa có dữ liệu khung " + k + " để phát từng phần nến", "ok"); r.stepTf = S.cfg.tf; }
      if (r.lower && r.cursor != null && r.lower.length && r.lower[0].time > r.cursor)
        toast("Dữ liệu khung " + k + " chỉ có từ " + rpTime(r.lower[0].time) + " – trước mốc đó nến sẽ hiện nguyên cây", "ok");
    }
    if (r.cursor != null) { // can moc theo khung moi
      const st = TF_SEC_OF(r.stepTf);
      r.cursor = Math.ceil(r.cursor / st) * st;
      rpRender(true);
    }
    showReplayBar();
  }
  function pickByDate() {
    const r = S.replay, first = r.full[0].time, last = r.full[r.full.length - 1].time;
    const iso = (t) => new Date(t * 1000).toISOString().slice(0, 16);
    const dlg = dialog("Chọn ngày bắt đầu replay", `<div class="form-row"><label>Thời điểm</label><input type="datetime-local" id="rpDate" min="${iso(first)}" max="${iso(last)}" value="${iso(Math.round((first + last) / 2))}"></div>
      <p class="muted">Dữ liệu đang tải: ${rpTime(first)} → ${rpTime(last)}</p>`, `<button class="btn" id="rpGo">Bắt đầu</button>`);
    dlg.el.querySelector("#rpGo").onclick = () => {
      const t = Date.parse(dlg.el.querySelector("#rpDate").value + ":00Z") / 1000;
      dlg.close(); setReplayIndex(Math.max(0, lowerBound(r.full, t + 1) - 1));
    };
  }
  const menuAbove = (rect, items) => { openMenu(rect.left, rect.top, items); menuEl.style.top = Math.max(4, rect.top - menuEl.offsetHeight - 6) + "px"; };
  $("replayBtn").onclick = startReplay;
  $("replayBar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rp]");
    if (!b || b.disabled || !S.replay) return;
    const a = b.dataset.rp, r = S.replay, rect = b.getBoundingClientRect();
    if (a === "close" || a === "live") stopReplay();
    if (a === "play") playReplay();
    if (a === "step") { pauseReplay(); stepReplay(); }
    if (a === "select") rpSelectMode();
    if (a === "selmenu") menuAbove(rect, [
      { html: `${RPI.sel}<span>Chọn nến (click lên chart)</span>`, run: rpSelectMode },
      { html: "📅&nbsp; <span>Chọn ngày…</span>", run: pickByDate },
      { html: "⏮&nbsp; <span>Ngày sớm nhất có dữ liệu</span>", run: () => setReplayIndex(Math.min(r.full.length - 1, 50)) },
      { html: "🎲&nbsp; <span>Nến ngẫu nhiên</span>", run: () => setReplayIndex(Math.floor(r.full.length * (0.1 + Math.random() * 0.8))) }]);
    if (a === "speed") menuAbove(rect, [{ title: "Tốc độ phát" }].concat(RP_SPEEDS.map((v) => ({ html: v + "x", on: r.speed === v, run: () => { r.speed = v; showReplayBar(); } }))));
    if (a === "steptf") {
      const chartSec = tfInfo()[2];
      menuAbove(rect, [{ title: "Khung cập nhật" }].concat(TFS.filter((t) => t[2] <= chartSec).map((t) => ({ html: t[1], on: r.stepTf === t[0], run: () => setStepTf(t[0]) }))));
    }
  });
  // Keo bang dieu khien replay di cho khac (nhu TradingView)
  $("replayBar").addEventListener("pointerdown", (e) => {
    if (!e.target.classList.contains("rp-grip")) return;
    const bar = $("replayBar"), wr = el.wrap.getBoundingClientRect(), br = bar.getBoundingClientRect();
    const dx = e.clientX - br.left, dy = e.clientY - br.top;
    e.preventDefault();
    const mv = (ev) => {
      const x = Math.max(0, Math.min(wr.width - br.width, ev.clientX - wr.left - dx));
      const y = Math.max(0, Math.min(wr.height - br.height, ev.clientY - wr.top - dy));
      bar.style.left = x + "px"; bar.style.top = y + "px"; bar.style.bottom = "auto"; bar.style.transform = "none";
    };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });
  // Che do chon nen: vach xanh co hinh keo theo chuot, phan tuong lai bi lam mo (giong TradingView)
  $("rpShade").innerHTML = `<span class="rp-cut">${RPI.cut}</span>`;
  el.wrap.addEventListener("pointermove", (e) => {
    const r = S.replay, sh = $("rpShade");
    if (!r || !r.selecting) { if (!sh.hidden) sh.hidden = true; return; }
    if (e.target.closest && e.target.closest("#replayBar, #pine, #tester, #drawbar")) return;
    const rect = el.wrap.getBoundingClientRect(), x = e.clientX - rect.left;
    const lg = chart.timeScale().coordinateToLogical(x);
    if (lg == null) return;
    // vach dat ngay sau nen dang tro (logicalToCoordinate chi nhan so nguyen)
    const cx = chart.timeScale().logicalToCoordinate(Math.round(lg));
    if (cx == null) return;
    const sx = cx + chart.timeScale().options().barSpacing / 2;
    sh.hidden = false; sh.style.left = Math.round(sx) + "px"; sh.style.right = chart.priceScale("right").width() + "px";
    sh.style.bottom = chart.timeScale().height() + "px";
  });
  el.wrap.addEventListener("pointerleave", () => { $("rpShade").hidden = true; });
  chart.subscribeClick((p) => {
    if (!S.replay || !S.replay.selecting || p.logical == null) return;
    setReplayIndex(Math.round(p.logical), true);
  });
  window.addEventListener("keydown", (e) => {
    if (!S.replay || (e.target.closest && e.target.closest("input, textarea, select")) || document.querySelector(".overlay")) return;
    if (e.shiftKey && e.key === "ArrowRight") { e.preventDefault(); pauseReplay(); stepReplay(); }
    if (e.shiftKey && e.key === "ArrowDown") { e.preventDefault(); playReplay(); }
    // Esc khi dang chon nen: quay lai diem dang replay (hoac thoat neu chua chon)
    if (e.key === "Escape" && S.replay.selecting) { if (S.replay.cursor != null) setReplayIndex(lowerBound(S.replay.full, S.replay.cursor) - 1, true); else stopReplay(); }
  });

  // ---------------- Thanh ben phai (giong TradingView) ----------------
  // Watchlist + chi tiet, Canh bao, Cay doi tuong & cua so du lieu, Hotlists, Phien giao dich, Y tuong, Chat, Thong bao, San pham, Tro giup
  const SIDE_ICONS = {
    watch: '<svg viewBox="0 0 28 28"><rect x="5" y="4" width="18" height="20" rx="2"/><path d="M9 10h10M9 14h10M9 18h6"/></svg>',
    alerts: '<svg viewBox="0 0 28 28"><circle cx="14" cy="15" r="8"/><path d="M14 11v4.5l3 2M5 7l3-3M23 7l-3-3"/></svg>',
    objects: '<svg viewBox="0 0 28 28"><path d="M14 4 3 10l11 6 11-6z"/><path d="m3 14.5 11 6 11-6M3 19l11 6 11-6"/></svg>',
    news: '<svg viewBox="0 0 28 28"><path d="M5 6h15v16H7a2 2 0 0 1-2-2z"/><path d="M20 10h3v10a2 2 0 0 1-2 2"/><path d="M8 10h9M8 14h9M8 18h5"/></svg>',
    hot: '<svg viewBox="0 0 28 28"><path d="M14 3c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-5 2-5s0 3 2.5 3.5C12 11 13 7 14 3z"/></svg>',
    calendar: '<svg viewBox="0 0 28 28"><rect x="4" y="6" width="20" height="18" rx="2"/><path d="M4 11h20M9 3v5M19 3v5M8 15h3M13 15h3M18 15h2M8 19h3M13 19h3"/></svg>',
    ideas: '<svg viewBox="0 0 28 28"><path d="M10 20h8M11 24h6M14 3a7 7 0 0 0-4 12.7V18h8v-2.3A7 7 0 0 0 14 3z"/></svg>',
    chat: '<svg viewBox="0 0 28 28"><path d="M5 6h18v12H12l-5 4v-4H5z"/><path d="M9 11h10M9 14h6"/></svg>',
    notif: '<svg viewBox="0 0 28 28"><path d="M7 19V13a7 7 0 0 1 14 0v6l2 2H5zM11.5 23a2.5 2.5 0 0 0 5 0"/></svg>',
    apps: '<svg viewBox="0 0 28 28" class="fill"><circle cx="8" cy="8" r="2.2"/><circle cx="14" cy="8" r="2.2"/><circle cx="20" cy="8" r="2.2"/><circle cx="8" cy="14" r="2.2"/><circle cx="14" cy="14" r="2.2"/><circle cx="20" cy="14" r="2.2"/><circle cx="8" cy="20" r="2.2"/><circle cx="14" cy="20" r="2.2"/><circle cx="20" cy="20" r="2.2"/></svg>',
    help: '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="10"/><path d="M11 11a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.9V16M14 19.5v.5"/></svg>'
  };
  const SIDE_TABS = [["watch", "Watchlist, chi tiết mã"], ["alerts", "Cảnh báo"], ["objects", "Cây đối tượng & cửa sổ dữ liệu"], ["news", "Tin tức – Lịch kinh tế"], null,
    ["hot", "Hotlists – mã tăng/giảm mạnh"], ["calendar", "Phiên giao dịch"], ["ideas", "Ý tưởng giao dịch"], ["chat", "Chat"], ["notif", "Thông báo"]];
  const SB = { tab: local.get("tvw:side", null), wl: null, q: {}, prev: {}, flash: {}, objTab: "tree", hotTab: "up", alTab: "list",
    chat: [], chatSince: 0, chatSeen: local.get("tvw:chatSeen", 0), notifSeen: local.get("tvw:notifSeen", 0), ideas: null, html: {} };

  $("rbar").innerHTML = SIDE_TABS.map((t) => t ? `<button data-side="${t[0]}" title="${esc(t[1])}">${SIDE_ICONS[t[0]]}<i class="badge"></i></button>` : '<span class="rb-gap"></span>').join("") +
    `<span class="spacer"></span><button data-side-act="apps" title="Sản phẩm">${SIDE_ICONS.apps}</button><button data-side-act="help" title="Trợ giúp">${SIDE_ICONS.help}</button>`;
  try { const w = local.get("tvw:sideW", 0); if (w) $("side").style.width = w + "px"; } catch (e) {}

  function openSide(tab) {
    SB.tab = SB.tab === tab ? null : tab;
    local.set("tvw:side", SB.tab);
    $("side").hidden = !SB.tab;
    document.querySelectorAll("#rbar [data-side]").forEach((b) => b.classList.toggle("on", b.dataset.side === SB.tab));
    SB.html = {};
    if (SB.tab === "chat") { SB.chatSeen = Date.now(); local.set("tvw:chatSeen", SB.chatSeen); pollChat(); }
    if (SB.tab === "notif") { SB.notifSeen = Date.now(); local.set("tvw:notifSeen", SB.notifSeen); }
    if (SB.tab === "ideas") loadIdeas();
    if (SB.tab === "watch" || SB.tab === "hot") pollQuotes();
    renderSide(true);
    syncBadges();
  }
  $("rbar").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.side) openSide(b.dataset.side);
    const r = b.getBoundingClientRect();
    if (b.dataset.sideAct === "apps") openMenu(r.left - 250, r.top - 200, [{ title: "Sản phẩm" },
      { html: "ƒx&nbsp; Chỉ báo", run: openIndicators }, { html: "{ }&nbsp; Pine Editor", run: () => openPine() },
      { html: "📈&nbsp; Strategy Tester", run: openTester }, { html: "⏪&nbsp; Bar Replay", run: startReplay },
      { html: "⏰&nbsp; Tạo cảnh báo", run: () => openAlertDialog() }, { html: "📷&nbsp; Chụp ảnh chart", run: () => $("shotBtn").click() },
      { html: "💡&nbsp; Đăng ý tưởng", run: () => newIdea() }]
      .concat(S.me && S.me.role === "admin" ? [{ sep: true }, { html: "👤&nbsp; Quản trị tài khoản", run: () => (location.href = "/admin.html") }] : []));
    if (b.dataset.sideAct === "help") openHelp();
  });
  // Keo mep trai de doi rong khung
  $("sideGrip").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const x0 = e.clientX, w0 = $("side").offsetWidth;
    const mv = (ev) => { const w = Math.max(240, Math.min(innerWidth * 0.6, w0 - (ev.clientX - x0))); $("side").style.width = w + "px"; local.set("tvw:sideW", w); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });

  // Chi gan lai HTML khi noi dung thay doi (giu trang thai re chuot / cuon)
  function setHtml(id, html) {
    const box = $(id);
    if (!box || SB.html[id] === html) return;
    SB.html[id] = html;
    const st = box.scrollTop;
    box.innerHTML = html;
    box.scrollTop = st;
  }
  function renderSide(force) {
    if (!SB.tab) return;
    if (force) $("sideIn").innerHTML = "";
    const fn = { watch: renderWatch, alerts: renderAlertsPanel, objects: renderObjects, hot: renderHot, calendar: renderSessions, news: renderNews,
      ideas: renderIdeas, chat: renderChat, notif: renderNotif }[SB.tab];
    if (fn) fn(force);
  }
  setInterval(() => { if (SB.tab && SB.tab !== "chat" && SB.tab !== "ideas") renderSide(); }, 1000);
  // khung cua so du lieu chay theo chuot
  chart.subscribeCrosshairMove(() => { if (SB.tab === "objects" && SB.objTab === "data") renderObjects(); });

  // Khung chung: tieu de + nut + than
  function sideFrame(title, actions, bodyId, extra) {
    if ($(bodyId)) return;
    $("sideIn").innerHTML = `<div class="sd-head"><b>${title}</b><span class="spacer"></span>${actions || ""}</div>${extra || ""}<div class="sd-body" id="${bodyId}"></div>`;
    SB.html = {};
  }
  const timeAgo = (ms) => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    return s < 60 ? "vừa xong" : s < 3600 ? Math.floor(s / 60) + " phút trước" : s < 86400 ? Math.floor(s / 3600) + " giờ trước" : Math.floor(s / 86400) + " ngày trước";
  };

  // ---- Bao gia cho Watchlist / Hotlists
  const brokerOf = (k) => S.brokers.find((b) => b.key === k);
  const symInfo = (bk, n) => { const b = brokerOf(bk); return b && (b.symbols || []).find((s) => s.name === n); };
  const digitsOf = (bk, n) => { const s = symInfo(bk, n); return s ? s.digits : 2; };
  let quoteBusy = false, quoteN = 0;
  async function pollQuotes() {
    if (quoteBusy) return;
    quoteBusy = true;
    try {
      // Chi xin gia cac ma can hien (Watchlist + ma dang xem), hoac top 50 Hotlists tinh san tren server
      let arr;
      if (SB.tab === "hot") {
        arr = await api("/api/hot?t=" + SB.hotTab);
        SB.hotKeys = arr.map((x) => x.broker + "|" + x.symbol);
      } else {
        const keys = new Set((SB.wl || []).filter((x) => x.n).map((x) => x.b + "|" + x.n));
        if (S.broker) keys.add(S.broker.key + "|" + S.symbol);
        if (!keys.size) { quoteBusy = false; return; }
        arr = await api("/api/quotes?s=" + encodeURIComponent([...keys].join(",")));
      }
      arr.forEach((x) => {
        const k = x.broker + "|" + x.symbol, q = x.q;
        SB.q[k] = q;
        const d1 = q.bars && q.bars.D1;
        if (q.prev != null && d1) { SB.prev[k] = { day: d1[0], prev: q.prev }; return; } // service moi gui san gia dong cua hom truoc
        if (d1 && (!SB.prev[k] || SB.prev[k].day !== d1[0]) && !(SB.prev[k] && SB.prev[k].loading)) loadPrev(x.broker, x.symbol, d1[0]);
      });
    } catch (e) {}
    quoteBusy = false;
  }
  // chi lay gia khi dang mo Watchlist / Hotlists (an tab trinh duyet thi dung han)
  setInterval(() => { quoteN++; if ((SB.tab === "watch" || SB.tab === "hot") && !document.hidden) pollQuotes(); }, 1000);
  async function loadPrev(bk, n, day) {
    const k = bk + "|" + n;
    SB.prev[k] = Object.assign(SB.prev[k] || {}, { loading: true });
    try {
      const d = await api(`/api/bars?broker=${encodeURIComponent(bk)}&symbol=${encodeURIComponent(n)}&tf=D1`);
      const bars = d.bars || [];
      let i = bars.findIndex((b) => b[0] === day);
      if (i < 0) i = bars.length;
      SB.prev[k] = { day, prev: i > 0 ? bars[i - 1][4] : null };
    } catch (e) { SB.prev[k] = { day, prev: null }; }
  }
  // Gia hien tai + thay doi so voi gia dong cua hom truoc
  function quoteOf(k) {
    const q = SB.q[k];
    if (!q) return null;
    const p = SB.prev[k] && SB.prev[k].prev, last = q.bid;
    const chg = p != null ? last - p : null;
    return { q, last, chg, pct: chg != null && p ? chg / p * 100 : null, open: Date.now() / 1000 - q.time < 180 };
  }
  // To mau phan chu so vua doi (giong TradingView)
  function flashNum(k, str) {
    const f = SB.flash[k];
    if (!f || f.str !== str) {
      let i = 0;
      if (f) { while (i < str.length && str[i] === f.str[i]) i++; }
      const dir = f ? (parseFloat(str) >= parseFloat(f.str) ? "up" : "down") : "";
      SB.flash[k] = { str, i: f ? i : str.length, dir };
    }
    const g = SB.flash[k];
    return esc(str.slice(0, g.i)) + (g.i < str.length ? `<span class="${g.dir}">${esc(str.slice(g.i))}</span>` : "");
  }
  const signed = (v, d) => v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const cls = (v) => v == null || v === 0 ? "" : v > 0 ? "up" : "down";
  // Bieu tuong tron cho ma (thay logo)
  function symIcon(n) {
    const s = n.toUpperCase();
    const c = s.startsWith("XAU") ? "#f7a600" : s.startsWith("XAG") ? "#9aa0a6" : s.startsWith("BTC") ? "#f7931a" : s.startsWith("ETH") ? "#627eea" :
      s.startsWith("EUR") ? "#2962ff" : s.startsWith("GBP") ? "#7e57c2" : s.startsWith("USD") ? "#26a69a" : s.startsWith("JPY") ? "#ef5350" :
      "hsl(" + ([...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 47 % 360) + ",55%,48%)";
    return `<i class="sym-ic" style="background:${c}">${esc(s.slice(0, s.startsWith("XAU") || s.startsWith("XAG") ? 2 : 1))}</i>`;
  }

  // ---- Watchlist
  async function loadWatchlist() {
    if (SB.wlLoading) return;
    SB.wlLoading = true;
    try { const v = await api("/api/store/watchlist"); if (Array.isArray(v)) SB.wl = v; } catch (e) {}
    if (!SB.wl && S.brokers.length) SB.wl = defaultWatchlist(); // chua luu lan nao: lay tat ca ma cua cac san
    SB.wlLoading = false;
  }
  function defaultWatchlist() {
    const out = [];
    // mac dinh: cac ma chinh cua top 5 san pho bien (them bat ky san/ma nao bang nut ＋)
    S.brokers.slice(0, 5).forEach((b) => {
      const syms = b.symbols || [], core = syms.filter((s) => s.core);
      out.push({ sec: b.name.toUpperCase() });
      (core.length ? core : syms.slice(0, 10)).forEach((s) => out.push({ b: b.key, n: s.name }));
    });
    return out;
  }
  const saveWatch = () => putStore("watchlist", SB.wl);

  // ---- Yeu thich: nhom "★ YEU THICH" luon nam tren cung Watchlist
  const FAV_SEC = "★ YÊU THÍCH";
  function favRange() { // [vi tri tieu de nhom, vi tri het nhom)
    const wl = SB.wl || [], i = wl.findIndex((x) => x.fav);
    if (i < 0) return null;
    let j = i + 1;
    while (j < wl.length && wl[j].sec == null) j++;
    return [i, j];
  }
  function isFav(b, n) {
    const r = favRange();
    if (!r) return false;
    for (let k = r[0] + 1; k < r[1]; k++) if (SB.wl[k].b === b && SB.wl[k].n === n) return true;
    return false;
  }
  async function toggleFav(b, n) {
    if (!SB.wl) await loadWatchlist();
    if (!SB.wl) SB.wl = [];
    if (isFav(b, n)) {
      const r = favRange();
      SB.wl = SB.wl.filter((x, k) => !(k > r[0] && k < r[1] && x.b === b && x.n === n));
      toast("Đã bỏ " + n + " khỏi Yêu thích", "ok");
    } else {
      SB.wl = SB.wl.filter((x) => !(x.b === b && x.n === n)); // dua len dau, khong de trung
      let r = favRange();
      if (!r) { SB.wl.unshift({ sec: FAV_SEC, fav: true }); r = [0, 1]; }
      else if (r[0] !== 0) { const blk = SB.wl.splice(r[0], r[1] - r[0]); SB.wl.unshift(...blk); r = [0, blk.length]; }
      SB.wl.splice(1, 0, { b, n });
      wlCollapsed.delete(FAV_SEC);
      toast("★ Đã thêm " + n + " lên đầu Watchlist", "ok");
    }
    saveWatch(); syncFav(); SB.html = {};
    if (SB.tab === "watch" || SB.tab === "hot") renderSide();
  }
  // Ngoi sao canh ten ma tren thanh tren
  function syncFav() {
    const btn = $("favBtn");
    if (!btn || !S.broker) return;
    const on = isFav(S.broker.key, S.symbol);
    btn.classList.toggle("fav-on", on);
    btn.textContent = on ? "★" : "☆";
    btn.title = on ? "Bỏ khỏi Yêu thích" : "Thêm vào Yêu thích (lên đầu Watchlist)";
  }
  $("favBtn").onclick = () => { if (S.broker) toggleFav(S.broker.key, S.symbol); };
  const favStar = (b, n) => { const on = isFav(b, n); return `<button class="fav${on ? " on" : ""}" data-fav="${esc(b + "|" + n)}" title="${on ? "Bỏ khỏi Yêu thích" : "Thêm vào Yêu thích"}">${on ? "★" : "☆"}</button>`; };
  // bam ngoi sao o bat ky danh sach nao (Watchlist, Hotlists)
  $("side").addEventListener("click", (e) => {
    const f = e.target.closest("[data-fav]");
    if (!f) return;
    e.stopPropagation();
    const [b, n] = f.dataset.fav.split("|");
    toggleFav(b, n);
  }, true);
  setTimeout(async () => { if (!SB.wl) await loadWatchlist(); syncFav(); }, 1500);
  const wlCollapsed = new Set(local.get("tvw:wlFold", []));
  function goSymbol(bk, n) {
    if (!brokerOf(bk)) { toast("Sàn " + bk + " hiện không có dữ liệu", "ok"); return; }
    if (!S.broker || S.broker.key !== bk) { S.cfg.symbols[bk] = n; $("broker").value = bk; selectBroker(bk); }
    else if (S.symbol !== n) { $("symbol").value = n; selectSymbol(n); }
  }
  function renderWatch() {
    if (!SB.wl) loadWatchlist();
    sideFrame("Watchlist", `<button data-wl="add" title="Thêm mã">＋</button><button data-wl="more" title="Tuỳ chọn">⋯</button>`, "wlBody",
      `<div class="wl-cols"><span>Mã</span><span>Giá</span><span>+/-</span><span>%</span></div>`);
    const curK = S.broker ? S.broker.key + "|" + S.symbol : "";
    let fold = false, html = "";
    (SB.wl || []).forEach((it, i) => {
      if (it.sec != null) {
        fold = wlCollapsed.has(it.sec);
        html += `<div class="wl-sec${it.fav ? " fav" : ""}" data-i="${i}" draggable="true"><span class="car">${fold ? "▸" : "▾"}</span>${esc(it.sec)}<button class="x" data-del="${i}" title="Xoá nhóm">×</button></div>`;
        return;
      }
      if (fold) return;
      const k = it.b + "|" + it.n, Q = quoteOf(k), d = digitsOf(it.b, it.n);
      const isLive = Q && Q.open;
      html += `<div class="wl-row${k === curK ? " on" : ""}" data-i="${i}" draggable="true" title="${esc((brokerOf(it.b) || {}).name || it.b)} · ${esc(it.n)}">` +
        `<span class="sym">${favStar(it.b, it.n)}${symIcon(it.n)}<span class="nm">${esc(it.n)}</span><i class="mk ${isLive ? "on" : ""}" title="${isLive ? "Đang có giá" : "Chưa có giá mới"}"></i></span>` +
        `<span class="num">${Q ? flashNum(k, Q.last.toFixed(d)) : "—"}</span>` +
        `<span class="num ${cls(Q && Q.chg)}">${Q ? signed(Q.chg, d) : "—"}</span>` +
        `<span class="num ${cls(Q && Q.pct)}">${Q && Q.pct != null ? signed(Q.pct, 2) + "%" : "—"}</span>` +
        `<button class="x" data-del="${i}" title="Bỏ khỏi danh sách">×</button></div>`;
    });
    setHtml("wlBody", (html || '<p class="muted sd-empty">Danh sách trống. Bấm ＋ để thêm mã.</p>') + renderDetails());
  }
  function renderDetails() {
    if (!S.broker) return "";
    const bk = S.broker.key, n = S.symbol, k = bk + "|" + n, Q = quoteOf(k), info = symInfo(bk, n) || {}, d = digitsOf(bk, n);
    if (!Q) return `<div class="dt"><div class="dt-h">${symIcon(n)}<b>${esc(n)}</b></div><p class="muted">Đang tải giá…</p></div>`;
    const D1 = Q.q.bars.D1, W1 = Q.q.bars.W1, MN = Q.q.bars.MN1;
    const rng = (bar, label) => {
      if (!bar) return "";
      const lo = bar[3], hi = bar[2], pos = hi > lo ? (Q.last - lo) / (hi - lo) * 100 : 50;
      return `<div class="dt-rng"><div class="lbl"><span>${fmtN(lo, d)}</span><span class="muted">${label}</span><span>${fmtN(hi, d)}</span></div>` +
        `<div class="bar"><i style="left:${Math.max(0, Math.min(100, pos)).toFixed(1)}%"></i></div></div>`;
    };
    const spread = Q.q.ask - Q.q.bid, pts = Math.round(spread * Math.pow(10, d));
    return `<div class="dt">
      <div class="dt-h">${symIcon(n)}<b>${esc(n)}</b></div>
      <div class="muted dt-sub">${esc(info.desc || n)} · ${esc(S.broker.name)}</div>
      <div class="muted dt-sub">${esc(S.broker.server || "")}</div>
      <div class="dt-price">${flashNum("dt|" + k, Q.last.toFixed(d))}</div>
      <div class="dt-chg ${cls(Q.chg)}">${signed(Q.chg, d)}&nbsp; ${Q.pct != null ? signed(Q.pct, 2) + "%" : ""}</div>
      <div class="dt-mk ${Q.open ? "on" : ""}"><i></i>${Q.open ? "Thị trường đang mở" : "Thị trường đóng cửa / chưa có giá mới"}</div>
      <div class="dt-grid">
        <span class="muted">Bid</span><span class="down">${fmtN(Q.q.bid, d)}</span>
        <span class="muted">Ask</span><span class="up">${fmtN(Q.q.ask, d)}</span>
        <span class="muted">Spread</span><span>${fmtN(spread, d)} (${pts} điểm)</span>
        <span class="muted">Mở cửa hôm nay</span><span>${D1 ? fmtN(D1[1], d) : "—"}</span>
        <span class="muted">Đóng cửa hôm trước</span><span>${SB.prev[k] && SB.prev[k].prev != null ? fmtN(SB.prev[k].prev, d) : "—"}</span>
        <span class="muted">Volume hôm nay</span><span>${D1 ? fmtV(D1[5]) : "—"}</span>
        <span class="muted">Cập nhật</span><span>${new Date(Q.q.time * 1000).toLocaleTimeString(BTF_LOC)}</span>
      </div>
      ${rng(D1, "Biên độ ngày")}${rng(W1, "Biên độ tuần")}${rng(MN, "Biên độ tháng")}
    </div>`;
  }
  const fmtN = (v, d) => v == null || isNaN(v) ? "—" : Number(v).toFixed(d);
  function wlAddMenu() {
    openSymbolSearch((bk, n) => {
      if (!SB.wl) SB.wl = [];
      if (SB.wl.some((x) => x.b === bk && x.n === n)) { toast(n + " đã có trong Watchlist", "ok"); return; }
      SB.wl.push({ b: bk, n }); saveWatch(); renderWatch();
      toast("Đã thêm " + n + " vào Watchlist", "ok");
    }, "Thêm mã vào Watchlist");
  }
  $("side").addEventListener("click", (e) => {
    if (SB.tab !== "watch") return;
    const b = e.target.closest("button");
    if (b && b.dataset.wl === "add") { wlAddMenu(); return; }
    if (b && b.dataset.wl === "more") {
      const r = b.getBoundingClientRect();
      openMenu(r.left - 200, r.bottom + 4, [
        { html: "＋&nbsp; Thêm nhóm (section)", run: () => { const n = prompt("Tên nhóm:", "NHÓM MỚI"); if (n && n.trim()) { SB.wl.push({ sec: n.trim().toUpperCase().slice(0, 40) }); saveWatch(); renderWatch(); } } },
        { html: "↺&nbsp; Khôi phục mặc định", run: () => { if (confirm("Đưa Watchlist về mặc định?")) { SB.wl = defaultWatchlist(); saveWatch(); renderWatch(); } } }]);
      return;
    }
    if (b && b.dataset.del != null) {
      const i = +b.dataset.del, it = SB.wl[i];
      if (it.sec != null && !confirm(`Xoá nhóm "${it.sec}"? (các mã trong nhóm vẫn giữ lại)`)) return;
      SB.wl.splice(i, 1); saveWatch(); renderWatch(); return;
    }
    const sec = e.target.closest(".wl-sec");
    if (sec) { const n = SB.wl[+sec.dataset.i].sec; if (wlCollapsed.has(n)) wlCollapsed.delete(n); else wlCollapsed.add(n); local.set("tvw:wlFold", [...wlCollapsed]); renderWatch(); return; }
    const row = e.target.closest(".wl-row");
    if (row) { const it = SB.wl[+row.dataset.i]; goSymbol(it.b, it.n); }
  });
  $("side").addEventListener("dblclick", (e) => {
    const sec = SB.tab === "watch" && e.target.closest(".wl-sec");
    if (!sec) return;
    const it = SB.wl[+sec.dataset.i], n = prompt("Đổi tên nhóm:", it.sec);
    if (n && n.trim()) { it.sec = n.trim().toUpperCase().slice(0, 40); saveWatch(); renderWatch(); }
  });
  // Keo tha de sap xep
  let wlDrag = null;
  $("side").addEventListener("dragstart", (e) => { const r = e.target.closest && e.target.closest("[data-i]"); if (SB.tab === "watch" && r) { wlDrag = +r.dataset.i; e.dataTransfer.effectAllowed = "move"; } });
  $("side").addEventListener("dragover", (e) => { if (wlDrag != null && e.target.closest("[data-i]")) e.preventDefault(); });
  $("side").addEventListener("drop", (e) => {
    const r = e.target.closest("[data-i]");
    if (wlDrag == null || !r) return;
    e.preventDefault();
    const to = +r.dataset.i, it = SB.wl.splice(wlDrag, 1)[0];
    SB.wl.splice(to > wlDrag ? to : to, 0, it);
    wlDrag = null; saveWatch(); renderWatch();
  });
  $("side").addEventListener("dragend", () => { wlDrag = null; });

  // ---- Hotlists
  function renderHot() {
    sideFrame("Hotlists", "", "hotBody", `<div class="sd-tabs" id="hotTabs"><button data-ht="up">Tăng mạnh</button><button data-ht="down">Giảm mạnh</button><button data-ht="vol">Biến động mạnh</button></div>`);
    document.querySelectorAll("#hotTabs [data-ht]").forEach((b) => b.classList.toggle("on", b.dataset.ht === SB.hotTab));
    // thu tu top 50 do server xep san (SB.hotKeys)
    const rows = [];
    (SB.hotKeys || []).forEach((k) => {
      const [bk, n] = k.split("|"), b = brokerOf(bk), s = symInfo(bk, n), Q = quoteOf(k);
      if (!b || !s || !Q) return;
      const D1 = Q.q.bars.D1, vol = D1 && D1[4] ? (D1[2] - D1[3]) / D1[4] * 100 : 0;
      rows.push({ b, s, k, Q, vol });
    });
    const html = rows.length ? `<div class="wl-cols"><span>Mã</span><span>Giá</span><span>${SB.hotTab === "vol" ? "Biên độ" : "+/-"}</span><span>%</span></div>` +
      rows.map((r) => { const d = r.s.digits; return `<div class="wl-row" data-hk="${esc(r.k)}"><span class="sym">${favStar(r.b.key, r.s.name)}${symIcon(r.s.name)}<span class="nm">${esc(r.s.name)}</span></span>` +
        `<span class="num">${r.Q.last.toFixed(d)}</span>` +
        (SB.hotTab === "vol" ? `<span class="num">${r.vol.toFixed(2)}%</span>` : `<span class="num ${cls(r.Q.chg)}">${signed(r.Q.chg, d)}</span>`) +
        `<span class="num ${cls(r.Q.pct)}">${r.Q.pct != null ? signed(r.Q.pct, 2) + "%" : "—"}</span><span class="muted hk-b">${esc(r.b.name)}</span></div>`; }).join("") +
      `<p class="muted sd-note">Top 50 trong tất cả mã của các sàn (so với giá đóng cửa hôm trước).</p>`
      : '<p class="muted sd-empty">Đang tải giá…</p>';
    setHtml("hotBody", html);
  }
  $("side").addEventListener("click", (e) => {
    const t = e.target.closest("[data-ht]");
    if (t) { SB.hotTab = t.dataset.ht; SB.hotKeys = []; SB.html = {}; renderHot(); pollQuotes(); return; }
    const r = e.target.closest("[data-hk]");
    if (r) { const [bk, n] = r.dataset.hk.split("|"); goSymbol(bk, n); }
  });

  // ---- Canh bao
  function renderAlertsPanel() {
    sideFrame("Cảnh báo", `<button data-al="new" title="Tạo cảnh báo">＋</button>`, "alBody",
      `<div class="sd-tabs" id="alTabs"><button data-at="list">Cảnh báo</button><button data-at="log">Nhật ký</button></div>`);
    document.querySelectorAll("#alTabs [data-at]").forEach((b) => b.classList.toggle("on", b.dataset.at === SB.alTab));
    const now = Date.now() / 1000;
    let html;
    if (SB.alTab === "list") {
      const list = S.alerts || [];
      html = list.length ? list.map((a) => {
        const st = a.active ? (a.expires && a.expires < now ? ["exp", "Hết hạn"] : ["run", "Đang chạy"]) : a.fired ? ["done", "Đã kích hoạt"] : ["stop", "Tạm dừng"];
        return `<div class="al-item" data-aid="${a.id}"><i class="st ${st[0]}" title="${st[1]}"></i><div class="al-txt"><b>${esc(a.message || a.title)}</b>` +
          `<div class="muted">${esc((brokerOf(a.broker) || {}).name || a.broker)} · ${st[1]}${a.fired ? " · đã báo " + a.fired + " lần" : ""}</div></div>` +
          `<span class="al-acts"><button data-aa="toggle" title="${a.active ? "Tạm dừng" : "Bật lại"}">${a.active ? "❚❚" : "▶"}</button><button data-aa="edit" title="Sửa">✎</button><button data-aa="del" title="Xoá">×</button></span></div>`;
      }).join("") : '<p class="muted sd-empty">Chưa có cảnh báo nào.<br>Bấm ＋ hoặc nút ⏰ trên thanh trên để tạo.</p>';
    } else {
      html = (S.alertEvents || []).slice(0, 100).map((e) => `<div class="al-log"><span class="muted">${new Date(e.time).toLocaleString(BTF_LOC)}</span><div>${esc(e.text)}</div></div>`).join("") ||
        '<p class="muted sd-empty">Chưa có lần kích hoạt nào.</p>';
    }
    setHtml("alBody", html);
  }
  $("side").addEventListener("click", async (e) => {
    if (SB.tab !== "alerts") return;
    const t = e.target.closest("[data-at]");
    if (t) { SB.alTab = t.dataset.at; SB.html = {}; renderAlertsPanel(); return; }
    if (e.target.closest("[data-al=new]")) { openAlertDialog(); return; }
    const it = e.target.closest(".al-item");
    if (!it) return;
    const a = (S.alerts || []).find((x) => x.id === it.dataset.aid);
    if (!a) return;
    const b = e.target.closest("[data-aa]");
    if (!b) { if (a.broker === (S.broker && S.broker.key)) goSymbol(a.broker, a.symbol); return; }
    if (b.dataset.aa === "edit") { openAlertDialog(a); return; }
    if (b.dataset.aa === "del" && !confirm("Xoá cảnh báo này?")) return;
    await fetch("/api/alerts/" + (b.dataset.aa === "del" ? "delete" : "toggle"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, active: !a.active }) });
    loadAlerts();
  });

  // ---- Cay doi tuong & cua so du lieu
  function renderObjects() {
    sideFrame("Cây đối tượng", "", "objBody", `<div class="sd-tabs" id="objTabs"><button data-ot="tree">Cây đối tượng</button><button data-ot="data">Cửa sổ dữ liệu</button></div>`);
    document.querySelectorAll("#objTabs [data-ot]").forEach((b) => b.classList.toggle("on", b.dataset.ot === SB.objTab));
    let html = "";
    if (SB.objTab === "tree") {
      const eye = (v) => v ? "👁" : "◌";
      html += `<div class="ob-sec">Chart chính</div><div class="ob-row"><span class="ob-ic">📈</span><span class="ob-nm">${esc(S.symbol || "")} · ${tfInfo()[1]} · ${esc(S.broker ? S.broker.name : "")}</span></div>`;
      html += `<div class="ob-sec">Chỉ báo (${live.length})</div>` + (live.map((l) => `<div class="ob-row${l.inst.visible === false ? " off" : ""}" data-ind="${l.inst.uid}">` +
        `<span class="ob-ic">${l.def.custom ? "{ }" : "ƒx"}</span><span class="ob-nm">${esc(instLabel(l.inst))}${l.err ? ' <span class="down">⚠</span>' : ""}</span>` +
        `<span class="ob-acts"><button data-oa="eye" title="Ẩn/hiện">${eye(l.inst.visible !== false)}</button><button data-oa="set" title="Cài đặt">⚙</button><button data-oa="del" title="Xoá">×</button></span></div>`).join("") ||
        '<p class="muted sd-note">Chưa có chỉ báo.</p>');
      const ds = draw.list(), sel = draw.selected();
      html += `<div class="ob-sec">Hình vẽ (${ds.length})${ds.length ? '<button data-oa="clear" class="ob-clr" title="Xoá tất cả hình vẽ">Xoá hết</button>' : ""}</div>` +
        (ds.slice().reverse().map((d) => `<div class="ob-row${d.hide ? " off" : ""}${sel && sel.id === d.id ? " on" : ""}" data-did="${d.id}">` +
          `<span class="ob-ic" style="color:${esc((d.style && d.style.color) || "#2962ff")}">✎</span><span class="ob-nm">${esc((window.TVDraw.TOOLS[d.type] || { name: d.type }).name)}${d.text ? ' <span class="muted">' + esc(String(d.text).slice(0, 24)) + "</span>" : ""}</span>` +
          `<span class="ob-acts"><button data-oa="deye" title="Ẩn/hiện">${eye(!d.hide)}</button><button data-oa="ddel" title="Xoá">×</button></span></div>`).join("") ||
          '<p class="muted sd-note">Chưa có hình vẽ nào trên mã này.</p>');
    } else {
      const n = S.bars.length;
      if (!n) { setHtml("objBody", '<p class="muted sd-empty">Chưa có dữ liệu.</p>'); return; }
      const i = S.hover != null && S.hover >= 0 && S.hover < n ? S.hover : n - 1, b = S.bars[i], p = S.bars[i - 1];
      const dt = new Date(b.time * 1000), pad = (x) => String(x).padStart(2, "0");
      const row = (k, v, c) => `<div class="dw-row"><span class="muted">${k}</span><span${c ? ` style="color:${c}"` : ""}>${v}</span></div>`;
      const chg = p ? b.close - p.close : null;
      html += `<div class="ob-sec">${esc(S.symbol)} · ${tfInfo()[1]}</div>` +
        row("Ngày", `${pad(dt.getUTCDate())}/${pad(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`) + row("Giờ", `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`) +
        row("Mở", fmt(b.open)) + row("Cao", fmt(b.high)) + row("Thấp", fmt(b.low)) + row("Đóng", fmt(b.close)) +
        row("Thay đổi", chg == null ? "—" : `${signed(chg, S.digits)} (${signed(chg / p.close * 100, 2)}%)`, chg == null ? null : chg >= 0 ? UP : DOWN) +
        (S.cfg.vol ? row("Volume", fmtV(b.volume)) : "");
      live.forEach((l) => {
        if (l.inst.visible === false) return;
        html += `<div class="ob-sec">${esc(instLabel(l.inst))}</div>` + l.def.plots.map((pl) => {
          const v = (l.data[pl.key] || [])[i];
          return row(esc(pl.name || pl.key), l.def.pane === "main" ? fmt(v) : fmtV(v), plotColor(l.inst, pl));
        }).join("");
      });
    }
    setHtml("objBody", html);
  }
  $("side").addEventListener("click", (e) => {
    if (SB.tab !== "objects") return;
    const t = e.target.closest("[data-ot]");
    if (t) { SB.objTab = t.dataset.ot; SB.html = {}; renderObjects(); return; }
    const b = e.target.closest("[data-oa]"), a = b && b.dataset.oa;
    if (a === "clear") { if (confirm("Xoá tất cả hình vẽ của mã này? (Có thể hoàn tác bằng Ctrl+Z)")) draw.clear(); SB.html = {}; renderObjects(); return; }
    const ir = e.target.closest("[data-ind]");
    if (ir && a) {
      const inst = S.cfg.inds.find((x) => x.uid === ir.dataset.ind);
      if (!inst) return;
      if (a === "set") { openIndSettings(inst); return; }
      if (a === "del") S.cfg.inds = S.cfg.inds.filter((x) => x !== inst);
      if (a === "eye") inst.visible = inst.visible === false;
      saveCfg(); rebuildIndicators(); renderObjects(); return;
    }
    const dr = e.target.closest("[data-did]");
    if (dr) {
      const id = dr.dataset.did, d = draw.list().find((x) => x.id === id);
      if (a === "deye") draw.setHide(id, !(d && d.hide));
      else if (a === "ddel") draw.removeId(id);
      else draw.selectId(id);
      renderObjects();
    }
  });

  // ---- Tin tuc - Lich kinh te (giong ForexFactory Calendar), nguon: MetaQuotes Economic Calendar qua MT5
  const NEWS_CURS = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD", "CNY"];
  const NEWS_IMP = { 3: ["Cao", "#f23645"], 2: ["Vừa", "#ff9800"], 1: ["Thấp", "#f7c600"], 0: ["Không", "#787b86"], "-1": ["Nghỉ lễ", "#9598a1"] };
  const NF = Object.assign({ day: "week", imp: [3, 2, 1, -1], curs: [], mine: false }, local.get("tvw:newsF", {}));
  const saveNF = () => local.set("tvw:newsF", NF);
  SB.news = null; SB.newsAt = 0;
  let newsBusy = false;
  async function loadNews() {
    if (newsBusy) return;
    newsBusy = true;
    try {
      const d = await api("/api/calendar");
      const old = SB.news ? new Map(SB.news.events.map((e) => [e.id, e])) : null;
      SB.news = d; SB.newsAt = Date.now();
      if (old) newsReleased(old);
      if (SB.tab === "news") renderNews();
      syncBadges();
    } catch (e) {}
    newsBusy = false;
  }
  // dong tien lien quan den ma dang xem (XAUUSD -> USD, EURJPY -> EUR + JPY)
  const symCurs = () => { const s = (S.symbol || "").toUpperCase(); return NEWS_CURS.filter((c) => s.includes(c)); };
  function newsFiltered() {
    if (!SB.news) return [];
    const now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000;
    const range = { yest: [d0 - 86400, d0], today: [d0, d0 + 86400], tom: [d0 + 86400, d0 + 2 * 86400] }[NF.day];
    const curs = NF.mine ? symCurs() : NF.curs;
    return SB.news.events.filter((e) => (!range || (e.t >= range[0] && e.t < range[1])) && NF.imp.includes(e.imp) &&
      (!curs.length || curs.includes(e.cur))).sort((a, b) => a.t - b.t || b.imp - a.imp);
  }
  const hhmm = (t) => new Date(t * 1000).toLocaleTimeString(BTF_LOC, { hour: "2-digit", minute: "2-digit" });
  const cdown = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + " giờ " : "") + (h || m ? m + " phút " : "") + (h ? "" : x + " giây"); };
  function renderNews(force) {
    if (!SB.news && Date.now() - SB.newsAt > 5000) loadNews();
    sideFrame("Tin tức – Lịch kinh tế", `<button data-nw="reload" title="Cập nhật">↻</button>`, "nwBody",
      `<div class="nw-f" id="nwF"></div>`);
    // bo loc (chi ve lai khi doi)
    const fHtml = `<div class="sd-tabs nw-days">${[["yest", "Hôm qua"], ["today", "Hôm nay"], ["tom", "Ngày mai"], ["week", "Cả tuần"]].map(([k, n]) =>
        `<button data-nd="${k}" class="${NF.day === k ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="nw-chips">${[3, 2, 1, -1].map((i) => `<button data-ni="${i}" class="${NF.imp.includes(i) ? "on" : ""}"><i style="background:${NEWS_IMP[i][1]}"></i>${NEWS_IMP[i][0]}</button>`).join("")}</div>
      <div class="nw-chips">${`<button data-nc="mine" class="${NF.mine ? "on" : ""}" title="Chỉ tin ảnh hưởng mã đang xem">Theo ${esc(S.symbol || "mã")}</button>` +
        `<button data-nc="" class="${!NF.mine && !NF.curs.length ? "on" : ""}">Tất cả</button>` +
        NEWS_CURS.map((c) => `<button data-nc="${c}" class="${!NF.mine && NF.curs.includes(c) ? "on" : ""}">${c}</button>`).join("")}</div>`;
    setHtml("nwF", fHtml);
    if (!SB.news) { setHtml("nwBody", '<p class="muted sd-empty">Đang tải lịch kinh tế…<br><span style="font-size:12px">Cần service TVWebLoader đang chạy trong MT5.</span></p>'); return; }
    const list = newsFiltered(), now = Date.now() / 1000;
    const next = list.find((e) => e.t > now && e.imp >= 2) || list.find((e) => e.t > now);
    let html = next ? `<div class="nw-next"><span class="muted">Tin tiếp theo</span><b>${esc(next.cur)} · ${esc(next.title)}</b>` +
      `<span>${hhmm(next.t)} · còn <b class="nw-cd">${cdown(next.t - now)}</b></span></div>` : "";
    let day = "", nowDrawn = false;
    list.forEach((e) => {
      const dt = new Date(e.t * 1000), dk = dt.toDateString();
      if (dk !== day) {
        day = dk;
        html += `<div class="nw-day">${dt.toLocaleDateString(BTF_LOC, { weekday: "long", day: "2-digit", month: "2-digit" })}</div>`;
      }
      if (!nowDrawn && e.t > now) { html += `<div class="nw-now" id="nwNow"><span>Bây giờ ${hhmm(now)}</span></div>`; nowDrawn = true; }
      const imp = NEWS_IMP[e.imp] || NEWS_IMP[0], past = e.t <= now;
      const actCls = e.eff === 1 ? "up" : e.eff === 2 ? "down" : "";
      html += `<div class="nw-row${past ? " past" : ""}${next && e.id === next.id ? " next" : ""}" title="${esc(e.title)}">` +
        `<span class="nw-t">${hhmm(e.t)}</span><span class="nw-cur">${esc(e.cur)}</span>` +
        `<i class="nw-imp" style="background:${imp[1]}" title="Ảnh hưởng: ${imp[0]}"></i><span class="nw-title">${esc(e.title)}</span>` +
        (e.act || e.fc || e.prev ? `<div class="nw-vals"><span>Thực tế <b class="${actCls}">${esc(e.act || "—")}</b></span><span>Dự báo <b>${esc(e.fc || "—")}</b></span>` +
          `<span>Trước <b>${esc(e.prev || "—")}</b>${e.rev ? ` <i class="muted" title="Đã điều chỉnh">(→${esc(e.rev)})</i>` : ""}</span></div>` : "") + `</div>`;
    });
    if (!list.length) html += '<p class="muted sd-empty">Không có tin nào theo bộ lọc này.</p>';
    html += `<p class="muted sd-note">Nguồn: MetaQuotes Economic Calendar (qua MT5), tự cập nhật mỗi 30 giây. Giờ theo máy của bạn. Màu số Thực tế: xanh = tốt, đỏ = xấu cho đồng tiền.</p>`;
    const first = SB.html.nwBody == null;
    setHtml("nwBody", html);
    if ((first || force) && $("nwNow")) $("nwNow").scrollIntoView({ block: "center" }); // mo len: cuon toi gio hien tai
  }
  $("side").addEventListener("click", (e) => {
    if (SB.tab !== "news") return;
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.nw === "reload") { loadNews(); return; }
    if (b.dataset.nd) NF.day = b.dataset.nd;
    if (b.dataset.ni != null) { const i = +b.dataset.ni; NF.imp = NF.imp.includes(i) ? NF.imp.filter((x) => x !== i) : NF.imp.concat(i); }
    if (b.dataset.nc != null) {
      const c = b.dataset.nc;
      if (c === "mine") NF.mine = !NF.mine;
      else { NF.mine = false; NF.curs = !c ? [] : NF.curs.includes(c) ? NF.curs.filter((x) => x !== c) : NF.curs.concat(c); }
    }
    if (b.dataset.nd || b.dataset.ni != null || b.dataset.nc != null) { saveNF(); delete SB.html.nwBody; renderNews(true); }
  });
  // Bao truoc tin manh & bao khi tin vua ra (cho dong tien cua ma dang xem)
  const newsWarned = new Set();
  function newsReleased(old) {
    const curs = symCurs();
    SB.news.events.forEach((e) => {
      const o = old.get(e.id);
      if (o && !o.act && e.act && e.imp >= 2 && curs.includes(e.cur)) {
        toast(`📰 ${e.cur} ${e.title}: ${e.act} (dự báo ${e.fc || "—"}, trước ${e.prev || "—"})`, "alert");
        beep();
      }
    });
  }
  function newsWarn() {
    if (!SB.news) return;
    const now = Date.now() / 1000, curs = symCurs();
    SB.news.events.forEach((e) => {
      if (e.imp === 3 && curs.includes(e.cur) && e.t - now > 0 && e.t - now <= 300 && !newsWarned.has(e.id)) {
        newsWarned.add(e.id);
        toast(`⚠ Tin mạnh ${e.cur} sau ${Math.ceil((e.t - now) / 60)} phút: ${e.title}`, "alert");
      }
    });
  }
  function newsBadge() { // so tin manh trong 2 gio toi (moi dong tien)
    if (!SB.news || SB.tab === "news") return 0;
    const now = Date.now() / 1000;
    return SB.news.events.filter((e) => e.imp === 3 && e.t > now && e.t - now < 7200).length;
  }
  // khung mo: cap nhat 30 giay/lan; khung dong: 2 phut/lan (de bao truoc tin manh)
  setInterval(() => { if (document.hidden) return; if (SB.tab === "news" ? Date.now() - SB.newsAt > 30000 : Date.now() - SB.newsAt > 120000) loadNews(); newsWarn(); }, 5000);
  setTimeout(loadNews, 2500);

  // ---- Phien giao dich (thay cho lich kinh te: khong co nguon du lieu tin tuc)
  const SESSIONS = [["Sydney", "Australia/Sydney", 7, 16, "#26a69a"], ["Tokyo", "Asia/Tokyo", 9, 18, "#ef5350"],
    ["London", "Europe/London", 8, 17, "#2962ff"], ["New York", "America/New_York", 8, 17, "#f7a600"]];
  function tzOffset(tz, ms) {
    try {
      const p = {};
      new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
        .formatToParts(new Date(ms)).forEach((x) => (p[x.type] = x.value));
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
    } catch (e) { return 0; }
  }
  const dur = (ms) => { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h >= 24 ? Math.floor(h / 24) + " ngày " + (h % 24) + " giờ" : h + " giờ " + (m % 60) + " phút"; };
  function sessionState(s, now) {
    const off = tzOffset(s[1], now), loc = now + off, day0 = Math.floor(loc / 86400000) * 86400000, wd = new Date(loc).getUTCDay();
    const open = day0 + s[2] * 3600000, close = day0 + s[3] * 3600000;
    const work = (t) => { const w = new Date(t).getUTCDay(); return w >= 1 && w <= 5; };
    if (work(loc) && loc >= open && loc < close) return { on: true, left: close - loc, loc, off, open, close };
    for (let k = 0; k < 8; k++) { const o = day0 + k * 86400000 + s[2] * 3600000; if (o > loc && work(o)) return { on: false, left: o - loc, loc, off, wd }; }
    return { on: false, left: 0, loc, off };
  }
  function renderSessions() {
    sideFrame("Phiên giao dịch", "", "calBody");
    const now = Date.now(), my = new Date(now), myH = my.getHours() + my.getMinutes() / 60;
    let html = `<div class="ses-now">Giờ của bạn: <b>${my.toLocaleTimeString(BTF_LOC, { hour: "2-digit", minute: "2-digit" })}</b> · ${my.toLocaleDateString(BTF_LOC, { weekday: "long", day: "2-digit", month: "2-digit" })}</div>`;
    html += SESSIONS.map((s) => {
      const st = sessionState(s, now), lt = new Date(st.loc);
      // doi gio mo/dong phien sang gio cua nguoi xem de ve thanh 24h
      const toMine = (h) => { const utc = Math.floor(st.loc / 86400000) * 86400000 + h * 3600000 - st.off; const d = new Date(utc); return d.getHours() + d.getMinutes() / 60; };
      const a = toMine(s[2]), b = toMine(s[3]);
      const hm = (x) => { const m = Math.round(x * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
      const seg = (x, y) => `<i style="left:${x / 24 * 100}%;width:${(y - x) / 24 * 100}%;background:${s[4]}"></i>`;
      const bars = a < b ? seg(a, b) : seg(a, 24) + seg(0, b);
      return `<div class="ses ${st.on ? "on" : ""}"><div class="ses-h"><b>${s[0]}</b><span class="muted">${String(lt.getUTCHours()).padStart(2, "0")}:${String(lt.getUTCMinutes()).padStart(2, "0")} giờ địa phương</span>` +
        `<span class="ses-st">${st.on ? "● Đang mở" : "○ Đóng"}</span></div>` +
        `<div class="ses-t"><div class="trk">${bars}<b class="now" style="left:${myH / 24 * 100}%"></b></div></div>` +
        `<div class="muted ses-l">${st.on ? "Đóng phiên sau " + dur(st.left) : "Mở phiên sau " + dur(st.left)} · ${hm(a)}–${hm(b)} giờ của bạn</div></div>`;
    }).join("");
    const lon = sessionState(SESSIONS[2], now).on, ny = sessionState(SESSIONS[3], now).on;
    html += `<div class="ses-tip">${lon && ny ? "🔥 Đang giao thoa London – New York: thanh khoản và biến động vàng thường cao nhất." :
      "Giao thoa London – New York thường là lúc vàng biến động mạnh nhất trong ngày."}</div>
      <p class="muted sd-note">Giờ phiên theo quy ước thị trường Forex (đã tính giờ mùa hè). Lịch tin tức kinh tế cần nguồn dữ liệu riêng nên chưa có.</p>`;
    setHtml("calBody", html);
  }

  // ---- Thong bao (nhat ky canh bao)
  function renderNotif() {
    sideFrame("Thông báo", "", "ntBody");
    const ev = S.alertEvents || [];
    setHtml("ntBody", ev.length ? ev.slice(0, 100).map((e) => `<div class="nt-item"><span class="nt-ic">⏰</span><div><div>${esc(e.text)}</div><span class="muted">${timeAgo(e.time)} · ${esc(e.symbol || "")}</span></div></div>`).join("")
      : '<p class="muted sd-empty">Chưa có thông báo nào.<br>Cảnh báo kích hoạt sẽ hiện ở đây.</p>');
  }

  // ---- Chat chung
  let chatBusy = false;
  async function pollChat() {
    if (chatBusy) return;
    chatBusy = true;
    try {
      const msgs = await api("/api/chat?since=" + SB.chatSince);
      if (msgs.length) {
        msgs.forEach((m) => {
          SB.chatSince = Math.max(SB.chatSince, m.Time);
          SB.chat = SB.chat.filter((x) => x.Id !== m.Id);
          if (m.Text) SB.chat.push(m);
        });
        if (SB.chat.length > 300) SB.chat = SB.chat.slice(-300);
        if (SB.tab === "chat") { SB.chatSeen = Date.now(); local.set("tvw:chatSeen", SB.chatSeen); renderChat(); }
        syncBadges();
      }
    } catch (e) {}
    chatBusy = false;
  }
  setInterval(() => { if (SB.tab === "chat" || quoteN % 15 === 0) pollChat(); }, 2500);
  function renderChat(force) {
    if (!$("chBody")) {
      $("sideIn").innerHTML = `<div class="sd-head"><b>Chat chung</b><span class="spacer"></span><span class="muted" style="font-size:12px">tất cả thành viên</span></div>` +
        `<div class="sd-body" id="chBody"></div><form class="ch-form" id="chForm"><input id="chIn" maxlength="500" placeholder="Nhập tin nhắn…" autocomplete="off"><button class="btn" type="submit">Gửi</button></form>`;
      SB.html = {};
      $("chForm").onsubmit = async (e) => {
        e.preventDefault();
        const v = $("chIn").value.trim();
        if (!v) return;
        const r = await fetch("/api/chat/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: v }) });
        if (r.ok) { $("chIn").value = ""; pollChat(); } else { const j = await r.json().catch(() => ({})); toast(j.error === "Gui cham lai" ? "Gửi chậm lại một chút" : "Không gửi được", "ok"); }
      };
    }
    const me = S.me ? S.me.name.toLowerCase() : "";
    const box = $("chBody"), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    const html = SB.chat.length ? SB.chat.map((m) => `<div class="ch-msg${m.User === me ? " me" : ""}" data-cid="${m.Id}"><div class="ch-h"><b>${esc(m.User)}</b><span class="muted">${new Date(m.Time).toLocaleTimeString(BTF_LOC, { hour: "2-digit", minute: "2-digit" })}</span>` +
      (m.User === me || (S.me && S.me.role === "admin") ? `<button data-cdel title="Xoá">×</button>` : "") + `</div><div class="ch-t" data-noi18n>${esc(m.Text)}</div></div>`).join("")
      : '<p class="muted sd-empty">Chưa có tin nhắn. Hãy chào mọi người 👋</p>';
    if (SB.html.chBody !== html) { SB.html.chBody = html; box.innerHTML = html; if (atEnd || force) box.scrollTop = box.scrollHeight; }
  }
  $("side").addEventListener("click", async (e) => {
    const b = SB.tab === "chat" && e.target.closest("[data-cdel]");
    if (!b) return;
    const id = b.closest("[data-cid]").dataset.cid;
    await fetch("/api/chat/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    SB.chat = SB.chat.filter((x) => x.Id !== id); SB.html = {}; renderChat(); pollChat();
  });

  // ---- Y tuong giao dich
  async function loadIdeas() {
    try { SB.ideas = await api("/api/ideas"); } catch (e) { SB.ideas = SB.ideas || []; }
    if (SB.tab === "ideas") renderIdeas();
  }
  const DIRS = { long: ["▲ Mua (Long)", "up"], short: ["▼ Bán (Short)", "down"], neutral: ["● Trung lập", ""] };
  function renderIdeas() {
    sideFrame("Ý tưởng", `<button data-id-act="new" class="sd-btn">＋ Đăng ý tưởng</button>`, "idBody");
    const list = SB.ideas;
    setHtml("idBody", !list ? '<p class="muted sd-empty">Đang tải…</p>' : list.length ? list.map((i) => `<div class="idea" data-idea="${i.id}">` +
      (i.img ? `<img src="/api/ideas/img?id=${i.id}" alt="" loading="lazy">` : "") +
      `<b class="idea-t">${esc(i.title)}</b><div class="idea-m"><span class="${DIRS[i.dir][1]}">${DIRS[i.dir][0]}</span> · ${esc(i.symbol)} · ${esc((TFS.find((t) => t[0] === i.tf) || [0, i.tf])[1])}</div>` +
      `<div class="idea-x">${esc(i.text).slice(0, 160)}${i.text.length > 160 ? "…" : ""}</div>` +
      `<div class="idea-f muted"><span>${esc(i.user)} · ${timeAgo(i.time * 1000)}</span><button data-like class="${i.liked ? "on" : ""}">♥ ${i.likes}</button></div></div>`).join("")
      : '<p class="muted sd-empty">Chưa có ý tưởng nào.<br>Hãy chia sẻ nhận định của bạn kèm ảnh chart.</p>');
  }
  function newIdea() {
    if (!S.broker) return;
    const dlg = dialog("Đăng ý tưởng giao dịch", `
      <div class="muted" style="margin-bottom:8px">${esc(S.symbol)} · ${tfInfo()[1]} · ${esc(S.broker.name)}</div>
      <div class="form-row"><label>Tiêu đề</label><input id="idT" maxlength="120" style="flex:2" placeholder="VD: Vàng hồi về vùng cầu 2650 rồi tăng"></div>
      <div class="form-row"><label>Xu hướng</label><select id="idD"><option value="long">▲ Mua (Long)</option><option value="short">▼ Bán (Short)</option><option value="neutral">● Trung lập</option></select></div>
      <div class="form-row" style="align-items:flex-start"><label>Nội dung</label><textarea id="idX" maxlength="3000" rows="6" style="flex:2;background:var(--input);border:1px solid var(--border);border-radius:4px;color:var(--fg);padding:6px 8px;font:inherit"></textarea></div>
      <div class="form-row"><label></label><label style="flex:2"><input type="checkbox" id="idI" checked> Kèm ảnh chart hiện tại (gồm hình vẽ)</label></div>
      <p class="muted">Ý tưởng hiển thị cho mọi thành viên đã đăng nhập. Không phải lời khuyên đầu tư.</p><p class="err" id="idE"></p>`,
      `<button class="btn" id="idOk">Đăng</button>`);
    const q = (id) => dlg.el.querySelector("#" + id);
    q("idT").focus();
    q("idOk").onclick = async () => {
      const body = { title: q("idT").value, text: q("idX").value, dir: q("idD").value, symbol: S.symbol, broker: S.broker.key, tf: baseOf(S.cfg.tf) };
      if (!body.title.trim()) { q("idE").textContent = "Cần nhập tiêu đề"; return; }
      if (q("idI").checked) {
        try { // thu nho anh de gui nhe
          const src = chartImage(), sc = Math.min(1, 1000 / src.width), c = document.createElement("canvas");
          c.width = Math.round(src.width * sc); c.height = Math.round(src.height * sc);
          c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
          body.img = c.toDataURL("image/jpeg", 0.82);
        } catch (e) {}
      }
      const r = await fetch("/api/ideas/new", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { q("idE").textContent = { "Toi da 20 y tuong moi ngay": "Tối đa 20 ý tưởng mỗi ngày" }[j.error] || "Không đăng được"; return; }
      dlg.close(); toast("💡 Đã đăng ý tưởng", "ok");
      if (SB.tab !== "ideas") openSide("ideas"); else loadIdeas();
    };
  }
  function showIdea(i) {
    const me = S.me ? S.me.name.toLowerCase() : "", canDel = i.user === me || (S.me && S.me.role === "admin");
    const dlg = dialog(i.title, (i.img ? `<img src="/api/ideas/img?id=${i.id}" style="width:100%;border-radius:6px;border:1px solid var(--border)">` : "") +
      `<div class="idea-m" style="margin:8px 0"><span class="${DIRS[i.dir][1]}">${DIRS[i.dir][0]}</span> · ${esc(i.symbol)} · ${esc((TFS.find((t) => t[0] === i.tf) || [0, i.tf])[1])} · ${esc((brokerOf(i.broker) || {}).name || i.broker)}</div>` +
      `<div style="white-space:pre-wrap;line-height:1.5" data-noi18n>${esc(i.text) || '<span class="muted">(không có nội dung)</span>'}</div>` +
      `<p class="muted">${esc(i.user)} · ${new Date(i.time * 1000).toLocaleString(BTF_LOC)} · ♥ ${i.likes}</p>`,
      (canDel ? `<button class="btn danger" id="idDel">Xoá</button>` : "") + `<button class="btn" id="idGo">Mở chart ${esc(i.symbol)}</button>`);
    dlg.el.querySelector("#idGo").onclick = () => {
      dlg.close();
      if (i.tf !== S.cfg.tf) { S.cfg.tf = i.tf; saveCfg(); syncTop(); }
      if (S.broker && S.broker.key === i.broker && S.symbol === i.symbol) loadBars(true); else goSymbol(i.broker, i.symbol);
    };
    if (canDel) dlg.el.querySelector("#idDel").onclick = async () => {
      if (!confirm("Xoá ý tưởng này?")) return;
      await fetch("/api/ideas/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: i.id }) });
      dlg.close(); loadIdeas();
    };
  }
  $("side").addEventListener("click", async (e) => {
    if (SB.tab !== "ideas") return;
    if (e.target.closest("[data-id-act=new]")) { newIdea(); return; }
    const card = e.target.closest("[data-idea]");
    if (!card) return;
    const i = (SB.ideas || []).find((x) => x.id === card.dataset.idea);
    if (!i) return;
    if (e.target.closest("[data-like]")) {
      await fetch("/api/ideas/like", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: i.id }) });
      loadIdeas(); return;
    }
    showIdea(i);
  });

  // ---- Tro giup
  function openHelp() {
    dialog("Trợ giúp", `<div class="help">
      <p><b>Thanh bên trái</b>: công cụ vẽ (trend line, Fibonacci, hình học, chữ, Long/Short…). Giữ chuột vào nút để mở nhóm công cụ.</p>
      <p><b>Thanh trên</b>: chọn sàn, mã, khung thời gian, kiểu nến, Chỉ báo, Replay, Cảnh báo, Strategy Tester, Pine Editor.</p>
      <p><b>Thanh bên phải</b>: Watchlist & chi tiết mã, Cảnh báo, Cây đối tượng & cửa sổ dữ liệu, Hotlists, Phiên giao dịch, Ý tưởng, Chat, Thông báo.</p>
      <p><b>Replay</b>: bấm Replay → click lên nến muốn bắt đầu → ▶ để phát, Shift+→ tiến 1 bước.</p>
      <p><b>Pine Editor</b>: viết chỉ báo/strategy theo cú pháp Pine Script v5/v6, Ctrl+Enter để thêm vào chart.</p></div>`,
      `<button class="btn ghost" id="hpKeys">Phím tắt</button>`).el.querySelector("#hpKeys").onclick = (e) => { e.target.closest(".overlay").remove(); showKeys(); };
  }

  // ---- Huy hieu (so chua doc) tren icon
  function syncBadges() {
    const set = (k, n) => { const i = document.querySelector(`#rbar [data-side="${k}"] .badge`); if (i) { i.textContent = n > 99 ? "99+" : n || ""; i.style.display = n ? "" : "none"; } };
    const me = S.me ? S.me.name.toLowerCase() : "";
    set("chat", SB.tab === "chat" ? 0 : SB.chat.filter((m) => m.Time > SB.chatSeen && m.User !== me).length);
    set("notif", SB.tab === "notif" ? 0 : (S.alertEvents || []).filter((e) => e.time > SB.notifSeen).length);
    set("alerts", 0);
    set("news", newsBadge());
  }
  // mo lai khung dang mo lan truoc
  const sideStart = SB.tab;
  SB.tab = null;
  $("side").hidden = true;
  if (sideStart && !isMobile()) setTimeout(() => openSide(sideStart), 1200); // dien thoai: mo app vao thang chart

  // ---- Dien thoai: thanh cong cu ve hien san; bam nut ✏ de an / hien lai (nho lua chon)
  if (local.get("tvw:drawClosed", false)) document.body.classList.add("draw-closed");
  $("drawFab").onclick = (e) => {
    e.stopPropagation();
    local.set("tvw:drawClosed", document.body.classList.toggle("draw-closed"));
  };

  // ---- PWA: cai web thanh app tren man hinh chinh
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; });
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  window.BTF_install = async () => {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    dialog("Cài ForexHub lên điện thoại", ios
      ? `<p>Trên iPhone / iPad (mở bằng <b>Safari</b>):</p><ol style="line-height:1.8"><li>Bấm nút <b>Chia sẻ</b> ⬆ ở thanh dưới của Safari</li><li>Chọn <b>Thêm vào MH chính</b></li><li>Bấm <b>Thêm</b> — biểu tượng ForexHub xuất hiện trên màn hình chính</li></ol>`
      : `<p>Trên Android (Chrome):</p><ol style="line-height:1.8"><li>Bấm nút <b>⋮</b> góc trên bên phải Chrome</li><li>Chọn <b>Cài đặt ứng dụng</b> / <b>Thêm vào màn hình chính</b></li><li>Bấm <b>Cài đặt</b></li></ol>`, "");
  };
  // Lan dau mo tren dien thoai (chua cai app): goi y cai sau 20 giay, chi 1 lan
  if (isMobile() && !standalone() && !local.get("tvw:installHint", false)) setTimeout(() => {
    if ($("guestGate")) return;
    local.set("tvw:installHint", true);
    toast("📲 Cài ForexHub lên màn hình chính để dùng như app — bấm 🌐 góc phải trên → Cài app", "ok");
  }, 20000);
  setTimeout(() => { pollChat(); syncBadges(); }, 2000);

  window.__tvw = { chart, S, draw, rebuildIndicators, parseAlertText }; // de debug tren console
  init();
})();
