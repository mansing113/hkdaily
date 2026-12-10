import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 市場指標（免 API key 公開數據）：
 *  - 指數：Yahoo Finance chart API（query1 → query2 後備）
 *  - 美元/港元：Yahoo（HKD=X），失敗就用 open.er-api.com
 * 有 5 分鐘記憶體 cache；全部失敗時退回上次成功嘅數據（標記 stale）。
 */

export type MarketKey = 'hsi' | 'hscei' | 'hstech' | 'usdhkd';
export const MARKET_KEYS: MarketKey[] = ['hsi', 'hscei', 'hstech', 'usdhkd'];

export type MarketQuote = {
  key: MarketKey;
  price: number;
  prevClose?: number;
  change?: number;
  changePct?: number;
  time?: string; // ISO
  stale?: boolean;
};

const SYMBOLS: Record<MarketKey, string> = {
  hsi: '^HSI',
  hscei: '^HSCE',
  hstech: 'HSTECH.HK',
  usdhkd: 'HKD=X',
};

const YAHOO_HOSTS = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
const FX_FALLBACK = 'https://open.er-api.com/v6/latest/USD';
const TTL = 5 * 60 * 1000;
const K_LAST = 'markets.last.v1';

async function getJson(url: string, ms = 8000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function yahoo(key: MarketKey): Promise<MarketQuote> {
  let lastErr: unknown;
  for (const host of YAHOO_HOSTS) {
    try {
      const j = await getJson(`${host}/v8/finance/chart/${encodeURIComponent(SYMBOLS[key])}?range=1d&interval=15m`);
      const meta = j?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      if (!Number.isFinite(price)) throw new Error('no price');
      const prev = Number(meta.chartPreviousClose ?? meta.previousClose);
      const hasPrev = Number.isFinite(prev) && prev > 0;
      return {
        key,
        price,
        prevClose: hasPrev ? prev : undefined,
        change: hasPrev ? price - prev : undefined,
        changePct: hasPrev ? ((price - prev) / prev) * 100 : undefined,
        time: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : undefined,
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

async function fxFallback(): Promise<MarketQuote> {
  const j = await getJson(FX_FALLBACK);
  const price = Number(j?.rates?.HKD);
  if (!Number.isFinite(price)) throw new Error('no HKD rate');
  return { key: 'usdhkd', price, time: j.time_last_update_unix ? new Date(j.time_last_update_unix * 1000).toISOString() : undefined };
}

let mem: { at: number; quotes: MarketQuote[] } | null = null;
let inflight: Promise<MarketQuote[]> | null = null;

async function loadLast(): Promise<Partial<Record<MarketKey, MarketQuote>>> {
  try {
    const s = await AsyncStorage.getItem(K_LAST);
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
}

export async function fetchMarkets(force = false): Promise<MarketQuote[]> {
  if (!force && mem && Date.now() - mem.at < TTL) return mem.quotes;
  if (inflight) return inflight;
  inflight = (async () => {
    const res = await Promise.allSettled(
      MARKET_KEYS.map((k) => (k === 'usdhkd' ? yahoo(k).catch(() => fxFallback()) : yahoo(k))),
    );
    const last = await loadLast();
    const fresh: Partial<Record<MarketKey, MarketQuote>> = {};
    const quotes: MarketQuote[] = [];
    MARKET_KEYS.forEach((k, i) => {
      const r = res[i];
      if (r.status === 'fulfilled') {
        fresh[k] = r.value;
        quotes.push(r.value);
      } else if (last[k]) {
        quotes.push({ ...last[k]!, stale: true });
      }
    });
    if (!quotes.length) throw new Error('markets unavailable');
    if (Object.keys(fresh).length) {
      AsyncStorage.setItem(K_LAST, JSON.stringify({ ...last, ...fresh })).catch(() => {});
    }
    mem = { at: Date.now(), quotes };
    return quotes;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

const group3 = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function fmtPrice(q: MarketQuote): string {
  if (q.key === 'usdhkd') return q.price.toFixed(4);
  const [i, d] = q.price.toFixed(2).split('.');
  return `${group3(i)}.${d}`;
}

export function fmtChange(q: MarketQuote): string {
  if (q.change === undefined || q.changePct === undefined) return '—';
  const sign = q.change > 0 ? '+' : q.change < 0 ? '−' : '';
  const abs = Math.abs(q.change);
  const ch = q.key === 'usdhkd' ? abs.toFixed(4) : group3(abs.toFixed(2).split('.')[0]) + '.' + abs.toFixed(2).split('.')[1];
  return `${sign}${ch} (${sign}${Math.abs(q.changePct).toFixed(2)}%)`;
}
