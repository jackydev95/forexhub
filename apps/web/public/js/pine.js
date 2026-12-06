// Pine-lite v2: bo chay Pine Script TUNG NEN (giong TradingView).
// Moi nen chay lai toan bo script tu tren xuong; bien "var" giu gia tri qua cac nen,
// moi bien co lich su x[n]; cac ham ta.* tinh tang dan va tach trang thai theo tung cho goi.
// Ho tro: indicator/strategy, var/varip, if/else if/else, for..to..by, while, break/continue,
//   ham tu dinh nghia (=>), tuple, += -= *= /=, request.security (khung khac),
//   strategy.* (gia lap san: position_size, equity, netprofit...), label/line/table, plot/plotshape/hline.
(function () {
  "use strict";

  class PineError extends Error { constructor(msg, line) { super(msg); this.line = line || 0; } }

  // =====================================================================================
  // Tach tu
  // =====================================================================================
  const OPS2 = [":=", "==", "!=", ">=", "<=", "=>", "+=", "-=", "*=", "/=", "%="];
  const OPS1 = "+-*/%()[],=<>?:";
  function tokenize(code) {
    const toks = [];
    let i = 0, line = 1, depth = 0;
    const indentAt = (k) => { let ind = 0; while (k < code.length && (code[k] === " " || code[k] === "\t")) { ind += code[k] === "\t" ? 4 : 1; k++; } return ind; };
    let lineInd = indentAt(0), atStart = true;
    const push = (t, v) => {
      if (t === "nl") { toks.push({ t, v, line }); return; }
      toks.push({ t, v, line, ind: atStart ? lineInd : undefined });
      atStart = false;
    };
    while (i < code.length) {
      const c = code[i];
      if (c === "\n") { line++; i++; if (depth === 0) push("nl"); atStart = true; lineInd = indentAt(i); continue; }
      if (c === " " || c === "\t" || c === "\r" || c === "﻿") { i++; continue; }
      if (c === "/" && code[i + 1] === "/") { while (i < code.length && code[i] !== "\n") i++; continue; }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(code[i + 1]))) {
        let j = i;
        while (j < code.length && /[0-9.]/.test(code[j])) j++;
        if (/[eE]/.test(code[j]) && /[0-9+-]/.test(code[j + 1])) { j += 2; while (/[0-9]/.test(code[j])) j++; }
        push("num", parseFloat(code.slice(i, j))); i = j; continue;
      }
      if (c === '"' || c === "'") {
        let j = i + 1, s = "";
        while (j < code.length && code[j] !== c) {
          if (code[j] === "\\" && j + 1 < code.length) { j++; s += code[j] === "n" ? "\n" : code[j] === "t" ? "\t" : code[j]; }
          else s += code[j];
          j++;
        }
        if (j >= code.length) throw new PineError("Chuỗi chưa đóng dấu nháy", line);
        push("str", s); i = j + 1; continue;
      }
      if (c === "#" && /[0-9a-fA-F]/.test(code[i + 1])) {
        let j = i + 1; while (/[0-9a-fA-F]/.test(code[j])) j++;
        push("str", code.slice(i, j)); i = j; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let j = i;
        while (j < code.length && (/[A-Za-z0-9_]/.test(code[j]) || (code[j] === "." && /[A-Za-z_]/.test(code[j + 1] || "")))) j++;
        push("id", code.slice(i, j)); i = j; continue;
      }
      const two = code.substr(i, 2);
      if (OPS2.includes(two)) { push("op", two); i += 2; continue; }
      if (OPS1.includes(c)) {
        if (c === "(" || c === "[") depth++;
        if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
        push("op", c); i++; continue;
      }
      throw new PineError(`Ký tự không hợp lệ: "${c}"`, line);
    }
    // Bo xuong dong khi dong truoc ket thuc bang toan tu (dong tiep noi)
    const CONT = new Set(["+", "-", "*", "/", "%", "=", ":=", "?", ":", ",", "==", "!=", ">", "<", ">=", "<=", "+=", "-=", "*=", "/="]);
    const out = [];
    for (const t of toks) {
      if (t.t === "nl") {
        const p = out[out.length - 1];
        if (!p || p.t === "nl" || (p.t === "op" && CONT.has(p.v)) || (p.t === "id" && (p.v === "and" || p.v === "or" || p.v === "not"))) continue;
      }
      out.push(t);
    }
    out.push({ t: "eof", line });
    return out;
  }

  // =====================================================================================
  // Phan tich cu phap -> cay lenh
  // =====================================================================================
  let NID = 0;
  const mk = (o) => { o.id = ++NID; return o; };
  const TYPES = new Set(["float", "int", "bool", "color", "string", "series", "simple", "const", "line", "label", "table", "box", "linefill", "polyline", "chart.point"]);

  function parse(code) {
    const T = tokenize(code);
    let p = 0;
    const peek = (o) => T[Math.min(p + (o || 0), T.length - 1)];
    const isOp = (v, o) => { const t = peek(o); return t.t === "op" && t.v === v; };
    const isId = (v, o) => { const t = peek(o); return t.t === "id" && t.v === v; };
    const take = () => T[p++];
    const expect = (v) => { if (!isOp(v)) throw new PineError(`Thiếu "${v}"`, peek().line); return take(); };
    const indOf = (t) => (t.ind !== undefined ? t.ind : 0);
    const lineEnd = () => { if (peek().t !== "nl" && peek().t !== "eof") throw new PineError(`Thừa "${peek().v}" sau câu lệnh`, peek().line); };

    function block(baseInd, line) {
      const out = [];
      for (;;) {
        const save = p;
        while (peek().t === "nl") take();
        const t = peek();
        if (t.t === "eof" || indOf(t) <= baseInd) { p = save; break; }
        out.push(statement());
        lineEnd();
      }
      if (!out.length) throw new PineError("Khối lệnh trống – các dòng bên trong phải thụt lề vào", line);
      return out;
    }
    function ifStmt(baseInd) {
      const it = take();
      const cond = expr();
      if (peek().t !== "nl") throw new PineError("Sau điều kiện if phải xuống dòng", peek().line);
      const body = block(baseInd, it.line);
      let els = null;
      const save = p;
      while (peek().t === "nl") take();
      if (isId("else") && indOf(peek()) === baseInd) {
        take();
        if (isId("if")) els = [ifStmt(baseInd)];
        else {
          if (peek().t !== "nl") throw new PineError("Sau else phải xuống dòng", peek().line);
          els = block(baseInd, it.line);
        }
      } else p = save;
      return mk({ k: "if", cond, body, els, line: it.line });
    }
    function forStmt(baseInd) {
      const ft = take();
      if (peek().t !== "id") throw new PineError("Thiếu biến đếm trong for", ft.line);
      const v = take().v;
      if (isId("in")) throw new PineError('Chưa hỗ trợ "for ... in"', ft.line);
      expect("=");
      const from = expr();
      if (!isId("to")) throw new PineError('Thiếu "to" trong vòng for', ft.line);
      take();
      const to = expr();
      let step = null;
      if (isId("by")) { take(); step = expr(); }
      if (peek().t !== "nl") throw new PineError("Sau for phải xuống dòng", peek().line);
      return mk({ k: "for", v, from, to, step, body: block(baseInd, ft.line), line: ft.line });
    }
    function whileStmt(baseInd) {
      const wt = take();
      const cond = expr();
      if (peek().t !== "nl") throw new PineError("Sau while phải xuống dòng", peek().line);
      return mk({ k: "while", cond, body: block(baseInd, wt.line), line: wt.line });
    }
    function funcDef(baseInd) {
      const nameT = take();
      expect("(");
      const params = [];
      while (!isOp(")")) {
        while (peek().t === "id" && TYPES.has(peek().v) && peek(1).t === "id") take();
        if (peek().t !== "id") throw new PineError("Tham số hàm không hợp lệ", peek().line);
        const pn = take().v;
        let def = null;
        if (isOp("=")) { take(); def = expr(); }
        params.push({ name: pn, def });
        if (isOp(",")) take(); else break;
      }
      expect(")"); expect("=>");
      const body = peek().t === "nl" ? block(baseInd, nameT.line) : [mk({ k: "expr", e: expr(), line: nameT.line })];
      return mk({ k: "func", name: nameT.v, params, body, line: nameT.line });
    }
    function statement() {
      const t = peek();
      const ind = indOf(t);
      if (t.t === "id") {
        if (t.v === "if") return ifStmt(ind);
        if (t.v === "for") return forStmt(ind);
        if (t.v === "while") return whileStmt(ind);
        if (t.v === "switch") throw new PineError('Chưa hỗ trợ "switch". Hãy dùng if / else if', t.line);
        if (t.v === "break") { take(); return mk({ k: "break", line: t.line }); }
        if (t.v === "continue") { take(); return mk({ k: "continue", line: t.line }); }
        if (["method", "export", "import", "type", "enum"].includes(t.v) && peek(1).t === "id") throw new PineError(`Chưa hỗ trợ "${t.v}"`, t.line);
      }
      let isVar = false;
      if (t.t === "id" && (t.v === "var" || t.v === "varip")) { take(); isVar = true; }
      if (peek().t === "id" && ["array", "matrix", "map"].includes(peek().v) && isOp("<", 1)) throw new PineError("Chưa hỗ trợ array/matrix/map", t.line);
      while (peek().t === "id" && TYPES.has(peek().v) && peek(1).t === "id") take();
      // ham tu dinh nghia: ten(a, b) => ...
      if (!isVar && peek().t === "id" && isOp("(", 1)) {
        let d = 0, k = p + 1;
        for (; k < T.length; k++) { if (T[k].t === "op" && T[k].v === "(") d++; if (T[k].t === "op" && T[k].v === ")") { d--; if (!d) break; } }
        if (T[k + 1] && T[k + 1].t === "op" && T[k + 1].v === "=>") return funcDef(ind);
      }
      if (isOp("[")) { // [a, b] = ...
        const save = p;
        take();
        const names = [];
        while (peek().t === "id") { names.push(take().v); if (isOp(",")) take(); else break; }
        if (isOp("]") && (isOp("=", 1) || isOp(":=", 1))) { take(); const op = take().v; return mk({ k: "tassign", names, op, e: expr(), isVar, line: t.line }); }
        p = save;
      }
      if (peek().t === "id" && ["=", ":=", "+=", "-=", "*=", "/=", "%="].some((o) => isOp(o, 1))) {
        const name = take().v, op = take().v;
        return mk({ k: "assign", name, op, e: expr(), isVar, line: t.line });
      }
      return mk({ k: "expr", e: expr(), line: t.line });
    }
    function expr() {
      const c = orE();
      if (isOp("?")) { take(); const a = expr(); expect(":"); const b = expr(); return mk({ k: "tern", c, a, b, line: c.line }); }
      return c;
    }
    function bin(next, ops, isWord) {
      return function () {
        let l = next();
        while ((isWord ? peek().t === "id" : peek().t === "op") && ops.includes(peek().v)) { const t = take(); l = mk({ k: "bin", op: t.v, l, r: next(), line: t.line }); }
        return l;
      };
    }
    const unary = function () {
      if (isOp("-") || isOp("+")) { const t = take(); return mk({ k: "un", op: t.v, e: unary(), line: t.line }); }
      if (isId("not")) { const t = take(); return mk({ k: "un", op: "not", e: unary(), line: t.line }); }
      return postfix();
    };
    const mulE = bin(unary, ["*", "/", "%"]);
    const addE = bin(mulE, ["+", "-"]);
    const cmpE = bin(addE, ["<", ">", "<=", ">="]);
    const eqE = bin(cmpE, ["==", "!="]);
    const andE = bin(eqE, ["and"], true);
    const orE = bin(andE, ["or"], true);
    function postfix() {
      let e = primary();
      for (;;) {
        if (isOp("(") && e.k === "id") {
          const line = peek().line;
          take();
          const args = [], named = {};
          while (!isOp(")")) {
            if (peek().t === "id" && isOp("=", 1)) { const n = take().v; take(); named[n] = expr(); }
            else args.push(expr());
            if (isOp(",")) take(); else break;
          }
          expect(")");
          e = mk({ k: "call", name: e.v, args, named, line });
          continue;
        }
        if (isOp("[")) { const t = take(); const i = expr(); expect("]"); e = mk({ k: "idx", e, i, line: t.line }); continue; }
        return e;
      }
    }
    function primary() {
      const t = take();
      if (t.t === "num") return mk({ k: "num", v: t.v, line: t.line });
      if (t.t === "str") return mk({ k: "str", v: t.v, line: t.line });
      if (t.t === "id") {
        if (t.v === "true") return mk({ k: "num", v: true, line: t.line });
        if (t.v === "false") return mk({ k: "num", v: false, line: t.line });
        if (t.v === "na" && !isOp("(")) return mk({ k: "num", v: null, line: t.line }); // na(x) la ham
        if (t.v === "if" || t.v === "switch") throw new PineError(`Chưa hỗ trợ "${t.v}" dạng biểu thức (x = if ...). Hãy khai báo biến trước rồi gán trong if`, t.line);
        return mk({ k: "id", v: t.v, line: t.line });
      }
      if (t.t === "op" && t.v === "(") { const e = expr(); expect(")"); return e; }
      if (t.t === "op" && t.v === "[") { const items = []; while (!isOp("]")) { items.push(expr()); if (isOp(",")) take(); else break; } expect("]"); return mk({ k: "list", items, line: t.line }); }
      throw new PineError(t.t === "eof" ? "Thiếu biểu thức ở cuối dòng" : `Không hiểu "${t.v === undefined ? t.t : t.v}"`, t.line);
    }

    const stmts = [];
    while (peek().t !== "eof") {
      if (peek().t === "nl") { take(); continue; }
      stmts.push(statement());
      lineEnd();
    }
    return stmts;
  }

  // =====================================================================================
  // Hang so
  // =====================================================================================
  const COLORS = { aqua: "#00bcd4", black: "#363a45", blue: "#2962ff", fuchsia: "#e040fb", gray: "#787b86", green: "#4caf50", lime: "#00e676",
    maroon: "#880e4f", navy: "#311b92", olive: "#808000", orange: "#ff9800", purple: "#9c27b0", red: "#f23645", silver: "#b2b5be", teal: "#089981",
    white: "#ffffff", yellow: "#ffeb3b" };
  const SHAPE = { triangleup: "arrowUp", arrowup: "arrowUp", labelup: "arrowUp", triangledown: "arrowDown", arrowdown: "arrowDown", labeldown: "arrowDown",
    circle: "circle", square: "square", diamond: "square", xcross: "circle", cross: "circle", flag: "square" };
  const STRAT_CONST = { "strategy.long": "long", "strategy.short": "short", "strategy.fixed": "fixed", "strategy.cash": "cash", "strategy.percent_of_equity": "percent_of_equity",
    "strategy.commission.percent": "percent", "strategy.commission.cash_per_order": "cash_per_order", "strategy.commission.cash_per_contract": "cash_per_contract",
    "strategy.direction.all": "all", "strategy.direction.long": "long", "strategy.direction.short": "short", "strategy.oca.none": "none", "strategy.oca.cancel": "cancel", "strategy.oca.reduce": "reduce" };
  const PREFIX_CONST = ["shape.", "location.", "plot.style_", "label.style_", "line.style_", "hline.style_", "position.", "xloc.", "yloc.", "extend.", "text.align_",
    "text.wrap_", "barmerge.", "alert.freq_", "currency.", "size.", "display.", "format.", "scale.", "font.", "order.", "adjustment.", "session.", "settlement_as_close.", "backadjustment."];
  function constant(name) {
    if (name.startsWith("color.")) { const c = COLORS[name.slice(6)]; if (c) return c; }
    if (STRAT_CONST[name] !== undefined) return STRAT_CONST[name];
    for (const pre of PREFIX_CONST) if (name.startsWith(pre)) return name.slice(pre.length);
    if (name === "math.pi") return Math.PI;
    if (name === "math.e") return Math.E;
    if (name === "math.phi") return 1.6180339887;
    if (name.startsWith("dayofweek.")) return { sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6, saturday: 7 }[name.slice(10)];
    return undefined;
  }
  function hexA(c, transp) {
    if (typeof c !== "string") return c;
    const a = Math.max(0, Math.min(1, 1 - (transp || 0) / 100));
    const m = c.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
    if (m) { const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
    const r = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (r) return `rgba(${r[1]},${r[2]},${r[3]},${a})`;
    return c;
  }

  // Khung thoi gian Pine -> ma khung cua server
  const TF_MAP = { "1": "M1", "5": "M5", "15": "M15", "30": "M30", "60": "H1", "240": "H4", "D": "D1", "1D": "D1", "W": "W1", "1W": "W1", "M": "MN1", "1M": "MN1" };
  const TF_SEC = { M1: 60, M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400, W1: 604800, MN1: 2592000 };
  const KEY_TO_PINE = { M1: "1", M5: "5", M15: "15", M30: "30", H1: "60", H4: "240", D1: "D", W1: "W", MN1: "M" };
  const TF_OPTIONS = [["", "Khung chart"], ["1", "1m"], ["5", "5m"], ["15", "15m"], ["30", "30m"], ["60", "1h"], ["240", "4h"], ["D", "D"], ["W", "W"], ["M", "M"]];

  // =====================================================================================
  // Phan tich tinh: input, plot, hline, khai bao indicator/strategy
  // =====================================================================================
  const INPUT_FNS = ["input", "input.int", "input.float", "input.bool", "input.source", "input.string", "input.color", "input.price", "input.time", "input.timeframe", "input.symbol", "input.session", "input.text_area"];
  const PLOT_FNS = ["plot", "plotshape", "plotchar", "plotarrow"];
  const SOURCES = ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4", "volume"];

  function literal(n) {
    if (!n) return undefined;
    if (n.k === "num" || n.k === "str") return n.v;
    if (n.k === "un" && n.op === "-" && n.e.k === "num") return -n.e.v;
    if (n.k === "id") { const c = constant(n.v); return c !== undefined ? c : n.v; }
    if (n.k === "call" && n.name === "color.new") return hexA(literal(n.args[0]), literal(n.args[1]));
    if (n.k === "call" && n.name === "timestamp") return tsParse(n.args.map(literal));
    return undefined;
  }
  function tsParse(a) {
    if (a.length === 1 && typeof a[0] === "string") {
      const m = a[0].match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
      if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
      const d = Date.parse(a[0]); return isNaN(d) ? null : d;
    }
    const nums = a.filter((x) => typeof x === "number");
    if (nums.length >= 3) return Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3] || 0, nums[4] || 0, nums[5] || 0);
    return null;
  }

  function compile(code) {
    const prog = parse(code);
    const meta = { name: "Script", short: "Script", overlay: false };
    const inputs = [], plots = [], levels = [], warnings = [], funcs = {}, needTfs = new Set();

    const walk = (n, fn) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach((x) => walk(x, fn)); return; }
      fn(n);
      ["e", "l", "r", "c", "a", "b", "i", "cond", "from", "to", "step"].forEach((k) => walk(n[k], fn));
      ["args", "items", "body", "els"].forEach((k) => walk(n[k], fn));
      if (n.named) Object.values(n.named).forEach((x) => walk(x, fn));
      if (n.params) n.params.forEach((x) => walk(x.def, fn));
    };

    prog.forEach((s) => {
      if (s.k === "func") funcs[s.name] = s;
      if (s.k === "expr" && s.e.k === "call" && ["indicator", "study", "strategy"].includes(s.e.name)) {
        const c = s.e;
        meta.name = String(literal(c.named.title || c.args[0]) || "Script");
        meta.short = String(literal(c.named.shorttitle || c.args[1]) || meta.name);
        meta.overlay = literal(c.named.overlay || c.args[2]) === true;
        const ml = literal(c.named.max_labels_count), mln = literal(c.named.max_lines_count);
        meta.maxLabels = typeof ml === "number" ? ml : 50; meta.maxLines = typeof mln === "number" ? mln : 50;
        if (c.name === "strategy") {
          const L = (k, d) => { const v = literal(c.named[k]); return v === undefined || v === null ? d : v; };
          meta.strategy = { capital: Number(L("initial_capital", 1000000)) || 1000000, qtyType: String(L("default_qty_type", "fixed")),
            qtyVal: Number(L("default_qty_value", 1)) || 1, commType: String(L("commission_type", "percent")), commission: Number(L("commission_value", 0)) || 0,
            pyramiding: Math.max(1, Number(L("pyramiding", 1)) || 1), onClose: L("process_orders_on_close", false) === true };
        }
      }
    });

    walk(prog, (n) => {
      if (n.k !== "call") return;
      if (INPUT_FNS.includes(n.name)) {
        const key = "in" + inputs.length;
        n.inputKey = key;
        const defN = n.named.defval || n.args[0];
        let def = literal(defN);
        const title = literal(n.named.title || n.args[1]) || key;
        let type = { "input.int": "int", "input.float": "float", "input.price": "float", "input.source": "source", "input.bool": "bool", "input.string": "string",
          "input.color": "color", "input.time": "time", "input.timeframe": "timeframe", "input.symbol": "string", "input.session": "string", "input.text_area": "string" }[n.name] || null;
        if (!type) type = typeof def === "boolean" ? "bool" : typeof def === "number" ? (Number.isInteger(def) ? "int" : "float") : SOURCES.includes(def) ? "source" : "string";
        const inp = { key, label: String(title), type, def, node: n };
        if (type === "bool") { inp.type = "select"; inp.options = [["true", "Có"], ["false", "Không"]]; inp.def = def ? "true" : "false"; }
        else if (type === "string") {
          const opts = n.named.options && n.named.options.k === "list" ? n.named.options.items.map(literal) : null;
          if (opts) { inp.type = "select"; inp.options = opts.map((o) => [String(o), String(o)]); } else inp.type = "skip";
        } else if (type === "timeframe") { inp.type = "select"; inp.options = TF_OPTIONS; inp.def = def == null ? "" : String(def); }
        else if (type === "color" || type === "time") inp.type = "skip";
        else if (type === "source" && !SOURCES.includes(def)) inp.def = "close";
        else if ((type === "int" || type === "float") && typeof def !== "number") inp.type = "skip";
        const mv = literal(n.named.minval);
        if (typeof mv === "number") inp.min = mv;
        inp.group = literal(n.named.group);
        inputs.push(inp);
      }
      if (n.name === "request.security") {
        const tf = n.named.timeframe || n.args[1];
        const lit = literal(tf);
        if (typeof lit === "string" && TF_MAP[lit]) needTfs.add(TF_MAP[lit]);
        n.secTfNode = tf;
      }
      if (n.name === "hline") { const v = literal(n.named.price || n.args[0]); if (typeof v === "number") levels.push(v); }
      if (["bgcolor", "fill", "barcolor"].includes(n.name)) warnings.push(`"${n.name}" chưa hỗ trợ, đã bỏ qua`);
      if (n.name.startsWith("box.")) throw new PineError(`Chưa hỗ trợ "${n.name}"`, n.line);
      if (n.name.startsWith("array.") || n.name.startsWith("matrix.") || n.name.startsWith("map.")) throw new PineError(`Chưa hỗ trợ "${n.name}"`, n.line);
    });
    // input.timeframe -> khung can tai truoc
    inputs.forEach((inp) => { if (inp.options === TF_OPTIONS && TF_MAP[inp.def]) needTfs.add(TF_MAP[inp.def]); });

    // plot chi o cap ngoai cung (giong Pine)
    prog.forEach((s) => {
      if (s.k !== "expr" || s.e.k !== "call" || !PLOT_FNS.includes(s.e.name)) return;
      const c = s.e, nm = c.name, key = "p" + plots.length;
      c.plotKey = key;
      const col = c.named.color || (nm === "plot" ? c.args[2] : null);
      const lit = literal(col);
      const style = String(literal(c.named.style) || "line");
      plots.push({
        key, fn: nm, name: String(literal(c.named.title || c.args[1]) || (nm === "plot" ? "Plot " + (plots.length + 1) : "Shape")),
        color: typeof lit === "string" ? lit : "#2962ff", dynColor: !!col && typeof lit !== "string",
        width: Number(literal(c.named.linewidth)) || 1, offset: Number(literal(c.named.offset)) || 0,
        style: nm !== "plot" ? "shape" : style.includes("histogram") || style.includes("columns") ? "hist" : style.includes("circles") || style.includes("cross") ? "dots"
          : style.includes("step") ? "step" : "line"
      });
    });
    walk(prog, (n) => { if (n.k === "call" && PLOT_FNS.includes(n.name) && !n.plotKey) throw new PineError(`"${n.name}" chỉ được dùng ở đầu dòng, ngoài mọi khối if/for/hàm (giống Pine)`, n.line); });
    if (meta.strategy) { let has = false; walk(prog, (n) => { if (n.k === "call" && (n.name === "strategy.entry" || n.name === "strategy.order")) has = true; }); if (!has) throw new PineError("Strategy chưa có lệnh strategy.entry(...) nào", 1); }
    if (!plots.length && !levels.length && !meta.strategy) {
      let draws = false; walk(prog, (n) => { if (n.k === "call" && /^(label|line|table)\.new$/.test(n.name)) draws = true; });
      if (!draws) throw new PineError("Script chưa có plot() nào để vẽ", 1);
    }
    const an = { prog, meta, inputs, plots, levels, funcs, needTfs: [...needTfs] };
    return {
      meta, inputs: inputs.map((i) => { const o = Object.assign({}, i); delete o.node; return o; }), plots, levels, warnings, needTfs: an.needTfs,
      run: (bars, params, ctx) => runProgram(an, bars, params || {}, ctx || {})
    };
  }

  // =====================================================================================
  // Bo chay
  // =====================================================================================
  class Flow { constructor(kind) { this.kind = kind; } }
  function Scope(parent, path) { this.parent = parent; this.path = path; this.vars = new Map(); }
  Scope.prototype.find = function (n) { let s = this; while (s) { const v = s.vars.get(n); if (v) return v; s = s.parent; } return null; };

  const num = (x) => (x === null || x === undefined ? null : x === true ? 1 : x === false ? 0 : typeof x === "number" ? (isFinite(x) ? x : null) : null);
  const truthy = (v) => v !== null && v !== undefined && v !== false && v !== 0 && !(typeof v === "number" && isNaN(v));
  function fmtNum(v, f, mintick) {
    if (v === null || v === undefined) return "NaN";
    if (typeof v !== "number") return String(v);
    if (f === "mintick") { const d = Math.max(0, Math.round(-Math.log10(mintick || 0.01))); return v.toFixed(d); }
    if (f === "percent") return (v * 100).toFixed(2) + "%";
    if (typeof f === "string" && /[#0]/.test(f)) {
      const dot = f.indexOf(".");
      if (dot < 0) return String(Math.round(v));
      const dec = f.slice(dot + 1), req = (dec.match(/0/g) || []).length, opt = dec.length;
      let s = v.toFixed(opt);
      if (opt > req) s = s.replace(new RegExp(`0{1,${opt - req}}$`), "").replace(/\.$/, "");
      return s;
    }
    return String(Math.round(v * 1e8) / 1e8);
  }

  function createRuntime(an, bars, params, ctx, outer) {
    const N = bars.length;
    const R = { bar: 0 };
    const sites = new Map(), slots = new Map(), varSlots = [];
    const gscope = new Scope(null, "g");
    const mintick = ctx.mintick || 0.01;
    const tfSec = TF_SEC[ctx.tfKey] || ctx.tfSec || (N > 1 ? bars[1].time - bars[0].time : 60);
    const secCache = new Map();
    R.gscope = gscope;

    // ---- o nho cho moi lan goi ham ta.* (tach theo cho goi + duong goi ham)
    function site(n, scope) {
      const key = scope.path + ":" + n.id;
      let s = sites.get(key);
      if (!s) { s = { vals: [], curBar: -1, st: null, stc: null }; sites.set(key, s); }
      return s;
    }
    function push(s, v) {
      if (s.curBar !== R.bar) { s.curBar = R.bar; s.vals.push(v); s.stc = s.st; }
      else s.vals[s.vals.length - 1] = v;
    }
    const win = (s, len) => (s.vals.length >= len ? s.vals.slice(s.vals.length - len) : null);
    const okWin = (w) => w && w.every((x) => x !== null && x !== undefined);

    // ---- bien
    function getSlot(key, isVar) {
      let s = slots.get(key);
      if (!s) { s = { hist: new Array(N), cur: null, isVar, inited: false }; slots.set(key, s); if (isVar) varSlots.push(s); }
      return s;
    }
    function setSlot(s, v) { s.cur = v === undefined ? null : v; s.hist[R.bar] = s.cur; }
    R.beginBar = (i) => { R.bar = i; for (const s of varSlots) if (s.inited) s.hist[i] = s.cur; };

    // ---- buoc EMA/RMA dung chung
    function emaStep(st, v, len, alpha) {
      st = st ? Object.assign({}, st) : { v: null, cnt: 0, sum: 0 };
      if (v === null || v === undefined) return st;
      if (st.v === null) { st.sum += v; st.cnt++; if (st.cnt >= len) st.v = st.sum / len; }
      else st.v = alpha * v + (1 - alpha) * st.v;
      return st;
    }
    const trNow = (i) => { const b = bars[i]; if (i === 0) return b.high - b.low; const pc = bars[i - 1].close; return Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); };
    const intLen = (v, d) => { const x = num(v); return x === null ? d : Math.max(1, Math.round(x)); };

    // ---- ham dung san
    const TA = {
      "ta.sma": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, num(a(0, "source"))); const w = win(s, len); return okWin(w) ? w.reduce((x, y) => x + y, 0) / len : null; },
      "ta.ema": (s, a) => { const len = intLen(a(1, "length"), 1); const v = num(a(0, "source")); push(s, v); s.st = emaStep(s.stc, v, len, 2 / (len + 1)); return s.st.v; },
      "ta.rma": (s, a) => { const len = intLen(a(1, "length"), 1); const v = num(a(0, "source")); push(s, v); s.st = emaStep(s.stc, v, len, 1 / len); return s.st.v; },
      "ta.wma": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; let t = 0; w.forEach((x, k) => (t += x * (k + 1))); return t / (len * (len + 1) / 2); },
      "ta.vwma": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, [num(a(0, "source")), bars[R.bar].volume]); const w = win(s, len); if (!w || w.some((x) => x[0] === null)) return null; const pv = w.reduce((t, x) => t + x[0] * x[1], 0), vv = w.reduce((t, x) => t + x[1], 0); return vv ? pv / vv : null; },
      "ta.hma": (s, a) => {
        const n = intLen(a(1, "length"), 1), h = Math.max(1, Math.floor(n / 2)), q = Math.max(1, Math.round(Math.sqrt(n)));
        push(s, num(a(0, "source")));
        const wm = (arr, len, end) => { if (end - len + 1 < 0) return null; let t = 0; for (let k = 0; k < len; k++) { const x = arr[end - len + 1 + k]; if (x === null) return null; t += x * (k + 1); } return t / (len * (len + 1) / 2); };
        const v = s.vals, L = v.length; if (L < n + q - 1) return null;
        const d = []; for (let j = L - q; j < L; j++) { const x = wm(v, h, j), y = wm(v, n, j); if (x === null || y === null) return null; d.push(2 * x - y); }
        return wm(d, q, q - 1);
      },
      "ta.rsi": (s, a) => {
        const len = intLen(a(1, "length"), 14), v = num(a(0, "source")); push(s, v);
        const st = s.stc ? Object.assign({}, s.stc) : { prev: null, up: null, dn: null, cnt: 0, su: 0, sd: 0 };
        let out = null;
        if (v !== null) {
          if (st.prev !== null) {
            const d = v - st.prev, u = Math.max(d, 0), w = Math.max(-d, 0);
            if (st.up === null) { st.su += u; st.sd += w; st.cnt++; if (st.cnt >= len) { st.up = st.su / len; st.dn = st.sd / len; } }
            else { st.up = (st.up * (len - 1) + u) / len; st.dn = (st.dn * (len - 1) + w) / len; }
          }
          st.prev = v;
          if (st.up !== null) out = st.dn === 0 ? 100 : st.up === 0 ? 0 : 100 - 100 / (1 + st.up / st.dn);
        }
        s.st = st; return out;
      },
      "ta.tr": (s) => { push(s, 0); return trNow(R.bar); },
      "ta.atr": (s, a) => { const len = intLen(a(0, "length"), 14); const v = trNow(R.bar); push(s, v); s.st = emaStep(s.stc, v, len, 1 / len); return s.st.v; },
      "ta.stdev": (s, a) => { const len = intLen(a(1, "length"), 20); push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; const m = w.reduce((x, y) => x + y, 0) / len; return Math.sqrt(w.reduce((t, x) => t + (x - m) * (x - m), 0) / len); },
      "ta.variance": (s, a) => { const r = TA["ta.stdev"](s, a); return r === null ? null : r * r; },
      "ta.highest": (s, a) => { const one = a(1, "length") === undefined; const len = intLen(one ? a(0, "length") : a(1, "length"), 1); push(s, one ? bars[R.bar].high : num(a(0, "source"))); const w = win(s, len); return okWin(w) ? Math.max(...w) : null; },
      "ta.lowest": (s, a) => { const one = a(1, "length") === undefined; const len = intLen(one ? a(0, "length") : a(1, "length"), 1); push(s, one ? bars[R.bar].low : num(a(0, "source"))); const w = win(s, len); return okWin(w) ? Math.min(...w) : null; },
      "ta.highestbars": (s, a) => { const one = a(1, "length") === undefined; const len = intLen(one ? a(0, "length") : a(1, "length"), 1); push(s, one ? bars[R.bar].high : num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; let k = 0; w.forEach((x, j) => { if (x >= w[k]) k = j; }); return k - (len - 1); },
      "ta.lowestbars": (s, a) => { const one = a(1, "length") === undefined; const len = intLen(one ? a(0, "length") : a(1, "length"), 1); push(s, one ? bars[R.bar].low : num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; let k = 0; w.forEach((x, j) => { if (x <= w[k]) k = j; }); return k - (len - 1); },
      "ta.change": (s, a) => { const len = a(1, "length") === undefined ? 1 : intLen(a(1, "length"), 1); const v = num(a(0, "source")); push(s, v); const L = s.vals.length; return L > len && v !== null && s.vals[L - 1 - len] !== null ? v - s.vals[L - 1 - len] : null; },
      "ta.mom": (s, a) => TA["ta.change"](s, a),
      "ta.roc": (s, a) => { const len = intLen(a(1, "length"), 9); const v = num(a(0, "source")); push(s, v); const L = s.vals.length, o = L > len ? s.vals[L - 1 - len] : null; return v !== null && o ? 100 * (v - o) / o : null; },
      "ta.cum": (s, a) => { const v = num(a(0, "source")); push(s, v); s.st = (s.stc || 0) + (v || 0); return s.st; },
      "ta.crossover": (s, a) => { push(s, [num(a(0, "source1")), num(a(1, "source2"))]); const L = s.vals.length; if (L < 2) return false; const [x, y] = s.vals[L - 1], [px, py] = s.vals[L - 2]; return x !== null && y !== null && px !== null && py !== null && x > y && px <= py; },
      "ta.crossunder": (s, a) => { push(s, [num(a(0, "source1")), num(a(1, "source2"))]); const L = s.vals.length; if (L < 2) return false; const [x, y] = s.vals[L - 1], [px, py] = s.vals[L - 2]; return x !== null && y !== null && px !== null && py !== null && x < y && px >= py; },
      "ta.cross": (s, a) => { push(s, [num(a(0, "source1")), num(a(1, "source2"))]); const L = s.vals.length; if (L < 2) return false; const [x, y] = s.vals[L - 1], [px, py] = s.vals[L - 2]; return x !== null && y !== null && px !== null && py !== null && ((x > y && px <= py) || (x < y && px >= py)); },
      "ta.barssince": (s, a) => { const c = truthy(a(0, "condition")); push(s, c); const p = s.stc; s.st = c ? 0 : p === null || p === undefined ? null : p + 1; return s.st; },
      "ta.valuewhen": (s, a) => { const c = truthy(a(0, "condition")), v = a(1, "source"), occ = intLen(a(2, "occurrence"), 0) || 0; push(s, c); const h = (s.stc || []).slice(); if (c) h.push(v); s.st = h.length > 200 ? h.slice(-200) : h; return h.length > occ ? h[h.length - 1 - occ] : null; },
      "ta.pivothigh": (s, a) => { const three = a(2, "rightbars") !== undefined; const src = three ? num(a(0, "source")) : bars[R.bar].high; const l = intLen(three ? a(1, "leftbars") : a(0, "leftbars"), 5), r = intLen(three ? a(2, "rightbars") : a(1, "rightbars"), 5); push(s, src); const w = win(s, l + r + 1); if (!okWin(w)) return null; const c = w[l]; for (let j = 0; j < w.length; j++) if (j !== l && (j < l ? w[j] >= c : w[j] > c)) return null; return c; },
      "ta.pivotlow": (s, a) => { const three = a(2, "rightbars") !== undefined; const src = three ? num(a(0, "source")) : bars[R.bar].low; const l = intLen(three ? a(1, "leftbars") : a(0, "leftbars"), 5), r = intLen(three ? a(2, "rightbars") : a(1, "rightbars"), 5); push(s, src); const w = win(s, l + r + 1); if (!okWin(w)) return null; const c = w[l]; for (let j = 0; j < w.length; j++) if (j !== l && (j < l ? w[j] <= c : w[j] < c)) return null; return c; },
      "ta.rising": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, num(a(0, "source"))); const w = win(s, len + 1); if (!okWin(w)) return false; for (let j = 1; j < w.length; j++) if (!(w[j] > w[j - 1])) return false; return true; },
      "ta.falling": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, num(a(0, "source"))); const w = win(s, len + 1); if (!okWin(w)) return false; for (let j = 1; j < w.length; j++) if (!(w[j] < w[j - 1])) return false; return true; },
      "ta.percentrank": (s, a) => { const len = intLen(a(1, "length"), 20); const v = num(a(0, "source")); push(s, v); const w = win(s, len + 1); if (!okWin(w)) return null; let c = 0; for (let j = 0; j < len; j++) if (w[j] <= v) c++; return c / len * 100; },
      "ta.median": (s, a) => { const len = intLen(a(1, "length"), 3); push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; const o = w.slice().sort((x, y) => x - y); return len % 2 ? o[(len - 1) / 2] : (o[len / 2 - 1] + o[len / 2]) / 2; },
      "ta.dev": (s, a) => { const len = intLen(a(1, "length"), 20); push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; const m = w.reduce((x, y) => x + y, 0) / len; return w.reduce((t, x) => t + Math.abs(x - m), 0) / len; },
      "ta.cci": (s, a) => { const len = intLen(a(1, "length"), 20); const v = num(a(0, "source")); push(s, v); const w = win(s, len); if (!okWin(w)) return null; const m = w.reduce((x, y) => x + y, 0) / len, d = w.reduce((t, x) => t + Math.abs(x - m), 0) / len; return d ? (v - m) / (0.015 * d) : null; },
      "ta.linreg": (s, a) => { const len = intLen(a(1, "length"), 14), off = num(a(2, "offset")) || 0; push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return null; let sx = 0, sy = 0, sxy = 0, sxx = 0; w.forEach((y, x) => { sx += x; sy += y; sxy += x * y; sxx += x * x; }); const den = len * sxx - sx * sx, sl = den ? (len * sxy - sx * sy) / den : 0, ic = (sy - sl * sx) / len; return ic + sl * (len - 1 - off); },
      "ta.correlation": (s, a) => { const len = intLen(a(2, "length"), 20); push(s, [num(a(0, "source1")), num(a(1, "source2"))]); const w = win(s, len); if (!w || w.some((p) => p[0] === null || p[1] === null)) return null; const ma = w.reduce((t, p) => t + p[0], 0) / len, mb = w.reduce((t, p) => t + p[1], 0) / len; let c = 0, va = 0, vb = 0; w.forEach((p) => { c += (p[0] - ma) * (p[1] - mb); va += (p[0] - ma) ** 2; vb += (p[1] - mb) ** 2; }); return va && vb ? c / Math.sqrt(va * vb) : 0; },
      "ta.stoch": (s, a) => { const len = intLen(a(3, "length"), 14); push(s, [num(a(0, "source")), num(a(1, "high")), num(a(2, "low"))]); const w = win(s, len); if (!w || w.some((p) => p.some((x) => x === null))) return null; const hh = Math.max(...w.map((p) => p[1])), ll = Math.min(...w.map((p) => p[2])); return hh === ll ? 0 : 100 * (w[len - 1][0] - ll) / (hh - ll); },
      "ta.swma": (s, a) => { push(s, num(a(0, "source"))); const w = win(s, 4); return okWin(w) ? (w[0] + 2 * w[1] + 2 * w[2] + w[3]) / 6 : null; },
      "ta.vwap": (s, a) => { const v = a(0, "source") === undefined ? (bars[R.bar].high + bars[R.bar].low + bars[R.bar].close) / 3 : num(a(0, "source")); push(s, v); const day = Math.floor(bars[R.bar].time / 86400); const st = s.stc && s.stc.day === day ? Object.assign({}, s.stc) : { day, pv: 0, vv: 0 }; st.pv += (v || 0) * bars[R.bar].volume; st.vv += bars[R.bar].volume; s.st = st; return st.vv ? st.pv / st.vv : v; },
      "ta.obv": (s) => { const i = R.bar; push(s, 0); const d = i ? Math.sign(bars[i].close - bars[i - 1].close) : 0; s.st = (s.stc || 0) + d * bars[i].volume; return s.st; },
      "ta.mfi": (s, a) => { const len = intLen(a(1, "length"), 14); const tp = num(a(0, "source")); push(s, [tp, bars[R.bar].volume]); const w = win(s, len + 1); if (!w || w.some((p) => p[0] === null)) return null; let pos = 0, neg = 0; for (let j = 1; j < w.length; j++) { const f = w[j][0] * w[j][1]; if (w[j][0] > w[j - 1][0]) pos += f; else if (w[j][0] < w[j - 1][0]) neg += f; } return neg === 0 ? 100 : 100 - 100 / (1 + pos / neg); },
      "math.sum": (s, a) => { const len = intLen(a(1, "length"), 1); push(s, num(a(0, "source"))); const w = win(s, len); return okWin(w) ? w.reduce((x, y) => x + y, 0) : null; },
      "fixnan": (s, a) => { const v = a(0, "source"); push(s, v); s.st = v === null || v === undefined ? s.stc : v; return s.st === undefined ? null : s.st; },
      "ta.macd": (s, a) => { const v = num(a(0, "source")), f = intLen(a(1, "fastlen"), 12), sl = intLen(a(2, "slowlen"), 26), sg = intLen(a(3, "siglen"), 9); push(s, v); const c = s.stc || {}; const fe = emaStep(c.f, v, f, 2 / (f + 1)), se = emaStep(c.s, v, sl, 2 / (sl + 1)); const m = fe.v !== null && se.v !== null ? fe.v - se.v : null; const ge = emaStep(c.g, m, sg, 2 / (sg + 1)); s.st = { f: fe, s: se, g: ge }; return { tuple: [m, ge.v, m !== null && ge.v !== null ? m - ge.v : null] }; },
      "ta.bb": (s, a) => { const len = intLen(a(1, "length"), 20), mult = num(a(2, "mult")) || 2; push(s, num(a(0, "source"))); const w = win(s, len); if (!okWin(w)) return { tuple: [null, null, null] }; const m = w.reduce((x, y) => x + y, 0) / len, d = Math.sqrt(w.reduce((t, x) => t + (x - m) ** 2, 0) / len); return { tuple: [m, m + mult * d, m - mult * d] }; },
      "ta.kc": (s, a) => { const v = num(a(0, "source")), len = intLen(a(1, "length"), 20), mult = num(a(2, "mult")) || 1.5; push(s, v); const c = s.stc || {}; const e = emaStep(c.e, v, len, 2 / (len + 1)), r = emaStep(c.r, trNow(R.bar), len, 2 / (len + 1)); s.st = { e, r }; return e.v === null || r.v === null ? { tuple: [null, null, null] } : { tuple: [e.v, e.v + mult * r.v, e.v - mult * r.v] }; },
      "ta.supertrend": (s, a) => {
        const factor = num(a(0, "factor")) || 3, p = intLen(a(1, "atrPeriod"), 10), i = R.bar, b = bars[i];
        push(s, 0);
        const c = s.stc ? Object.assign({}, s.stc) : { atr: null, lower: null, upper: null, st: null, prevAtrNa: true };
        const atrSt = emaStep(c.atr, trNow(i), p, 1 / p), atr = atrSt.v;
        if (atr === null) { s.st = Object.assign(c, { atr: atrSt }); return { tuple: [null, null] }; }
        const src = (b.high + b.low) / 2, pc = i ? bars[i - 1].close : b.close;
        let up = src + factor * atr, lo = src - factor * atr;
        const pl = c.lower === null ? 0 : c.lower, pu = c.upper === null ? 0 : c.upper;
        lo = lo > pl || pc < pl ? lo : pl; up = up < pu || pc > pu ? up : pu;
        let dir;
        if (c.prevAtrNa) dir = 1; else if (c.st === pu) dir = b.close > up ? -1 : 1; else dir = b.close < lo ? 1 : -1;
        const st = dir === -1 ? lo : up;
        s.st = { atr: atrSt, lower: lo, upper: up, st, prevAtrNa: false };
        return { tuple: [st, dir] };
      },
      "ta.dmi": (s, a) => {
        const dl = intLen(a(0, "diLength"), 14), al = intLen(a(1, "adxSmoothing"), 14), i = R.bar;
        push(s, 0);
        const c = s.stc || {};
        const up = i ? bars[i].high - bars[i - 1].high : 0, dn = i ? bars[i - 1].low - bars[i].low : 0;
        const pdm = up > dn && up > 0 ? up : 0, mdm = dn > up && dn > 0 ? dn : 0;
        const t = emaStep(c.t, trNow(i), dl, 1 / dl), p = emaStep(c.p, pdm, dl, 1 / dl), m = emaStep(c.m, mdm, dl, 1 / dl);
        let plus = null, minus = null, dx = null;
        if (t.v) { plus = 100 * p.v / t.v; minus = 100 * m.v / t.v; dx = plus + minus ? 100 * Math.abs(plus - minus) / (plus + minus) : 0; }
        const ad = emaStep(c.a, dx, al, 1 / al);
        s.st = { t, p, m, a: ad };
        return { tuple: [plus, minus, ad.v] };
      },
      "ta.sar": (s, a) => {
        const start = num(a(0, "start")) || 0.02, inc = num(a(1, "inc")) || 0.02, mx = num(a(2, "max")) || 0.2, i = R.bar, b = bars[i];
        push(s, 0);
        let c = s.stc ? Object.assign({}, s.stc) : null;
        if (i === 0 || !c) { s.st = { init: true }; return null; }
        if (c.init) { const up = b.close >= bars[i - 1].close; c = { up, af: start, ep: up ? bars[i - 1].high : bars[i - 1].low, sar: up ? bars[i - 1].low : bars[i - 1].high }; }
        let sar = c.sar + c.af * (c.ep - c.sar);
        if (c.up) { sar = Math.min(sar, bars[i - 1].low, i > 1 ? bars[i - 2].low : bars[i - 1].low); if (b.low < sar) { c.up = false; sar = c.ep; c.ep = b.low; c.af = start; } else if (b.high > c.ep) { c.ep = b.high; c.af = Math.min(c.af + inc, mx); } }
        else { sar = Math.max(sar, bars[i - 1].high, i > 1 ? bars[i - 2].high : bars[i - 1].high); if (b.high > sar) { c.up = true; sar = c.ep; c.ep = b.high; c.af = start; } else if (b.low < c.ep) { c.ep = b.low; c.af = Math.min(c.af + inc, mx); } }
        c.sar = sar; s.st = c; return sar;
      }
    };
    // ten cu (Pine v4) khong co tien to
    ["sma", "ema", "rma", "wma", "vwma", "hma", "rsi", "atr", "stdev", "highest", "lowest", "change", "mom", "roc", "cum", "linreg", "crossover", "crossunder", "cross",
     "macd", "bb", "stoch", "cci", "barssince", "valuewhen", "pivothigh", "pivotlow", "rising", "falling", "tr", "vwap", "sar", "supertrend", "dmi", "swma", "median", "dev", "percentrank", "correlation", "highestbars", "lowestbars"]
      .forEach((n) => { if (!TA[n]) TA[n] = TA["ta." + n]; });
    TA["sum"] = TA["math.sum"];

    // ---- dinh danh dung san
    function builtin(name) {
      const i = R.bar, b = bars[i];
      switch (name) {
        case "open": return b.open; case "high": return b.high; case "low": return b.low; case "close": return b.close; case "volume": return b.volume;
        case "hl2": return (b.high + b.low) / 2; case "hlc3": return (b.high + b.low + b.close) / 3; case "ohlc4": return (b.open + b.high + b.low + b.close) / 4;
        case "hlcc4": return (b.high + b.low + 2 * b.close) / 4;
        case "bar_index": return i; case "last_bar_index": return N - 1;
        case "time": case "time_tradingday": return b.time * 1000; case "time_close": return (b.time + tfSec) * 1000; case "timenow": return Date.now();
        case "year": return new Date(b.time * 1000).getUTCFullYear(); case "month": return new Date(b.time * 1000).getUTCMonth() + 1;
        case "dayofmonth": return new Date(b.time * 1000).getUTCDate(); case "dayofweek": return new Date(b.time * 1000).getUTCDay() + 1;
        case "hour": return new Date(b.time * 1000).getUTCHours(); case "minute": return new Date(b.time * 1000).getUTCMinutes(); case "second": return 0;
        case "weekofyear": { const d = new Date(b.time * 1000), s = Date.UTC(d.getUTCFullYear(), 0, 1); return Math.ceil(((b.time * 1000 - s) / 86400000 + new Date(s).getUTCDay() + 1) / 7); }
        case "barstate.isfirst": return i === 0; case "barstate.islast": return i === N - 1; case "barstate.isconfirmed": return i < N - 1 || !!ctx.lastClosed;
        case "barstate.ishistory": return i < N - 1; case "barstate.isrealtime": return i === N - 1; case "barstate.isnew": return true;
        case "barstate.islastconfirmedhistory": return i === N - 2;
        case "syminfo.tickerid": case "syminfo.ticker": case "syminfo.root": return ctx.symbol || "";
        case "syminfo.mintick": return mintick; case "syminfo.pointvalue": return 1; case "syminfo.currency": return "USD"; case "syminfo.description": return ctx.symbol || "";
        case "syminfo.type": return "cfd"; case "syminfo.timezone": return "Etc/UTC";
        case "timeframe.period": return KEY_TO_PINE[ctx.tfKey] || "15"; case "timeframe.multiplier": return { M1: 1, M5: 5, M15: 15, M30: 30, H1: 60, H4: 240, D1: 1, W1: 1, MN1: 1 }[ctx.tfKey] || 1;
        case "timeframe.isintraday": case "timeframe.isminutes": return tfSec < 86400; case "timeframe.isdaily": return tfSec === 86400;
        case "timeframe.isweekly": return tfSec === 604800; case "timeframe.ismonthly": return tfSec > 604800; case "timeframe.isseconds": case "timeframe.isticks": return false;
        case "timeframe.isdwm": return tfSec >= 86400; case "timeframe.in_seconds": return tfSec;
      }
      return undefined;
    }
    const SERIES_FIELDS = { open: "open", high: "high", low: "low", close: "close", volume: "volume" };
    function builtinAt(name, k) {
      const j = R.bar - k;
      if (j < 0) return null;
      const save = R.bar; R.bar = j;
      try { return builtin(name); } finally { R.bar = save; }
    }

    // ---- danh gia bieu thuc
    function ev(n, scope) {
      switch (n.k) {
        case "num": case "str": return n.v;
        case "list": return { tuple: n.items.map((x) => ev(x, scope)) };
        case "id": return ident(n, scope);
        case "un": {
          const v = ev(n.e, scope);
          if (n.op === "-") { const x = num(v); return x === null ? null : -x; }
          if (n.op === "not") return !truthy(v);
          return v;
        }
        case "bin": return binop(n, scope);
        case "tern": return truthy(ev(n.c, scope)) ? ev(n.a, scope) : ev(n.b, scope);
        case "idx": return history(n, scope);
        case "call": return call(n, scope);
      }
      throw new PineError("Biểu thức không hợp lệ", n.line);
    }
    function binop(n, scope) {
      const op = n.op;
      if (op === "and") return truthy(ev(n.l, scope)) && truthy(ev(n.r, scope));
      if (op === "or") return truthy(ev(n.l, scope)) || truthy(ev(n.r, scope));
      const a = ev(n.l, scope), b = ev(n.r, scope);
      return applyOp(op, a, b);
    }
    function applyOp(op, a, b) {
      if (op === "+" && (typeof a === "string" || typeof b === "string")) return (a === null || a === undefined ? "" : String(a)) + (b === null || b === undefined ? "" : String(b));
      if (op === "==" || op === "!=") {
        let eq;
        if (a === null || a === undefined || b === null || b === undefined) return false;
        if (typeof a === "string" || typeof b === "string") eq = a === b;
        else if (typeof a === "object" || typeof b === "object") eq = a === b;
        else eq = num(a) === num(b);
        return op === "==" ? eq : !eq;
      }
      const x = num(a), y = num(b);
      if (x === null || y === null) return op === "+" || op === "-" || op === "*" || op === "/" || op === "%" ? null : false;
      switch (op) {
        case "+": return x + y; case "-": return x - y; case "*": return x * y;
        case "/": return y === 0 ? null : x / y; case "%": return y === 0 ? null : x % y;
        case ">": return x > y; case "<": return x < y; case ">=": return x >= y; case "<=": return x <= y;
      }
      return null;
    }
    function ident(n, scope) {
      const s = scope.find(n.v);
      if (s) return s.cur;
      const b = builtin(n.v);
      if (b !== undefined) return b;
      if (n.v.startsWith("strategy.") && R.strat) { const v = R.strat.value(n.v); if (v !== undefined) return v; }
      const c = constant(n.v);
      if (c !== undefined) return c;
      if (outer) { const o = outer(n.v); if (o !== undefined) return o; }
      if (n.v.startsWith("strategy.")) throw new PineError(`Chưa hỗ trợ "${n.v}"`, n.line);
      throw new PineError(`Không biết biến "${n.v}"`, n.line);
    }
    function history(n, scope) {
      const k = Math.round(num(ev(n.i, scope)) || 0);
      if (k < 0) throw new PineError("Chỉ số lịch sử [n] không được âm", n.line);
      if (n.e.k === "id") {
        const s = scope.find(n.e.v);
        if (s) { if (k === 0) return s.cur; const j = R.bar - k; if (j < 0) return null; const v = s.hist[j]; return v === undefined ? null : v; }
        if (builtin(n.e.v) !== undefined) return builtinAt(n.e.v, k);
      }
      // bieu thuc bat ky: luu lich su gia tri theo cho goi
      const v = ev(n.e, scope);
      const st = site(n, scope);
      push(st, v);
      const L = st.vals.length;
      return L - 1 - k >= 0 ? (st.vals[L - 1 - k] === undefined ? null : st.vals[L - 1 - k]) : null;
    }

    // ---- goi ham
    function argGetter(n, scope) {
      const cache = {};
      return (idx, name) => {
        const key = name + "|" + idx;
        if (key in cache) return cache[key];
        let v;
        if (name && n.named[name]) v = ev(n.named[name], scope);
        else if (idx !== null && idx !== undefined && n.args[idx] !== undefined) v = ev(n.args[idx], scope);
        else v = undefined;
        cache[key] = v;
        return v;
      };
    }
    function call(n, scope) {
      if (n.inputKey) return inputValue(n, scope);
      const fn = an.funcs[n.name];
      if (fn) return callUser(fn, n, scope);
      const ta = TA[n.name];
      if (ta) return ta(site(n, scope), argGetter(n, scope));
      const a = argGetter(n, scope);
      const B = BUILTIN[n.name];
      if (B) return B(a, n, scope);
      if (n.name.startsWith("strategy.") && R.strat) return R.strat.call(n.name.slice(9), a, n);
      if (n.name.startsWith("strategy.")) throw new PineError(`"${n.name}" chỉ dùng trong script strategy(...)`, n.line);
      throw new PineError(`Chưa hỗ trợ hàm "${n.name}"`, n.line);
    }
    function callUser(fn, n, scope) {
      const fs = new Scope(gscope, scope.path + ">" + n.id);
      fn.params.forEach((p, i) => {
        let v;
        if (n.named[p.name]) v = ev(n.named[p.name], scope);
        else if (n.args[i] !== undefined) v = ev(n.args[i], scope);
        else v = p.def ? ev(p.def, scope) : null;
        const sl = getSlot(fs.path + ":p" + i, false);
        setSlot(sl, v);
        fs.vars.set(p.name, sl);
      });
      R.depth = (R.depth || 0) + 1;
      if (R.depth > 50) throw new PineError("Gọi hàm lồng quá sâu", n.line);
      try { return execBlock(fn.body, fs); } finally { R.depth--; }
    }
    function inputValue(n, scope) {
      const inp = an.inputs.find((x) => x.key === n.inputKey);
      let v = params[n.inputKey];
      if (v === undefined || v === null || inp.type === "skip") {
        const defN = n.named.defval || n.args[0];
        v = inp.type === "skip" || inp.def === undefined ? (defN ? ev(defN, scope) : null) : inp.def;
      }
      if (inp.type === "source") return builtin(String(v)) !== undefined ? builtin(String(v)) : bars[R.bar].close;
      if (inp.options && inp.options[0] && inp.options[0][0] === "true") return v === "true" || v === true;
      if ((inp.type === "int" || inp.type === "float") && typeof v === "string") return Number(v);
      return v;
    }

    // ---- ham dung san khong can trang thai
    const S = (v) => (v === null || v === undefined ? "" : String(v));
    const BUILTIN = {
      "na": (a) => { const v = a(0, "x"); return v === null || v === undefined || (typeof v === "number" && isNaN(v)); },
      "nz": (a) => { const v = a(0, "source"), r = a(1, "replacement"); return v === null || v === undefined || (typeof v === "number" && isNaN(v)) ? (r === undefined ? 0 : r) : v; },
      "math.abs": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.abs(x); },
      "math.round": (a) => { const x = num(a(0, "number")), p = num(a(1, "precision")) || 0; if (x === null) return null; const k = Math.pow(10, p); return Math.round(x * k) / k; },
      "math.round_to_mintick": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.round(x / mintick) * mintick; },
      "math.floor": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.floor(x); },
      "math.ceil": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.ceil(x); },
      "math.sqrt": (a) => { const x = num(a(0, "number")); return x === null || x < 0 ? null : Math.sqrt(x); },
      "math.log": (a) => { const x = num(a(0, "number")); return x === null || x <= 0 ? null : Math.log(x); },
      "math.log10": (a) => { const x = num(a(0, "number")); return x === null || x <= 0 ? null : Math.log10(x); },
      "math.exp": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.exp(x); },
      "math.pow": (a) => { const x = num(a(0, "base")), y = num(a(1, "exponent")); return x === null || y === null ? null : Math.pow(x, y); },
      "math.sign": (a) => { const x = num(a(0, "number")); return x === null ? null : Math.sign(x); },
      "math.max": (a, n) => { const v = n.args.map((_, i) => num(a(i))); return v.some((x) => x === null) ? null : Math.max(...v); },
      "math.min": (a, n) => { const v = n.args.map((_, i) => num(a(i))); return v.some((x) => x === null) ? null : Math.min(...v); },
      "math.avg": (a, n) => { const v = n.args.map((_, i) => num(a(i))); return v.some((x) => x === null) ? null : v.reduce((x, y) => x + y, 0) / v.length; },
      "math.todegrees": (a) => { const x = num(a(0, "radians")); return x === null ? null : x * 180 / Math.PI; },
      "math.toradians": (a) => { const x = num(a(0, "degrees")); return x === null ? null : x * Math.PI / 180; },
      "math.atan": (a) => { const x = num(a(0, "angle")); return x === null ? null : Math.atan(x); },
      "math.random": (a) => { const mn = num(a(0, "min")) || 0, mx = num(a(1, "max")); return mn + Math.random() * ((mx === null ? 1 : mx) - mn); },
      "int": (a) => { const x = num(a(0, "x")); return x === null ? null : Math.trunc(x); },
      "float": (a) => num(a(0, "x")),
      "bool": (a) => truthy(a(0, "x")),
      "string": (a) => S(a(0, "x")),
      "str.tostring": (a) => { const v = a(0, "value"), f = a(1, "format"); return typeof v === "number" ? fmtNum(v, f, mintick) : v === null || v === undefined ? "NaN" : typeof v === "boolean" ? String(v) : String(v); },
      "str.length": (a) => S(a(0, "string")).length,
      "str.contains": (a) => S(a(0, "source")).includes(S(a(1, "str"))),
      "str.upper": (a) => S(a(0, "source")).toUpperCase(),
      "str.lower": (a) => S(a(0, "source")).toLowerCase(),
      "str.replace_all": (a) => S(a(0, "source")).split(S(a(1, "target"))).join(S(a(2, "replacement"))),
      "str.tonumber": (a) => { const x = parseFloat(S(a(0, "string"))); return isNaN(x) ? null : x; },
      "str.format": (a, n) => { let s = S(a(0, "formatString")); n.args.slice(1).forEach((_, i) => { const v = a(i + 1); s = s.split(`{${i}}`).join(typeof v === "number" ? fmtNum(v, null, mintick) : S(v)); }); return s; },
      "color.new": (a) => hexA(a(0, "color"), num(a(1, "transp")) || 0),
      "color.rgb": (a) => `rgba(${num(a(0, "red")) || 0},${num(a(1, "green")) || 0},${num(a(2, "blue")) || 0},${1 - (num(a(3, "transp")) || 0) / 100})`,
      "timestamp": (a, n) => tsParse(n.args.map((_, i) => a(i))),
      "year": (a) => new Date(num(a(0, "time"))).getUTCFullYear(), "month": (a) => new Date(num(a(0, "time"))).getUTCMonth() + 1,
      "dayofmonth": (a) => new Date(num(a(0, "time"))).getUTCDate(), "dayofweek": (a) => new Date(num(a(0, "time"))).getUTCDay() + 1,
      "hour": (a) => new Date(num(a(0, "time"))).getUTCHours(), "minute": (a) => new Date(num(a(0, "time"))).getUTCMinutes(),
      "request.security": (a, n, scope) => security(a, n, scope),
      "runtime.error": (a, n) => { throw new PineError("runtime.error: " + S(a(0, "message")), n.line); },
      // ham chi khai bao / bo qua
      "indicator": () => null, "study": () => null, "strategy": () => null, "hline": () => null, "bgcolor": () => null, "fill": () => null, "barcolor": () => null,
      "alert": () => null, "alertcondition": () => null, "max_bars_back": () => null, "log.info": () => null, "log.warning": () => null, "log.error": () => null,
      "plot": (a, n) => recordPlot(n, a), "plotshape": (a, n) => recordPlot(n, a), "plotchar": (a, n) => recordPlot(n, a), "plotarrow": (a, n) => recordPlot(n, a)
    };
    R.BUILTIN = BUILTIN;

    // ---- request.security: tinh bieu thuc tren khung khac roi khop ve tung nen chart
    function security(a, n, scope) {
      const tfStr = a(1, "timeframe");
      const tfKey = tfStr === "" || tfStr === null || tfStr === undefined ? ctx.tfKey : TF_MAP[String(tfStr)];
      const exprN = n.named.expression || n.args[2];
      if (!tfKey || tfKey === ctx.tfKey) return ev(exprN, scope);
      if (!TF_SEC[tfKey]) throw new PineError(`Khung "${tfStr}" chưa hỗ trợ`, n.line);
      const look = String(a(4, "lookahead") || "lookahead_off") === "lookahead_on";
      const key = n.id + "|" + tfKey + "|" + look;
      let c = secCache.get(key);
      if (!c) {
        const hb = ctx.getBars ? ctx.getBars(tfKey) : null;
        if (!hb || !hb.length) { R.needTfs.add(tfKey); c = { vals: null }; }
        else {
          // bien cua script chinh (vd chu ky input) doc tai thoi diem nay
          const ext = (name) => { const s = scope.find(name); return s ? s.cur : undefined; };
          const sub = createRuntime(an, hb, params, Object.assign({}, ctx, { tfKey }), ext);
          const hv = new Array(hb.length);
          for (let j = 0; j < hb.length; j++) { sub.beginBar(j); hv[j] = sub.ev(exprN, sub.gscope); }
          const hs = TF_SEC[tfKey], vals = new Array(N);
          let j = 0;
          for (let i = 0; i < N; i++) {
            const t = bars[i].time;
            while (j + 1 < hb.length && hb[j + 1].time <= t) j++;
            if (hb[j].time > t) { vals[i] = null; continue; }
            if (look) vals[i] = hv[j];
            else vals[i] = t + tfSec >= hb[j].time + hs ? hv[j] : j > 0 ? hv[j - 1] : null;
          }
          c = { vals };
        }
        secCache.set(key, c);
      }
      return c.vals ? (c.vals[R.bar] === undefined ? null : c.vals[R.bar]) : null;
    }

    // ---- plot / plotshape
    function recordPlot(n, a) {
      if (!R.out) return null;
      const key = n.plotKey, out = R.out, i = R.bar;
      const info = an.plots.find((p) => p.key === key);
      if (n.name === "plot") {
        const v = num(a(0, "series"));
        out[key][i] = v;
        if (info.dynColor) { const c = a(2, "color"); out["_c_" + key][i] = typeof c === "string" ? c : null; }
        return null;
      }
      const v = a(0, "series");
      if (v === null || v === undefined || v === false || v === 0) return null;
      const style = n.name === "plotchar" ? "circle" : String(a(2, "style") || "xcross");
      const loc = String(a(3, "location") || "abovebar");
      const col = a(4, "color"), text = n.name === "plotchar" ? a(2, "char") : a(6, "text");
      let pos = loc.includes("below") || loc === "bottom" ? "belowBar" : loc === "absolute" ? "inBar" : "aboveBar";
      let shape = SHAPE[style] || "circle";
      if (n.name === "plotarrow") { const x = num(v); shape = x > 0 ? "arrowUp" : "arrowDown"; pos = x > 0 ? "belowBar" : "aboveBar"; }
      const idx = i + (info.offset || 0);
      if (idx >= 0 && idx < N) out._markers.push({ i: idx, position: pos, shape, color: typeof col === "string" ? col : shape === "arrowDown" ? "#f23645" : "#089981", text: text !== null && text !== undefined ? String(text) : undefined });
      return null;
    }

    // ---- thuc thi cau lenh
    function declare(s, scope, v) {
      const key = scope.path + ":" + s.id + (s.tupleIdx !== undefined ? "." + s.tupleIdx : "");
      const sl = getSlot(key, s.isVar);
      if (s.isVar) { if (!sl.inited) { sl.inited = true; setSlot(sl, v()); } }
      else setSlot(sl, v());
      scope.vars.set(s.name, sl);
      return sl.cur;
    }
    function assignTo(name, scope, v, op, line) {
      const sl = scope.find(name);
      if (!sl) throw new PineError(`Biến "${name}" chưa được khai báo (dùng = trước khi dùng ${op})`, line);
      if (op === ":=") setSlot(sl, v);
      else setSlot(sl, applyOp(op[0], sl.cur, v));
      return sl.cur;
    }
    function execStmt(s, scope) {
      switch (s.k) {
        case "assign":
          if (s.op === "=") return declare(s, scope, () => ev(s.e, scope));
          return assignTo(s.name, scope, ev(s.e, scope), s.op, s.line);
        case "tassign": {
          const v = ev(s.e, scope);
          if (!v || !v.tuple) throw new PineError("Vế phải không trả về nhiều giá trị", s.line);
          s.names.forEach((nm, i) => {
            if (s.op === "=") declare({ id: s.id, tupleIdx: i, name: nm, isVar: s.isVar }, scope, () => v.tuple[i]);
            else assignTo(nm, scope, v.tuple[i], ":=", s.line);
          });
          return null;
        }
        case "if": {
          if (truthy(ev(s.cond, scope))) return execBlock(s.body, new Scope(scope, scope.path + "|" + s.id + "a"));
          if (s.els) return execBlock(s.els, new Scope(scope, scope.path + "|" + s.id + "b"));
          return null;
        }
        case "for": {
          const from = num(ev(s.from, scope)), to = num(ev(s.to, scope));
          if (from === null || to === null) return null;
          let step = s.step ? num(ev(s.step, scope)) : null;
          if (!step) step = from <= to ? 1 : -1; else step = from <= to ? Math.abs(step) : -Math.abs(step);
          const ls = new Scope(scope, scope.path + "|" + s.id);
          const counter = { cur: from, hist: [] };
          ls.vars.set(s.v, counter);
          let last = null, guard = 0;
          for (let k = from; step > 0 ? k <= to : k >= to; k += step) {
            if (++guard > 100000) throw new PineError("Vòng for chạy quá nhiều lần", s.line);
            counter.cur = k;
            try { last = execBlock(s.body, ls); }
            catch (e) { if (e instanceof Flow) { if (e.kind === "break") break; continue; } throw e; }
          }
          return last;
        }
        case "while": {
          const ls = new Scope(scope, scope.path + "|" + s.id);
          let last = null, guard = 0;
          while (truthy(ev(s.cond, scope))) {
            if (++guard > 100000) throw new PineError("Vòng while chạy quá nhiều lần", s.line);
            try { last = execBlock(s.body, ls); }
            catch (e) { if (e instanceof Flow) { if (e.kind === "break") break; continue; } throw e; }
          }
          return last;
        }
        case "break": throw new Flow("break");
        case "continue": throw new Flow("continue");
        case "func": return null;
        case "expr": return ev(s.e, scope);
      }
      return null;
    }
    function execBlock(list, scope) {
      let last = null;
      for (const s of list) {
        try { last = execStmt(s, scope); }
        catch (e) { if (e instanceof PineError && !e.line) e.line = s.line; throw e; }
      }
      return last;
    }
    R.ev = ev;
    R.execBlock = execBlock;
    R.needTfs = new Set();
    return R;
  }

  // =====================================================================================
  // Gia lap san cho strategy
  // =====================================================================================
  function makeBroker(cfg, bars, mintick, markers) {
    const N = bars.length;
    const B = { open: [], closed: [], pending: [], exits: new Map(), net: 0, gp: 0, gl: 0, wins: 0, losses: 0, peak: cfg.capital, maxdd: 0, maxddPct: 0, equity: new Array(N), bar: 0 };
    const comm = (price, qty) => cfg.commType === "cash_per_order" ? cfg.commission : cfg.commType === "cash_per_contract" ? cfg.commission * qty : price * qty * cfg.commission / 100;
    const posSize = () => B.open.reduce((s, t) => s + t.dir * t.qty, 0);
    const openPL = (price) => B.open.reduce((s, t) => s + (price - t.price) * t.qty * t.dir, 0);
    function sizeFor(o, price) {
      if (o.qty !== null && o.qty !== undefined && o.qty > 0) return o.qty;
      const eq = cfg.capital + B.net;
      if (cfg.qtyType === "percent_of_equity") return Math.max(0, eq * cfg.qtyVal / 100 / price);
      if (cfg.qtyType === "cash") return cfg.qtyVal / price;
      return cfg.qtyVal;
    }
    function closeTrade(k, i, price, why) {
      const t = B.open.splice(k, 1)[0];
      const c = comm(price, t.qty);
      const pnl = (price - t.price) * t.qty * t.dir - c - t.comm;
      B.net += pnl;
      if (pnl > 0) { B.wins++; B.gp += pnl; } else { if (pnl < 0) B.losses++; B.gl -= pnl; }
      B.closed.push({ id: t.id, dir: t.dir > 0 ? "Long" : "Short", entryTime: bars[t.i].time, entryPrice: t.price, exitTime: bars[i].time, exitPrice: price,
        qty: t.qty, pnl, pnlPct: (price - t.price) / t.price * 100 * t.dir, bars: i - t.i, exit: why });
      markers.push({ i, position: t.dir > 0 ? "aboveBar" : "belowBar", shape: t.dir > 0 ? "arrowDown" : "arrowUp", color: "#e040fb", text: `${why} ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}` });
      // huy lenh thoat gan voi lenh vao nay khi khong con vi the cua no
      if (!B.open.some((x) => x.id === t.id)) for (const [k2, ex] of B.exits) if (ex.from === t.id) B.exits.delete(k2);
      if (!B.open.length) for (const [k2, ex] of B.exits) if (!ex.from) B.exits.delete(k2);
    }
    function fill(o, i, price) {
      if (o.type === "close_all") { while (B.open.length) closeTrade(0, i, price, o.comment || "Close"); return; }
      if (o.type === "close") { for (let k = B.open.length - 1; k >= 0; k--) if (B.open[k].id === o.id) closeTrade(k, i, price, o.comment || "Close"); return; }
      const dir = o.dir;
      if (B.open.length && B.open[0].dir !== dir) while (B.open.length) closeTrade(0, i, price, "Đảo chiều");
      if (B.open.length >= cfg.pyramiding) return;
      if (o.type === "entry" && B.open.some((t) => t.id === o.id)) return;
      const qty = sizeFor(o, price);
      if (!(qty > 0)) return;
      B.open.push({ id: o.id, dir, qty, price, i, comm: comm(price, qty) });
      markers.push({ i, position: dir > 0 ? "belowBar" : "aboveBar", shape: dir > 0 ? "arrowUp" : "arrowDown", color: dir > 0 ? "#2962ff" : "#f23645", text: o.id + (o.comment ? " " + o.comment : "") });
    }
    // Lenh thoat (TP/SL) trong nen: gia mo cua gan high hon thi gia di len high truoc (quy tac cua TradingView)
    function checkExits(i) {
      const b = bars[i];
      const highFirst = (b.high - b.open) < (b.open - b.low);
      for (let k = B.open.length - 1; k >= 0; k--) {
        const t = B.open[k];
        let ex = null;
        for (const e of B.exits.values()) if (e.since <= i && (e.from === t.id || !e.from)) { ex = e; }
        if (!ex) continue;
        const lim = ex.limit !== null ? ex.limit : ex.profit !== null ? t.price + t.dir * ex.profit * mintick : null;
        const stp = ex.stop !== null ? ex.stop : ex.loss !== null ? t.price - t.dir * ex.loss * mintick : null;
        let px = null, why = null;
        const tpName = ex.comment || ex.id, slName = ex.comment || ex.id;
        if (t.dir > 0) {
          if (stp !== null && b.open <= stp) { px = b.open; why = slName; }
          else if (lim !== null && b.open >= lim) { px = b.open; why = tpName; }
          else if (highFirst) { if (lim !== null && b.high >= lim) { px = lim; why = tpName; } else if (stp !== null && b.low <= stp) { px = stp; why = slName; } }
          else { if (stp !== null && b.low <= stp) { px = stp; why = slName; } else if (lim !== null && b.high >= lim) { px = lim; why = tpName; } }
        } else {
          if (stp !== null && b.open >= stp) { px = b.open; why = slName; }
          else if (lim !== null && b.open <= lim) { px = b.open; why = tpName; }
          else if (highFirst) { if (stp !== null && b.high >= stp) { px = stp; why = slName; } else if (lim !== null && b.low <= lim) { px = lim; why = tpName; } }
          else { if (lim !== null && b.low <= lim) { px = lim; why = tpName; } else if (stp !== null && b.high >= stp) { px = stp; why = slName; } }
        }
        if (px !== null) closeTrade(k, i, px, why);
      }
    }
    B.beforeBar = (i) => {
      B.bar = i;
      if (!cfg.onClose && B.pending.length) { const p = B.pending; B.pending = []; p.forEach((o) => fill(o, i, bars[i].open)); }
      checkExits(i);
    };
    B.afterBar = (i) => {
      if (cfg.onClose && B.pending.length) { const p = B.pending; B.pending = []; p.forEach((o) => fill(o, i, bars[i].close)); }
      const eq = cfg.capital + B.net + openPL(bars[i].close);
      B.equity[i] = eq;
      B.peak = Math.max(B.peak, eq);
      const dd = B.peak - eq;
      if (dd > B.maxdd) { B.maxdd = dd; B.maxddPct = B.peak ? dd / B.peak * 100 : 0; }
    };
    B.value = (name) => {
      const c = bars[B.bar].close;
      switch (name) {
        case "strategy.position_size": return posSize();
        case "strategy.position_avg_price": { const q = B.open.reduce((s, t) => s + t.qty, 0); return q ? B.open.reduce((s, t) => s + t.price * t.qty, 0) / q : null; }
        case "strategy.position_entry_name": return B.open.length ? B.open[0].id : "";
        case "strategy.opentrades": return B.open.length;
        case "strategy.closedtrades": return B.closed.length;
        case "strategy.wintrades": return B.wins;
        case "strategy.losstrades": return B.losses;
        case "strategy.eventrades": return B.closed.length - B.wins - B.losses;
        case "strategy.netprofit": return B.net;
        case "strategy.grossprofit": return B.gp;
        case "strategy.grossloss": return B.gl;
        case "strategy.openprofit": return openPL(c);
        case "strategy.equity": return cfg.capital + B.net + openPL(c);
        case "strategy.initial_capital": return cfg.capital;
        case "strategy.max_drawdown": return B.maxdd;
        case "strategy.max_runup": return Math.max(0, B.peak - cfg.capital);
        case "strategy.account_currency": return "USD";
      }
      return undefined;
    };
    B.call = (fn, a, n) => {
      const sv = (x) => (x === null || x === undefined ? null : String(x));
      const nv = (x) => (x === null || x === undefined ? null : num(x));
      switch (fn) {
        case "entry": case "order": {
          const d = a(1, "direction");
          const dir = d === "short" || d === false ? -1 : 1;
          const w = a(9, "when");
          if (w !== undefined && !truthy(w)) return null;
          B.pending.push({ type: fn, id: sv(a(0, "id")) || "Entry", dir, qty: nv(a(2, "qty")), comment: sv(a(7, "comment")) });
          return null;
        }
        case "close": { const w = a(99, "when"); if (w !== undefined && !truthy(w)) return null; B.pending.push({ type: "close", id: sv(a(0, "id")), comment: sv(a(1, "comment")) }); return null; }
        case "close_all": { const w = a(99, "when"); if (w !== undefined && !truthy(w)) return null; B.pending.push({ type: "close_all", comment: sv(a(0, "comment")) }); return null; }
        case "exit": {
          const w = a(99, "when"); if (w !== undefined && !truthy(w)) return null;
          const id = sv(a(0, "id")) || "Exit", from = sv(a(1, "from_entry")) || "";
          // strategy.exit(id, from_entry, qty, qty_percent, profit, limit, loss, stop, ...): lenh co hieu luc tu nen sau
          B.exits.set(id + "|" + from, { id, from, profit: nv(a(4, "profit")), limit: nv(a(5, "limit")), loss: nv(a(6, "loss")), stop: nv(a(7, "stop")),
            comment: sv(a(99, "comment")), since: B.bar + 1 });
          return null;
        }
        case "cancel": { const id = sv(a(0, "id")); for (const k of [...B.exits.keys()]) if (k.startsWith(id + "|")) B.exits.delete(k); B.pending = B.pending.filter((o) => o.id !== id); return null; }
        case "cancel_all": B.exits.clear(); B.pending = []; return null;
        case "risk.allow_entry_in": case "risk.max_drawdown": case "risk.max_intraday_loss": return null;
      }
      throw new PineError(`Chưa hỗ trợ "strategy.${fn}"`, n.line);
    };
    B.result = () => {
      const last = bars[N - 1];
      const trades = B.closed, wins = trades.filter((t) => t.pnl > 0), losses = trades.filter((t) => t.pnl <= 0);
      return {
        trades, open: B.open.map((t) => ({ id: t.id, dir: t.dir > 0 ? "Long" : "Short", entryTime: bars[t.i].time, entryPrice: t.price, qty: t.qty })),
        equity: B.equity.map((v) => (v === undefined ? cfg.capital : v)),
        stats: { capital: cfg.capital, net: B.net, netPct: B.net / cfg.capital * 100, grossProfit: B.gp, grossLoss: B.gl, profitFactor: B.gl ? B.gp / B.gl : B.gp ? Infinity : 0,
          total: trades.length, wins: wins.length, losses: losses.length, winRate: trades.length ? wins.length / trades.length * 100 : 0,
          avg: trades.length ? B.net / trades.length : 0, maxWin: wins.length ? Math.max(...wins.map((t) => t.pnl)) : 0, maxLoss: losses.length ? Math.min(...losses.map((t) => t.pnl)) : 0,
          maxDD: B.maxdd, maxDDPct: B.maxddPct, openPL: last ? openPL(last.close) : 0 }
      };
    };
    return B;
  }

  // =====================================================================================
  // Hinh ve cua script: label / line / table
  // =====================================================================================
  function installDrawing(rt, meta, out) {
    const labels = new Map(), lines = new Map(), tables = new Map();
    let seq = 0;
    const B = rt.BUILTIN;
    const h = (x) => (x && typeof x === "object" && x.__d ? x : null);
    const cap = (map, max) => { while (map.size > max) map.delete(map.keys().next().value); };
    const xToObj = (x, xloc) => (xloc === "bar_time" ? { t: num(x) / 1000 } : { i: num(x) });
    B["label.new"] = (a) => {
      const id = ++seq, xloc = String(a(3, "xloc") || "bar_index");
      labels.set(id, Object.assign(xToObj(a(0, "x"), xloc), { y: num(a(1, "y")), text: a(2, "text") == null ? "" : String(a(2, "text")), style: String(a(6, "style") || "label_down"),
        color: a(5, "color") || "#2962ff", textcolor: a(7, "textcolor") || "#ffffff", size: String(a(8, "size") || "normal"), tooltip: a(10, "tooltip") || null }));
      cap(labels, meta.maxLabels || 50);
      return { __d: "label", id };
    };
    B["label.delete"] = (a) => { const x = h(a(0, "id")); if (x) labels.delete(x.id); return null; };
    const lset = (f) => (a) => { const x = h(a(0, "id")); const o = x && labels.get(x.id); if (o) f(o, a); return null; };
    B["label.set_text"] = lset((o, a) => (o.text = String(a(1, "text") ?? "")));
    B["label.set_xy"] = lset((o, a) => { o.i = num(a(1, "x")); o.y = num(a(2, "y")); });
    B["label.set_x"] = lset((o, a) => (o.i = num(a(1, "x"))));
    B["label.set_y"] = lset((o, a) => (o.y = num(a(1, "y"))));
    B["label.set_color"] = lset((o, a) => (o.color = a(1, "color")));
    B["label.set_textcolor"] = lset((o, a) => (o.textcolor = a(1, "textcolor")));
    B["label.set_style"] = lset((o, a) => (o.style = String(a(1, "style"))));
    B["label.set_tooltip"] = lset((o, a) => (o.tooltip = a(1, "tooltip")));
    B["label.set_size"] = lset((o, a) => (o.size = String(a(1, "size"))));
    B["line.new"] = (a) => {
      const id = ++seq, xloc = String(a(4, "xloc") || "bar_index");
      const p1 = xToObj(a(0, "x1"), xloc), p2 = xToObj(a(2, "x2"), xloc);
      lines.set(id, { i1: p1.i, t1: p1.t, y1: num(a(1, "y1")), i2: p2.i, t2: p2.t, y2: num(a(3, "y2")), extend: String(a(5, "extend") || "none"),
        color: a(6, "color") || "#2962ff", style: String(a(7, "style") || "solid"), width: num(a(8, "width")) || 1 });
      cap(lines, meta.maxLines || 50);
      return { __d: "line", id };
    };
    B["line.delete"] = (a) => { const x = h(a(0, "id")); if (x) lines.delete(x.id); return null; };
    const nset = (f) => (a) => { const x = h(a(0, "id")); const o = x && lines.get(x.id); if (o) f(o, a); return null; };
    B["line.set_xy1"] = nset((o, a) => { o.i1 = num(a(1, "x")); o.y1 = num(a(2, "y")); });
    B["line.set_xy2"] = nset((o, a) => { o.i2 = num(a(1, "x")); o.y2 = num(a(2, "y")); });
    B["line.set_x1"] = nset((o, a) => (o.i1 = num(a(1, "x"))));
    B["line.set_x2"] = nset((o, a) => (o.i2 = num(a(1, "x"))));
    B["line.set_y1"] = nset((o, a) => (o.y1 = num(a(1, "y"))));
    B["line.set_y2"] = nset((o, a) => (o.y2 = num(a(1, "y"))));
    B["line.set_color"] = nset((o, a) => (o.color = a(1, "color")));
    B["line.set_width"] = nset((o, a) => (o.width = num(a(1, "width")) || 1));
    B["line.set_style"] = nset((o, a) => (o.style = String(a(1, "style"))));
    B["line.set_extend"] = nset((o, a) => (o.extend = String(a(1, "extend"))));
    B["line.get_y1"] = (a) => { const x = h(a(0, "id")); const o = x && lines.get(x.id); return o ? o.y1 : null; };
    B["line.get_y2"] = (a) => { const x = h(a(0, "id")); const o = x && lines.get(x.id); return o ? o.y2 : null; };
    B["table.new"] = (a) => {
      const id = ++seq;
      tables.set(id, { position: String(a(0, "position") || "top_right"), cols: num(a(1, "columns")) || 1, rows: num(a(2, "rows")) || 1, bgcolor: a(3, "bgcolor") || null,
        border: a(6, "border_color") || null, cells: {} });
      return { __d: "table", id };
    };
    B["table.cell"] = (a) => {
      const x = h(a(0, "table_id")); const t = x && tables.get(x.id); if (!t) return null;
      const c = num(a(1, "column")), r = num(a(2, "row"));
      t.cells[r + "," + c] = { text: a(3, "text") == null ? "" : String(a(3, "text")), color: a(6, "text_color") || null, bg: a(10, "bgcolor") || null, size: String(a(9, "text_size") || "normal"), tooltip: a(11, "tooltip") || null };
      return null;
    };
    B["table.cell_set_text"] = (a) => { const x = h(a(0, "table_id")); const t = x && tables.get(x.id); if (t) { const k = num(a(2, "row")) + "," + num(a(1, "column")); t.cells[k] = Object.assign(t.cells[k] || {}, { text: String(a(3, "text") ?? "") }); } return null; };
    B["table.clear"] = (a) => { const x = h(a(0, "table_id")); const t = x && tables.get(x.id); if (t) t.cells = {}; return null; };
    B["table.delete"] = (a) => { const x = h(a(0, "table_id")); if (x) tables.delete(x.id); return null; };
    return () => {
      out._labels = [...labels.values()];
      out._lines = [...lines.values()];
      out._tables = [...tables.values()].map((t) => {
        const rows = [];
        for (let r = 0; r < t.rows; r++) { const row = []; for (let c = 0; c < t.cols; c++) row.push(t.cells[r + "," + c] || null); rows.push(row); }
        return { position: t.position, bgcolor: t.bgcolor, rows };
      });
    };
  }

  // =====================================================================================
  // Chay chuong trinh tren toan bo nen
  // =====================================================================================
  function runProgram(an, bars, params, ctx) {
    const N = bars.length;
    const out = { _markers: [] };
    an.plots.forEach((p) => { out[p.key] = new Array(N).fill(null); if (p.dynColor) out["_c_" + p.key] = new Array(N).fill(null); });
    const rt = createRuntime(an, bars, params, ctx, null);
    rt.out = out;
    const finishDraw = installDrawing(rt, an.meta, out);
    const strat = an.meta.strategy ? makeBroker(an.meta.strategy, bars, ctx.mintick || 0.01, out._markers) : null;
    rt.strat = strat;
    const t0 = Date.now();
    for (let i = 0; i < N; i++) {
      rt.beginBar(i);
      if (strat) strat.beforeBar(i);
      try { rt.execBlock(an.prog, rt.gscope); }
      catch (e) {
        if (e instanceof PineError) { e.message = `${e.message} (nến ${i + 1}/${N})`; throw e; }
        if (e instanceof Flow) throw new PineError(`"${e.kind}" nằm ngoài vòng lặp`, 0);
        throw new PineError("Lỗi khi chạy: " + e.message, 0);
      }
      if (strat) strat.afterBar(i);
      if (Date.now() - t0 > 8000) throw new PineError("Script chạy quá lâu (> 8 giây) – hãy giảm vòng lặp/khối tính toán", 0);
    }
    // offset cua plot
    an.plots.forEach((p) => {
      if (!p.offset || p.fn !== "plot") return;
      const sh = (arr) => { const r = new Array(N).fill(null); for (let i = 0; i < N; i++) { const j = i + p.offset; if (j >= 0 && j < N) r[j] = arr[i]; } return r; };
      out[p.key] = sh(out[p.key]);
      if (out["_c_" + p.key]) out["_c_" + p.key] = sh(out["_c_" + p.key]);
    });
    finishDraw();
    if (strat) out._strategy = strat.result();
    out._needTfs = [...rt.needTfs];
    out._ms = Date.now() - t0;
    return out;
  }

  // =====================================================================================
  // Mau
  // =====================================================================================
  const TEMPLATES = [
    { name: "EMA cắt nhau + tín hiệu", code:
`//@version=5
indicator("EMA Cross", overlay=true)
fastLen = input.int(9, "EMA nhanh", minval=1)
slowLen = input.int(21, "EMA chậm", minval=1)
fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)
plot(fast, "EMA nhanh", color=color.green, linewidth=2)
plot(slow, "EMA chậm", color=color.red, linewidth=2)
plotshape(ta.crossover(fast, slow), "Mua", style=shape.triangleup, location=location.belowbar, color=color.green, text="BUY")
plotshape(ta.crossunder(fast, slow), "Bán", style=shape.triangledown, location=location.abovebar, color=color.red, text="SELL")
` },
    { name: "RSI có vùng quá mua/bán", code:
`//@version=5
indicator("RSI Zones")
len = input.int(14, "Chu kỳ")
src = input.source(close, "Nguồn")
r = ta.rsi(src, len)
plot(r, "RSI", color = r > 70 ? color.red : r < 30 ? color.green : color.purple, linewidth=2)
hline(70)
hline(50)
hline(30)
` },
    { name: "MACD histogram màu", code:
`//@version=5
indicator("MACD Color")
[m, s, h] = ta.macd(close, 12, 26, 9)
plot(h, "Histogram", style=plot.style_histogram, color = h >= 0 ? (h > h[1] ? color.teal : color.new(color.teal, 50)) : (h < h[1] ? color.red : color.new(color.red, 50)))
plot(m, "MACD", color=color.blue)
plot(s, "Signal", color=color.orange)
hline(0)
` },
    { name: "Supertrend + tín hiệu đảo chiều", code:
`//@version=5
indicator("Supertrend Signals", overlay=true)
factor = input.float(3.0, "Hệ số")
atrLen = input.int(10, "ATR")
[st, dir] = ta.supertrend(factor, atrLen)
plot(dir < 0 ? st : na, "Xu hướng tăng", color=color.green, linewidth=2, style=plot.style_linebr)
plot(dir > 0 ? st : na, "Xu hướng giảm", color=color.red, linewidth=2, style=plot.style_linebr)
plotshape(dir < 0 and dir[1] > 0, "Mua", style=shape.labelup, location=location.belowbar, color=color.green, text="BUY")
plotshape(dir > 0 and dir[1] < 0, "Bán", style=shape.labeldown, location=location.abovebar, color=color.red, text="SELL")
` },
    { name: "Bollinger + nến vượt dải", code:
`//@version=5
indicator("BB Breakout", overlay=true)
len = input.int(20, "Chu kỳ")
mult = input.float(2.0, "Độ lệch chuẩn")
[mid, up, lo] = ta.bb(close, len, mult)
plot(mid, "Giữa", color=color.orange)
plot(up, "Trên", color=color.blue)
plot(lo, "Dưới", color=color.blue)
plotshape(close > up, "Vượt trên", style=shape.circle, location=location.abovebar, color=color.blue)
plotshape(close < lo, "Thủng dưới", style=shape.circle, location=location.belowbar, color=color.orange)
` },
    { name: "Strategy: EMA cắt nhau + TP/SL", code:
`//@version=5
strategy("EMA Cross Strategy", overlay=true, initial_capital=10000, default_qty_type=strategy.fixed, default_qty_value=1)
fastLen = input.int(9, "EMA nhanh")
slowLen = input.int(21, "EMA chậm")
tpMult = input.float(3.0, "Chốt lời (x ATR)")
slMult = input.float(1.5, "Cắt lỗ (x ATR)")
fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)
atr = ta.atr(14)
// TP/SL theo ATR, doi ra tick de dung duoc cho moi ma (vang, forex...)
tp = math.round(atr * tpMult / syminfo.mintick)
sl = math.round(atr * slMult / syminfo.mintick)
plot(fast, "EMA nhanh", color=color.green)
plot(slow, "EMA chậm", color=color.red)

if ta.crossover(fast, slow)
    strategy.entry("Long", strategy.long)
if ta.crossunder(fast, slow)
    strategy.entry("Short", strategy.short)

strategy.exit("TP/SL", "Long", profit=tp, loss=sl)
strategy.exit("TP/SL", "Short", profit=tp, loss=sl)
` },
    { name: "Strategy: RSI bắt đáy + dời SL hòa vốn", code:
`//@version=5
strategy("RSI Reversal BE", overlay=true, initial_capital=10000, process_orders_on_close=true)
len = input.int(14, "RSI")
buyLv = input.int(30, "Mua khi RSI cắt lên")
tpPct = input.float(1.0, "TP %")
slPct = input.float(0.5, "SL %")
r = ta.rsi(close, len)
var float entry = na
var bool daBE = false

if ta.crossover(r, buyLv) and strategy.position_size == 0
    strategy.entry("Mua", strategy.long)
    strategy.exit("Ra", "Mua", stop = close * (1 - slPct / 100), limit = close * (1 + tpPct / 100))
    entry := close
    daBE := false

// gia di dung huong 0.5% thi doi SL ve hoa von
if strategy.position_size > 0 and not daBE and high >= entry * 1.005
    strategy.exit("Ra", "Mua", stop = entry, limit = entry * (1 + tpPct / 100))
    daBE := true
    label.new(bar_index, low, "BE", style = label.style_label_up, color = color.orange)
` },
    { name: "Trống (bắt đầu từ đầu)", code:
`//@version=5
indicator("Chỉ báo của tôi", overlay=true)
len = input.int(20, "Chu kỳ")
plot(ta.sma(close, len), "SMA", color=color.blue)
` }
  ];

  window.TVPine = { compile, PineError, TEMPLATES, TF_MAP };
})();
