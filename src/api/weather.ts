import { Lang } from '../i18n';
import {
  AQHI_STATIONS,
  Coords,
  DISTRICTS,
  Station,
  WEATHER_STATIONS,
  nearest,
} from '../data/stations';

const OPEN = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php';
const REGIONAL = 'https://data.weather.gov.hk/weatherAPI/hko_data/regional-weather';
const AQHI_RSS = {
  tc: 'https://www.aqhi.gov.hk/epd/ddata/html/out/aqhi_ind_rss_ChT.xml',
  en: 'https://www.aqhi.gov.hk/epd/ddata/html/out/aqhi_ind_rss_Eng.xml',
};

export const iconUrl = (n: number) => `https://www.hko.gov.hk/images/HKOWxIconOutline/pic${n}.png`;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function getText(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

/** 讀天文台嘅 CSV，回傳 { 站名(英文): 欄位陣列 } */
async function getCsv(name: string): Promise<{ time: string; rows: Record<string, string[]> }> {
  const text = await getText(`${REGIONAL}/${name}.csv`);
  const lines = text.trim().split(/\r?\n/).slice(1);
  const rows: Record<string, string[]> = {};
  let time = '';
  for (const line of lines) {
    const cols = line.split(',');
    if (cols.length < 3) continue;
    time = cols[0];
    rows[cols[1].trim()] = cols.slice(2).map((c) => c.trim());
  }
  return { time, rows };
}

const num = (s?: string) => {
  if (s === undefined || s === '' || s === 'N/A') return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

/** group = warnsum 嘅類別 key（例如 WTCSGNL / WRAIN），code = 實際信號（例如 TC8NE / WRAINR） */
export type Warning = { code: string; name: string; type?: string; group: string; actionCode?: string };

/** 由 code 推算類別，用嚟比對升級（warnsum key 缺失時後備） */
export function warningGroup(code: string): string {
  if (code.startsWith('TC')) return 'WTCSGNL';
  if (code.startsWith('WRAIN')) return 'WRAIN';
  if (code.startsWith('WFIRE')) return 'WFIRE';
  return code;
}

/** 同一類別入面嘅嚴重程度：數字越大越嚴重 */
export function warningLevel(code: string): number {
  const tc = /^TC(\d+)/.exec(code);
  if (tc) return Number(tc[1]);
  switch (code) {
    case 'WRAINA':
    case 'WFIREY':
      return 1;
    case 'WRAINR':
    case 'WFIRER':
      return 2;
    case 'WRAINB':
      return 3;
    default:
      return 1;
  }
}

export function parseWarnsum(warn: any): Warning[] {
  return Object.entries(warn ?? {})
    .filter(([, v]: any) => v && v.actionCode !== 'CANCEL')
    .map(([key, v]: any) => {
      const code = v.code ?? key;
      return { code, name: v.name, type: v.type, group: key || warningGroup(code), actionCode: v.actionCode };
    });
}

/** 輕量版：淨係攞警告（前景輪詢／背景任務用） */
export async function fetchWarnings(lang: Lang): Promise<Warning[]> {
  return parseWarnsum(await getJson<any>(`${OPEN}?dataType=warnsum&lang=${lang}`));
}

export type ForecastDay = {
  date: string; // YYYYMMDD
  week: string;
  weather: string;
  wind: string;
  min?: number;
  max?: number;
  rhMin?: number;
  rhMax?: number;
  icon: number;
  psr: string;
};

export type Today = {
  stationName: string;
  temp?: number;
  max?: number;
  min?: number;
  humidity?: number;
  humidityStation?: string;
  windDir?: string;
  windSpeed?: number;
  windGust?: number;
  icon?: number;
  uv?: { value: number; desc: string };
  rainMm?: number;
  rainDistrict?: string;
  aqhi?: { value: string; level: string; station: string };
  updated: Date;
  forecastDesc: string;
  forecastPeriod: string;
  outlook: string;
  generalSituation: string;
  warningMessages: string[];
  tcMessage: string;
};

export type WatchedPlaceInput = {
  id: string;
  label: string;
  stationEn: string;
  stationTc: string;
  lat: number;
  lon: number;
};

export type WatchedWeather = {
  id: string;
  label: string;
  stationName: string;
  temp?: number;
  humidity?: number;
  rainMm?: number;
  rainDistrict?: string;
};

export type WeatherBundle = {
  today: Today;
  forecast: ForecastDay[];
  forecastSituation: string;
  warnings: Warning[];
  watched: WatchedWeather[];
};

const name = (s: Station | undefined, lang: Lang) => (s ? (lang === 'tc' ? s.tc : s.en) : '');

function parseCsvTime(s: string): Date {
  // 202612031450 → 香港時間
  if (s.length < 12) return new Date();
  const iso = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:00+08:00`;
  return new Date(iso);
}

async function fetchAqhi(coords: Coords, lang: Lang): Promise<Today['aqhi']> {
  const xml = await getText(AQHI_RSS[lang]);
  // 例如：沙田 - 一般監測站: 5 中 - 2026年12月03日 / Sha Tin - General Stations: 5 Moderate - Thu...
  const re = /<description><!\[CDATA\[(.+?) - (.+?): (\d+\+?) (.+?) - /g;
  const found: Record<string, { value: string; level: string }> = {};
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const isGeneral = m[2].includes('一般') || m[2].includes('General');
    if (isGeneral) found[m[1].trim()] = { value: m[3], level: m[4] };
  }
  const st = nearest(coords, AQHI_STATIONS, (s) => !!found[lang === 'tc' ? s.tc : s.en]);
  if (!st) return undefined;
  const key = lang === 'tc' ? st.tc : st.en;
  return { ...found[key], station: key };
}

export async function fetchWeather(
  coords: Coords,
  lang: Lang,
  places: WatchedPlaceInput[] = [],
): Promise<WeatherBundle> {
  const [rh, flw, fnd, warn, temp, hum, wind, maxmin, aqhi] = await Promise.all([
    getJson<any>(`${OPEN}?dataType=rhrread&lang=${lang}`),
    getJson<any>(`${OPEN}?dataType=flw&lang=${lang}`),
    getJson<any>(`${OPEN}?dataType=fnd&lang=${lang}`),
    getJson<any>(`${OPEN}?dataType=warnsum&lang=${lang}`),
    getCsv('latest_1min_temperature').catch(() => null),
    getCsv('latest_1min_humidity').catch(() => null),
    getCsv('latest_10min_wind').catch(() => null),
    getCsv('latest_since_midnight_maxmin').catch(() => null),
    fetchAqhi(coords, lang).catch((e) => { console.warn("aqhi", e); return undefined; }),
  ]);

  const has = (csv: { rows: Record<string, string[]> } | null) => (s: Station) =>
    !!csv && !s.mountain && num(csv.rows[s.en]?.[0]) !== undefined;

  const tSt = nearest(coords, WEATHER_STATIONS, has(temp));
  const hSt = nearest(coords, WEATHER_STATIONS, has(hum));
  const wSt = nearest(coords, WEATHER_STATIONS, (s) => !!wind && !s.mountain && !!wind.rows[s.en]);
  const mSt = nearest(coords, WEATHER_STATIONS, has(maxmin));

  // 地區雨量
  const district = nearest(coords, DISTRICTS);
  const rainRow = (rh.rainfall?.data ?? []).find(
    (r: any) => r.place === district?.tc || r.place === district?.en,
  );

  // 如果 CSV 讀唔到，用 rhrread 嘅天文台總部數據頂上
  const rhTemp = (rh.temperature?.data ?? []).find((d: any) => d.place === name(tSt, lang));
  const fallbackTemp = rh.temperature?.data?.[1]?.value;
  const uvRow = rh.uvindex?.data?.[0];

  const wRow = wSt && wind ? wind.rows[wSt.en] : undefined;
  const mRow = mSt && maxmin ? maxmin.rows[mSt.en] : undefined;

  const today: Today = {
    stationName: name(tSt, lang) || (lang === 'tc' ? '香港天文台' : 'HK Observatory'),
    temp: (tSt && temp ? num(temp.rows[tSt.en][0]) : undefined) ?? rhTemp?.value ?? fallbackTemp,
    max: num(mRow?.[0]),
    min: num(mRow?.[1]),
    humidity: (hSt && hum ? num(hum.rows[hSt.en][0]) : undefined) ?? rh.humidity?.data?.[0]?.value,
    humidityStation: name(hSt, lang),
    windDir: wRow?.[0],
    windSpeed: num(wRow?.[1]),
    windGust: num(wRow?.[2]),
    icon: rh.icon?.[0],
    uv: uvRow ? { value: uvRow.value, desc: uvRow.desc } : undefined,
    rainMm: rainRow?.max,
    rainDistrict: name(district, lang),
    aqhi,
    updated: temp ? parseCsvTime(temp.time) : new Date(rh.updateTime ?? Date.now()),
    forecastDesc: flw.forecastDesc ?? '',
    forecastPeriod: flw.forecastPeriod ?? '',
    outlook: flw.outlook ?? '',
    generalSituation: flw.generalSituation ?? '',
    warningMessages: Array.isArray(rh.warningMessage) ? rh.warningMessage : [],
    tcMessage: Array.isArray(rh.tcmessage) ? rh.tcmessage.join('\n') : rh.tcmessage ?? '',
  };

  const forecast: ForecastDay[] = (fnd.weatherForecast ?? []).map((d: any) => ({
    date: d.forecastDate,
    week: d.week,
    weather: d.forecastWeather,
    wind: d.forecastWind,
    min: d.forecastMintemp?.value,
    max: d.forecastMaxtemp?.value,
    rhMin: d.forecastMinrh?.value,
    rhMax: d.forecastMaxrh?.value,
    icon: d.ForecastIcon,
    psr: d.PSR,
  }));

  const warnings = parseWarnsum(warn);

  // 用同一批天文台數據即時計算每個關注地區（屋企人等）嘅氣溫、濕度同過去一小時雨量
  const watched: WatchedWeather[] = places.map((p) => {
    const pc: Coords = { lat: p.lat, lon: p.lon };
    const pt = nearest(pc, WEATHER_STATIONS, has(temp));
    const ph = nearest(pc, WEATHER_STATIONS, has(hum));
    const pd = nearest(pc, DISTRICTS);
    const pRain = (rh.rainfall?.data ?? []).find((r: any) => r.place === pd?.tc || r.place === pd?.en);
    const pRhTemp = (rh.temperature?.data ?? []).find(
      (d: any) => d.place === p.stationTc || d.place === p.stationEn || d.place === name(pt, lang),
    );
    return {
      id: p.id,
      label: p.label,
      stationName: lang === 'tc' ? p.stationTc : p.stationEn,
      temp: (temp ? num(temp.rows[p.stationEn]?.[0]) : undefined) ?? (pt && temp ? num(temp.rows[pt.en]?.[0]) : undefined) ?? pRhTemp?.value,
      humidity: (hum ? num(hum.rows[p.stationEn]?.[0]) : undefined) ?? (ph && hum ? num(hum.rows[ph.en]?.[0]) : undefined),
      rainMm: pRain?.max ?? 0,
      rainDistrict: name(pd, lang),
    };
  });

  return { today, forecast, forecastSituation: fnd.generalSituation ?? '', warnings, watched };
}

/** 警告顏色 */
export function warningColor(code: string): string {
  if (code.startsWith('TC10') || code === 'WRAINB' || code === 'TC9') return '#111';
  if (code === 'WRAINR' || code.startsWith('TC8')) return '#c62828';
  if (code === 'WRAINA' || code === 'WFIREY' || code === 'TC3') return '#ef8f00';
  if (code === 'WFIRER') return '#c62828';
  if (code === 'WHOT') return '#d84315';
  if (code === 'WCOLD' || code === 'WFROST') return '#1565c0';
  return '#455a64';
}
