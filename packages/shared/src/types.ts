export interface UserSession {
  name: string;
  email: string;
  role: "admin" | "user";
  verified: boolean;
  active: boolean;
}

export interface SymbolInfo {
  name: string;
  digits: number;
  desc: string;
  cat: string;
  core?: boolean;
}

export interface BrokerInfo {
  key: string;
  name: string;
  symbols: SymbolInfo[];
}

// [unixSec, open, high, low, close, volume]
export type BarTuple = [number, number, number, number, number, number];

export interface QuoteData {
  time: number;
  bid: number;
  ask: number;
  prev?: number;
  bars: Record<string, BarTuple>;
}

export interface QuoteEntry {
  broker: string;
  symbol: string;
  q: QuoteData;
}

export interface AlertRuleSrv {
  Id: string;
  User: string;
  Broker: string;
  Symbol: string;
  Tf: string;
  Left: string;
  LeftLen: number;
  Op: string;
  Right: string;
  RightLen: number;
  Value: number;
  Value2: number;
  Trigger: string;
  Expires: number;
  Email: boolean;
  Title: string;
  Message: string;
  Active: boolean;
  Created: number;
  FiredCount: number;
  LastFired?: number;
}

export interface AlertEventSrv {
  Id: string;
  AlertId: string;
  User: string;
  Broker: string;
  Symbol: string;
  Title: string;
  Text: string;
  Price: number;
  Time: number;
}

export interface ChatMessageSrv {
  Id: string;
  User: string;
  Text: string;
  Time: number;
}

export interface IdeaItem {
  id: string;
  user: string;
  title: string;
  text: string;
  dir: "long" | "short" | "neutral";
  symbol: string;
  broker: string;
  tf: string;
  img: boolean;
  time: number;
  likes: number;
  liked?: boolean;
}

export interface CalendarEvent {
  id: number;
  t: number;
  cur: string;
  cc: string;
  title: string;
  imp: number;
  act: string;
  fc: string;
  prev: string;
  rev: string;
  eff: number;
  code: string;
}

export interface MeshTraceContext {
  requestId: string;
  traceId: string;
  spanId: string;
  sourceService: string;
}
