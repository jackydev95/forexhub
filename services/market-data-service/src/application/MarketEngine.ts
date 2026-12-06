import type { BarTuple, BrokerInfo, QuoteData, QuoteEntry, SymbolInfo } from "@btf/shared";
import { getBrokerProfile } from "../domain/model/ForexBrokers.js";
import type { BrokerCatalogRepository } from "../domain/repository/BrokerCatalogRepository.js";

const TF_SECONDS: Record<string, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14400,
  D1: 86400,
  W1: 604800,
  MN1: 2592000,
};

const TICK_TFS = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];

const BASE_PRICES: Record<string, number> = {
  XAUUSD: 2742.5,
  GOLD: 2742.5,
  XAUEUR: 2530.0,
  XAUGBP: 2156.0,
  XAUJPY: 418500,
  XAGUSD: 32.85,
  SILVER: 32.85,
  XPTUSD: 995.4,
  XPDUSD: 1042.0,
  BTCUSD: 94250.0,
  BTCUSDT: 94250.0,
  BTCJPY: 14450000,
  ETHUSD: 3420.0,
  ETHUSDT: 3420.0,
  SOLUSD: 215.4,
  BNBUSD: 645.2,
  XRPUSD: 2.38,
  ADAUSD: 0.94,
  DOGEUSD: 0.385,
  LTCUSD: 108.5,
  EURUSD: 1.0842,
  GBPUSD: 1.2718,
  USDJPY: 152.65,
  USDCHF: 0.8812,
  AUDUSD: 0.6545,
  USDCAD: 1.3924,
  NZDUSD: 0.5982,
  EURGBP: 0.8524,
  EURJPY: 165.48,
  EURCHF: 0.9554,
  EURAUD: 1.6565,
  EURCAD: 1.5096,
  EURNZD: 1.8124,
  GBPJPY: 194.12,
  GBPCHF: 1.1208,
  GBPAUD: 1.9432,
  GBPCAD: 1.7708,
  GBPNZD: 2.126,
  AUDJPY: 99.9,
  AUDCHF: 0.5767,
  AUDCAD: 0.9113,
  AUDNZD: 1.0941,
  CADJPY: 109.63,
  CADCHF: 0.6328,
  CHFJPY: 173.22,
  NZDJPY: 91.32,
  NZDCHF: 0.5271,
  NZDCAD: 0.8329,
  USDSGD: 1.3345,
  USDHKD: 7.778,
  USDCNH: 7.245,
  USDTRY: 34.45,
  USDZAR: 18.12,
  USDMXN: 20.35,
  USDNOK: 11.05,
  USDSEK: 10.88,
  USDPLN: 4.08,
  USDTHB: 34.65,
  EURTRY: 37.35,
  EURNOK: 11.98,
  EURSEK: 11.8,
  USOIL: 71.45,
  WTICOUSD: 71.45,
  UKOIL: 75.1,
  BCOUSD: 75.1,
  NGAS: 3.18,
  US30: 43850.0,
  US30CASH: 43850.0,
  US30USD: 43850.0,
  USTEC: 20940.0,
  NAS100: 20940.0,
  NAS100USD: 20940.0,
  US100CASH: 20940.0,
  NQ100: 20940.0,
  US500: 5985.0,
  US500CASH: 5985.0,
  SPX500: 5985.0,
  SPX500USD: 5985.0,
  DE40: 19420.0,
  DE30: 19420.0,
  DE30EUR: 19420.0,
  GER40: 19420.0,
  GER40CASH: 19420.0,
  GER30: 19420.0,
  DAX40: 19420.0,
  UK100: 8265.0,
  JP225: 39120.0,
  HK50: 19840.0,
  AUS200: 8340.0,
  FR40: 7420.0,
  DXY: 105.42,
  AAPL: 229.4,
  NVDA: 141.8,
  TSLA: 318.6,
  MSFT: 428.5,
  AMZN: 207.2,
  GOOGL: 179.6,
  META: 589.3,
  AMD: 148.9,
  FTNT: 98.4,
  F: 11.45,
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundTo(val: number, digits: number): number {
  const f = Math.pow(10, Math.max(0, Math.min(8, digits)));
  return Math.round(val * f) / f;
}

interface SymbolState {
  broker: string;
  symbol: string;
  digits: number;
  basePrice: number;
  bid: number;
  ask: number;
  prevClose: number;
  spread: number;
  volatility: number;
  tickVolume: number;
  lastUpdate: number;
  currentBars: Record<string, BarTuple>;
  history: Map<string, BarTuple[]>;
}

type TickListener = (quote: QuoteData) => void;

export class MarketEngine {
  private readonly brokers: BrokerInfo[];
  private readonly symbolMeta = new Map<string, SymbolInfo>();
  private readonly states = new Map<string, SymbolState>();
  private readonly listeners = new Map<string, Set<TickListener>>();
  private readonly hotSymbols: string[] = [];
  private timer: NodeJS.Timeout | null = null;

  constructor(catalogRepo: BrokerCatalogRepository) {
    this.brokers = catalogRepo.loadBrokers();
    for (const br of this.brokers) {
      for (const sym of br.symbols) {
        const key = `${br.key}|${sym.name}`;
        this.symbolMeta.set(key, sym);
      }
    }
    // Pre-warm primary hotlist symbols across flagship brokers; other 30+ brokers warm lazily on demand
    const flagshipKeys = new Set(["exness", "icmarkets", "xm", "pepperstone", "oanda", "primexbt"]);
    for (const br of this.brokers) {
      if (!flagshipKeys.has(br.key)) continue;
      const limit = br.key === "exness" || br.key === "primexbt" ? 16 : 5;
      const hot = [
        ...br.symbols.filter((s) => s.core),
        ...br.symbols.filter((s) => !s.core).slice(0, limit),
      ];
      for (const s of hot) {
        const k = `${br.key}|${s.name}`;
        if (!this.hotSymbols.includes(k)) this.hotSymbols.push(k);
        this.ensureState(br.key, s.name);
      }
    }
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.tickAll(), 1000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getBrokers(): BrokerInfo[] {
    return this.brokers;
  }

  hasSymbol(broker: string, symbol: string): boolean {
    return this.symbolMeta.has(`${broker}|${symbol}`);
  }

  private getBasePrice(symbol: string, meta: SymbolInfo): number {
    const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (BASE_PRICES[clean]) return BASE_PRICES[clean];
    const stripped = clean.replace(/[LM]$/, "");
    if (BASE_PRICES[stripped]) return BASE_PRICES[stripped];
    const seed = hashSeed(symbol);
    const r = (seed % 10000) / 10000;
    if (meta.digits >= 5) return roundTo(0.65 + r * 0.85, meta.digits);
    if (meta.digits === 3 && clean.includes("JPY")) return roundTo(95 + r * 110, 3);
    if (meta.cat.toLowerCase().includes("crypto")) return roundTo(1.5 + r * 450, meta.digits);
    return roundTo(25 + r * 350, meta.digits);
  }

  private ensureState(broker: string, symbol: string): SymbolState {
    const key = `${broker}|${symbol}`;
    const existing = this.states.get(key);
    if (existing) return existing;

    const meta = this.symbolMeta.get(key) || {
      name: symbol,
      digits: 2,
      desc: symbol,
      cat: "Forex",
    };
    const basePrice = this.getBasePrice(symbol, meta);
    const digits = meta.digits ?? 2;
    const isCrypto =
      meta.cat.toLowerCase().includes("crypto") ||
      symbol.includes("BTC") ||
      symbol.includes("ETH");
    const isGold = symbol.toUpperCase().includes("XAU") || symbol.toUpperCase() === "GOLD";
    const volatility = isCrypto ? 0.0014 : isGold ? 0.00055 : 0.00032;
    const spreadMult = getBrokerProfile(broker)?.spreadMultiplier ?? 1.0;
    const spread = Math.max(
      Math.pow(10, -digits),
      roundTo(basePrice * (isCrypto ? 0.0003 : 0.00012) * spreadMult, digits)
    );

    const nowSec = Math.floor(Date.now() / 1000);
    // Generate D1 history first so prevClose & intraday anchor align seamlessly
    const d1Bars = this.generateHistory(key, "D1", basePrice, digits, volatility, nowSec, 220);
    const lastD1 = d1Bars[d1Bars.length - 1];
    const prevD1 = d1Bars[d1Bars.length - 2] || lastD1;
    const currentClose = lastD1[4];

    const currentBars: Record<string, BarTuple> = {};
    for (const tf of TICK_TFS) {
      const step = TF_SECONDS[tf];
      const bucket = Math.floor(nowSec / step) * step;
      if (tf === "D1") {
        currentBars[tf] = [...lastD1] as BarTuple;
      } else {
        const open = roundTo(currentClose * (1 + (Math.random() - 0.5) * volatility * 1.4), digits);
        const hi = roundTo(Math.max(open, currentClose) * (1 + Math.random() * volatility * 0.6), digits);
        const lo = roundTo(Math.min(open, currentClose) * (1 - Math.random() * volatility * 0.6), digits);
        currentBars[tf] = [bucket, open, hi, lo, currentClose, Math.floor(40 + Math.random() * 600)];
      }
    }

    const state: SymbolState = {
      broker,
      symbol,
      digits,
      basePrice,
      bid: currentClose,
      ask: roundTo(currentClose + spread, digits),
      prevClose: prevD1[4],
      spread,
      volatility,
      tickVolume: lastD1[5],
      lastUpdate: nowSec,
      currentBars,
      history: new Map([["D1", d1Bars]]),
    };
    this.states.set(key, state);
    return state;
  }

  private generateHistory(
    key: string,
    tf: string,
    anchorPrice: number,
    digits: number,
    baseVol: number,
    nowSec: number,
    count: number
  ): BarTuple[] {
    const step = TF_SECONDS[tf] || 900;
    const rng = mulberry32(hashSeed(`${key}:${tf}`));
    const tfScale = Math.sqrt(step / 900);
    const sigma = baseVol * Math.min(8, Math.max(0.35, tfScale));
    const latestBucket = Math.floor(nowSec / step) * step;
    const startBucket = latestBucket - (count - 1) * step;

    // Walk backward from anchorPrice, then reverse so final close matches anchorPrice cleanly
    const closes: number[] = new Array(count);
    closes[count - 1] = anchorPrice;
    for (let i = count - 2; i >= 0; i--) {
      const z = (rng() + rng() + rng() - 1.5) * 1.15;
      const drift = (anchorPrice - closes[i + 1]) / anchorPrice * 0.015;
      const next = closes[i + 1] * (1 - z * sigma - drift);
      closes[i] = Math.max(anchorPrice * 0.45, next);
    }

    const bars: BarTuple[] = [];
    for (let i = 0; i < count; i++) {
      const t = startBucket + i * step;
      const close = roundTo(closes[i], digits);
      const open = i === 0 ? roundTo(close * (1 + (rng() - 0.5) * sigma), digits) : bars[i - 1][4];
      const wickUp = Math.abs((rng() + rng() - 1) * sigma * 0.85);
      const wickDn = Math.abs((rng() + rng() - 1) * sigma * 0.85);
      const high = roundTo(Math.max(open, close) * (1 + wickUp), digits);
      const low = roundTo(Math.min(open, close) * (1 - wickDn), digits);
      const vol = Math.floor((80 + rng() * 1400) * Math.max(1, tfScale));
      bars.push([t, open, high, low, close, vol]);
    }
    return bars;
  }

  getBars(broker: string, symbol: string, tf: string): BarTuple[] {
    const normTf = TF_SECONDS[tf] ? tf : "M15";
    const state = this.ensureState(broker, symbol);
    let bars = state.history.get(normTf);
    if (!bars) {
      bars = this.generateHistory(
        `${broker}|${symbol}`,
        normTf,
        state.bid,
        state.digits,
        state.volatility,
        Math.floor(Date.now() / 1000),
        320
      );
      state.history.set(normTf, bars);
      if (state.currentBars[normTf]) {
        const cur = state.currentBars[normTf];
        const last = bars[bars.length - 1];
        if (last && last[0] === cur[0]) {
          bars[bars.length - 1] = [...cur] as BarTuple;
        }
      }
    }
    return bars;
  }

  getQuote(broker: string, symbol: string): QuoteData {
    const s = this.ensureState(broker, symbol);
    return {
      time: s.lastUpdate,
      bid: s.bid,
      ask: s.ask,
      prev: s.prevClose,
      bars: s.currentBars,
    };
  }

  getQuotesBatch(pairs: Array<{ broker: string; symbol: string }>): QuoteEntry[] {
    const out: QuoteEntry[] = [];
    for (const p of pairs) {
      if (!p.broker || !p.symbol) continue;
      out.push({
        broker: p.broker,
        symbol: p.symbol,
        q: this.getQuote(p.broker, p.symbol),
      });
    }
    return out;
  }

  getHotlist(tab: string): QuoteEntry[] {
    const items = this.hotSymbols.map((k) => {
      const [broker, symbol] = k.split("|");
      const s = this.ensureState(broker, symbol);
      const pct = s.prevClose ? ((s.bid - s.prevClose) / s.prevClose) * 100 : 0;
      const d1 = s.currentBars.D1;
      const rangePct = d1 && d1[3] > 0 ? ((d1[2] - d1[3]) / d1[3]) * 100 : Math.abs(pct);
      return {
        entry: {
          broker,
          symbol,
          q: this.getQuote(broker, symbol),
        },
        pct,
        vol: s.tickVolume,
        rangePct,
      };
    });

    if (tab === "losers") items.sort((a, b) => a.pct - b.pct);
    else if (tab === "active" || tab === "volume") items.sort((a, b) => b.vol - a.vol);
    else if (tab === "volatile" || tab === "range") items.sort((a, b) => b.rangePct - a.rangePct);
    else items.sort((a, b) => b.pct - a.pct);

    return items.slice(0, 25).map((x) => x.entry);
  }

  getAllLivePrices(): Array<{ broker: string; symbol: string; bid: number; ask: number; time: number }> {
    const out: Array<{ broker: string; symbol: string; bid: number; ask: number; time: number }> = [];
    for (const s of this.states.values()) {
      out.push({
        broker: s.broker,
        symbol: s.symbol,
        bid: s.bid,
        ask: s.ask,
        time: s.lastUpdate,
      });
    }
    return out;
  }

  subscribe(broker: string, symbol: string, listener: TickListener): () => void {
    const key = `${broker}|${symbol}`;
    this.ensureState(broker, symbol);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);
    // Emit immediate snapshot tick
    listener(this.getQuote(broker, symbol));
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) this.listeners.delete(key);
    };
  }

  private tickAll(): void {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [key, s] of this.states.entries()) {
      const hasSubs = (this.listeners.get(key)?.size || 0) > 0;
      const isHot = this.hotSymbols.includes(key);
      if (!hasSubs && !isHot) continue;

      // Mean-reverting random walk tick
      const pull = ((s.basePrice - s.bid) / s.basePrice) * 0.002;
      const stepDelta = (Math.random() - 0.5) * 2 * s.volatility * 0.42 + pull;
      const nextBid = Math.max(Math.pow(10, -s.digits), roundTo(s.bid * (1 + stepDelta), s.digits));
      s.bid = nextBid;
      s.ask = roundTo(nextBid + s.spread, s.digits);
      s.lastUpdate = nowSec;
      const volInc = Math.floor(1 + Math.random() * 9);
      s.tickVolume += volInc;

      for (const tf of TICK_TFS) {
        const step = TF_SECONDS[tf];
        const bucket = Math.floor(nowSec / step) * step;
        const cur = s.currentBars[tf];
        if (!cur || cur[0] !== bucket) {
          const open = cur ? cur[4] : nextBid;
          s.currentBars[tf] = [
            bucket,
            open,
            Math.max(open, nextBid),
            Math.min(open, nextBid),
            nextBid,
            volInc,
          ];
        } else {
          cur[2] = Math.max(cur[2], nextBid);
          cur[3] = Math.min(cur[3], nextBid);
          cur[4] = nextBid;
          cur[5] += volInc;
        }
        const hist = s.history.get(tf);
        if (hist && hist.length > 0) {
          const last = hist[hist.length - 1];
          const updated = [...s.currentBars[tf]] as BarTuple;
          if (last[0] === updated[0]) {
            hist[hist.length - 1] = updated;
          } else if (updated[0] > last[0]) {
            hist.push(updated);
            if (hist.length > 500) hist.shift();
          }
        }
      }

      if (hasSubs) {
        const quote = this.getQuote(s.broker, s.symbol);
        for (const fn of this.listeners.get(key)!) {
          fn(quote);
        }
      }
    }
  }
}
