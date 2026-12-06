import type { BrokerInfo, SymbolInfo } from "@btf/shared";

export interface BrokerProfile {
  key: string;
  name: string;
  spreadMultiplier: number;
  suffix?: string;
  separator?: string; // e.g. "_" for OANDA (EUR_USD)
  aliases?: Record<string, string>; // e.g. XAUUSD -> GOLD for XM
  includeCrypto?: boolean;
  includeStocks?: boolean;
}

const STANDARD_FOREX_INSTRUMENTS: SymbolInfo[] = [
  // Metals (Core)
  { name: "XAUUSD", digits: 2, desc: "Gold vs US Dollar", cat: "Metals", core: true },
  { name: "XAGUSD", digits: 3, desc: "Silver vs US Dollar", cat: "Metals" },
  { name: "XPTUSD", digits: 2, desc: "Platinum vs US Dollar", cat: "Metals" },
  { name: "XPDUSD", digits: 2, desc: "Palladium vs US Dollar", cat: "Metals" },
  { name: "XAUEUR", digits: 2, desc: "Gold vs Euro", cat: "Metals" },
  { name: "XAUGBP", digits: 2, desc: "Gold vs British Pound", cat: "Metals" },
  { name: "XAUJPY", digits: 0, desc: "Gold vs Japanese Yen", cat: "Metals" },

  // Forex Majors
  { name: "EURUSD", digits: 5, desc: "Euro vs US Dollar", cat: "Forex Major", core: true },
  { name: "GBPUSD", digits: 5, desc: "British Pound vs US Dollar", cat: "Forex Major", core: true },
  { name: "USDJPY", digits: 3, desc: "US Dollar vs Japanese Yen", cat: "Forex Major", core: true },
  { name: "USDCHF", digits: 5, desc: "US Dollar vs Swiss Franc", cat: "Forex Major" },
  { name: "AUDUSD", digits: 5, desc: "Australian Dollar vs US Dollar", cat: "Forex Major" },
  { name: "USDCAD", digits: 5, desc: "US Dollar vs Canadian Dollar", cat: "Forex Major" },
  { name: "NZDUSD", digits: 5, desc: "New Zealand Dollar vs US Dollar", cat: "Forex Major" },

  // Forex Minors / Crosses
  { name: "EURGBP", digits: 5, desc: "Euro vs British Pound", cat: "Forex Minor" },
  { name: "EURJPY", digits: 3, desc: "Euro vs Japanese Yen", cat: "Forex Minor" },
  { name: "EURCHF", digits: 5, desc: "Euro vs Swiss Franc", cat: "Forex Minor" },
  { name: "EURAUD", digits: 5, desc: "Euro vs Australian Dollar", cat: "Forex Minor" },
  { name: "EURCAD", digits: 5, desc: "Euro vs Canadian Dollar", cat: "Forex Minor" },
  { name: "EURNZD", digits: 5, desc: "Euro vs New Zealand Dollar", cat: "Forex Minor" },
  { name: "GBPJPY", digits: 3, desc: "British Pound vs Japanese Yen", cat: "Forex Minor" },
  { name: "GBPCHF", digits: 5, desc: "British Pound vs Swiss Franc", cat: "Forex Minor" },
  { name: "GBPAUD", digits: 5, desc: "British Pound vs Australian Dollar", cat: "Forex Minor" },
  { name: "GBPCAD", digits: 5, desc: "British Pound vs Canadian Dollar", cat: "Forex Minor" },
  { name: "GBPNZD", digits: 5, desc: "British Pound vs New Zealand Dollar", cat: "Forex Minor" },
  { name: "AUDJPY", digits: 3, desc: "Australian Dollar vs Japanese Yen", cat: "Forex Minor" },
  { name: "AUDCHF", digits: 5, desc: "Australian Dollar vs Swiss Franc", cat: "Forex Minor" },
  { name: "AUDCAD", digits: 5, desc: "Australian Dollar vs Canadian Dollar", cat: "Forex Minor" },
  { name: "AUDNZD", digits: 5, desc: "Australian Dollar vs New Zealand Dollar", cat: "Forex Minor" },
  { name: "CADJPY", digits: 3, desc: "Canadian Dollar vs Japanese Yen", cat: "Forex Minor" },
  { name: "CADCHF", digits: 5, desc: "Canadian Dollar vs Swiss Franc", cat: "Forex Minor" },
  { name: "CHFJPY", digits: 3, desc: "Swiss Franc vs Japanese Yen", cat: "Forex Minor" },
  { name: "NZDJPY", digits: 3, desc: "New Zealand Dollar vs Japanese Yen", cat: "Forex Minor" },
  { name: "NZDCHF", digits: 5, desc: "New Zealand Dollar vs Swiss Franc", cat: "Forex Minor" },
  { name: "NZDCAD", digits: 5, desc: "New Zealand Dollar vs Canadian Dollar", cat: "Forex Minor" },

  // Forex Exotics
  { name: "USDSGD", digits: 5, desc: "US Dollar vs Singapore Dollar", cat: "Forex Exotic" },
  { name: "USDHKD", digits: 5, desc: "US Dollar vs Hong Kong Dollar", cat: "Forex Exotic" },
  { name: "USDCNH", digits: 5, desc: "US Dollar vs Offshore Chinese Yuan", cat: "Forex Exotic" },
  { name: "USDTRY", digits: 5, desc: "US Dollar vs Turkish Lira", cat: "Forex Exotic" },
  { name: "USDZAR", digits: 5, desc: "US Dollar vs South African Rand", cat: "Forex Exotic" },
  { name: "USDMXN", digits: 5, desc: "US Dollar vs Mexican Peso", cat: "Forex Exotic" },
  { name: "USDNOK", digits: 5, desc: "US Dollar vs Norwegian Krone", cat: "Forex Exotic" },
  { name: "USDSEK", digits: 5, desc: "US Dollar vs Swedish Krona", cat: "Forex Exotic" },
  { name: "USDPLN", digits: 5, desc: "US Dollar vs Polish Zloty", cat: "Forex Exotic" },
  { name: "USDTHB", digits: 3, desc: "US Dollar vs Thai Baht", cat: "Forex Exotic" },
  { name: "EURTRY", digits: 5, desc: "Euro vs Turkish Lira", cat: "Forex Exotic" },
  { name: "EURNOK", digits: 5, desc: "Euro vs Norwegian Krone", cat: "Forex Exotic" },
  { name: "EURSEK", digits: 5, desc: "Euro vs Swedish Krona", cat: "Forex Exotic" },

  // Energies
  { name: "USOIL", digits: 3, desc: "US WTI Crude Oil", cat: "Energies" },
  { name: "UKOIL", digits: 3, desc: "UK Brent Crude Oil", cat: "Energies" },
  { name: "NGAS", digits: 3, desc: "Natural Gas", cat: "Energies" },

  // Indices
  { name: "US30", digits: 1, desc: "Dow Jones Industrial Average 30", cat: "Indices" },
  { name: "US500", digits: 2, desc: "S&P 500 Index", cat: "Indices" },
  { name: "USTEC", digits: 2, desc: "Nasdaq 100 Index", cat: "Indices" },
  { name: "DE40", digits: 1, desc: "Germany DAX 40 Index", cat: "Indices" },
  { name: "UK100", digits: 1, desc: "FTSE 100 Index", cat: "Indices" },
  { name: "JP225", digits: 0, desc: "Nikkei 225 Index", cat: "Indices" },
  { name: "HK50", digits: 1, desc: "Hang Seng 50 Index", cat: "Indices" },
  { name: "AUS200", digits: 1, desc: "Australia ASX 200 Index", cat: "Indices" },
  { name: "FR40", digits: 1, desc: "France CAC 40 Index", cat: "Indices" },
  { name: "DXY", digits: 3, desc: "US Dollar Index", cat: "Indices" },
];

const CRYPTO_INSTRUMENTS: SymbolInfo[] = [
  { name: "BTCUSD", digits: 2, desc: "Bitcoin vs US Dollar", cat: "Crypto", core: true },
  { name: "ETHUSD", digits: 2, desc: "Ethereum vs US Dollar", cat: "Crypto" },
  { name: "SOLUSD", digits: 2, desc: "Solana vs US Dollar", cat: "Crypto" },
  { name: "XRPUSD", digits: 4, desc: "Ripple vs US Dollar", cat: "Crypto" },
  { name: "BNBUSD", digits: 2, desc: "Binance Coin vs US Dollar", cat: "Crypto" },
  { name: "ADAUSD", digits: 4, desc: "Cardano vs US Dollar", cat: "Crypto" },
  { name: "DOGEUSD", digits: 5, desc: "Dogecoin vs US Dollar", cat: "Crypto" },
  { name: "LTCUSD", digits: 2, desc: "Litecoin vs US Dollar", cat: "Crypto" },
];

const STOCK_INSTRUMENTS: SymbolInfo[] = [
  { name: "AAPL", digits: 2, desc: "Apple Inc.", cat: "Stocks" },
  { name: "NVDA", digits: 2, desc: "NVIDIA Corporation", cat: "Stocks" },
  { name: "TSLA", digits: 2, desc: "Tesla Inc.", cat: "Stocks" },
  { name: "MSFT", digits: 2, desc: "Microsoft Corporation", cat: "Stocks" },
  { name: "AMZN", digits: 2, desc: "Amazon.com Inc.", cat: "Stocks" },
  { name: "GOOGL", digits: 2, desc: "Alphabet Inc.", cat: "Stocks" },
  { name: "META", digits: 2, desc: "Meta Platforms Inc.", cat: "Stocks" },
  { name: "AMD", digits: 2, desc: "Advanced Micro Devices", cat: "Stocks" },
];

export const FOREX_BROKER_PROFILES: BrokerProfile[] = [
  // Top Tier & Raw ECN Brokers
  { key: "exness", name: "Exness", spreadMultiplier: 0.85 },
  { key: "exness-raw", name: "Exness Raw/Zero", spreadMultiplier: 0.35, suffix: "m", includeCrypto: true, includeStocks: true },
  { key: "icmarkets", name: "IC Markets", spreadMultiplier: 0.35, includeCrypto: true, includeStocks: true },
  { key: "xm", name: "XM", spreadMultiplier: 1.15, aliases: { XAUUSD: "GOLD", XAGUSD: "SILVER", US30: "US30Cash", US500: "US500Cash", USTEC: "US100Cash", DE40: "GER40Cash" }, includeCrypto: true, includeStocks: true },
  { key: "pepperstone", name: "Pepperstone", spreadMultiplier: 0.4, aliases: { USTEC: "NAS100", DE40: "GER40" }, includeCrypto: true, includeStocks: true },
  { key: "oanda", name: "OANDA", spreadMultiplier: 0.9, separator: "_", aliases: { USOIL: "WTICO_USD", UKOIL: "BCO_USD", US30: "US30_USD", US500: "SPX500_USD", USTEC: "NAS100_USD", DE40: "DE30_EUR" }, includeCrypto: true },
  { key: "fbs", name: "FBS", spreadMultiplier: 1.1, includeCrypto: true, includeStocks: true },
  { key: "tickmill", name: "Tickmill", spreadMultiplier: 0.4, includeCrypto: true, includeStocks: true },
  { key: "hfm", name: "HFM (HotForex)", spreadMultiplier: 0.95, includeCrypto: true, includeStocks: true },
  { key: "fxtm", name: "FXTM", spreadMultiplier: 0.9, includeCrypto: true, includeStocks: true },
  { key: "vantage", name: "Vantage", spreadMultiplier: 0.5, includeCrypto: true, includeStocks: true },
  { key: "fpmarkets", name: "FP Markets", spreadMultiplier: 0.4, includeCrypto: true, includeStocks: true },
  { key: "eightcap", name: "Eightcap", spreadMultiplier: 0.55, includeCrypto: true, includeStocks: true },
  { key: "octafx", name: "Octa (OctaFX)", spreadMultiplier: 0.95, includeCrypto: true },
  { key: "litefinance", name: "LiteFinance", spreadMultiplier: 0.85, includeCrypto: true, includeStocks: true },
  { key: "roboforex", name: "RoboForex", spreadMultiplier: 0.75, includeCrypto: true, includeStocks: true },
  { key: "justmarkets", name: "JustMarkets", spreadMultiplier: 0.7, includeCrypto: true, includeStocks: true },
  { key: "admirals", name: "Admirals", spreadMultiplier: 0.8, aliases: { DE40: "DAX40", USTEC: "NQ100" }, includeCrypto: true, includeStocks: true },
  { key: "fxcm", name: "FXCM", spreadMultiplier: 0.95, aliases: { USTEC: "NAS100", US500: "SPX500", DE40: "GER30" }, includeCrypto: true },
  { key: "forexcom", name: "FOREX.com", spreadMultiplier: 0.9, includeCrypto: true, includeStocks: true },
  { key: "ig", name: "IG Markets", spreadMultiplier: 0.85, includeCrypto: true, includeStocks: true },
  { key: "saxo", name: "Saxo Bank", spreadMultiplier: 0.65, includeCrypto: false, includeStocks: true },
  { key: "ibkr", name: "Interactive Brokers", spreadMultiplier: 0.3, includeCrypto: true, includeStocks: true },
  { key: "swissquote", name: "Swissquote", spreadMultiplier: 0.75, includeCrypto: true, includeStocks: true },
  { key: "dukascopy", name: "Dukascopy", spreadMultiplier: 0.45, includeCrypto: true, includeStocks: true },
  { key: "avatrade", name: "AvaTrade", spreadMultiplier: 1.2, includeCrypto: true, includeStocks: true },
  { key: "axi", name: "Axi", spreadMultiplier: 0.55, includeCrypto: true },
  { key: "blackbull", name: "BlackBull Markets", spreadMultiplier: 0.45, includeCrypto: true, includeStocks: true },
  { key: "thinkmarkets", name: "ThinkMarkets", spreadMultiplier: 0.6, includeCrypto: true, includeStocks: true },
  { key: "cmcmarkets", name: "CMC Markets", spreadMultiplier: 0.7, includeCrypto: true, includeStocks: true },
  { key: "plus500", name: "Plus500", spreadMultiplier: 1.15, includeCrypto: true, includeStocks: true },
  { key: "etoro", name: "eToro", spreadMultiplier: 1.25, includeCrypto: true, includeStocks: true },
  // Prop Firms
  { key: "ftmo", name: "FTMO", spreadMultiplier: 0.45, aliases: { US30: "US30.cash", US500: "US500.cash", USTEC: "US100.cash", DE40: "GER40.cash" }, includeCrypto: true },
  { key: "fundingpips", name: "Funding Pips", spreadMultiplier: 0.45, includeCrypto: true },
  { key: "the5ers", name: "The5ers", spreadMultiplier: 0.5, includeCrypto: true },
  // Crypto/Multi-asset
  { key: "primexbt", name: "PrimeXBT", spreadMultiplier: 0.8 },
];

const PROFILE_MAP = new Map<string, BrokerProfile>(
  FOREX_BROKER_PROFILES.map((p) => [p.key, p])
);

export function getBrokerProfile(key: string): BrokerProfile | undefined {
  return PROFILE_MAP.get(key);
}

function formatSymbolName(base: string, profile: BrokerProfile): string {
  if (profile.aliases && profile.aliases[base]) {
    return profile.aliases[base];
  }
  let formatted = base;
  if (profile.separator && /^[A-Z]{6}$/.test(base)) {
    formatted = `${base.slice(0, 3)}${profile.separator}${base.slice(3)}`;
  }
  if (profile.suffix) {
    formatted = `${formatted}${profile.suffix}`;
  }
  return formatted;
}

export function buildSymbolsForProfile(profile: BrokerProfile): SymbolInfo[] {
  const list: SymbolInfo[] = [...STANDARD_FOREX_INSTRUMENTS];
  if (profile.includeCrypto !== false) {
    list.push(...CRYPTO_INSTRUMENTS);
  }
  if (profile.includeStocks) {
    list.push(...STOCK_INSTRUMENTS);
  }
  return list.map((s) => ({
    ...s,
    name: formatSymbolName(s.name, profile),
  }));
}

export function mergeWithAllForexBrokers(seedBrokers: BrokerInfo[]): BrokerInfo[] {
  const seedByKey = new Map<string, BrokerInfo>(seedBrokers.map((b) => [b.key, b]));
  const result: BrokerInfo[] = [];

  for (const profile of FOREX_BROKER_PROFILES) {
    const existing = seedByKey.get(profile.key);
    if (existing) {
      result.push(existing);
      seedByKey.delete(profile.key);
    } else {
      result.push({
        key: profile.key,
        name: profile.name,
        symbols: buildSymbolsForProfile(profile),
      });
    }
  }

  for (const leftover of seedByKey.values()) {
    result.push(leftover);
  }

  return result;
}
