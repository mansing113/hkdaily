import { Lang } from '../i18n';
import { FavoriteStop } from '../store';

/**
 * 香港公共交通實時到站（全部使用香港政府／巴士公司／港鐵官方免費免 Key 開放 API）：
 *  - 九巴 KMB: https://data.etabus.gov.hk/v1/transport/kmb/...
 *  - 城巴 CTB: https://rt.data.gov.hk/v2/transport/citybus/...
 *  - 港鐵 MTR: https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php
 */

export type StopOption = {
  stopId: string;
  nameTc: string;
  nameEn: string;
  seq: number;
};

export type EtaEntry = {
  minutes: number | null; // null = 未有班次／尾班車已過
  timeStr?: string;
  dest: string;
  remark?: string;
  platform?: string;
};

export type StopEtaResult = {
  stop: FavoriteStop;
  entries: EtaEntry[];
  error?: boolean;
};

const KMB = 'https://data.etabus.gov.hk/v1/transport/kmb';
const CTB = 'https://rt.data.gov.hk/v2/transport/citybus';
const MTR = 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php';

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

function minsUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const ts = new Date(iso.replace(' ', 'T') + (iso.includes('+') || iso.includes('Z') ? '' : '+08:00')).getTime();
  if (!Number.isFinite(ts)) return null;
  return Math.max(0, Math.round((ts - Date.now()) / 60000));
}

// ───────────────────── 港鐵主要路線與車站 ─────────────────────
export type MtrStation = { code: string; tc: string; en: string };
export type MtrLine = { code: string; tc: string; en: string; stations: MtrStation[] };

export const MTR_LINES: MtrLine[] = [
  {
    code: 'TWL', tc: '荃灣綫', en: 'Tsuen Wan Line',
    stations: [
      { code: 'CEN', tc: '中環', en: 'Central' }, { code: 'ADM', tc: '金鐘', en: 'Admiralty' },
      { code: 'TST', tc: '尖沙咀', en: 'Tsim Sha Tsui' }, { code: 'JOR', tc: '佐敦', en: 'Jordan' },
      { code: 'YMT', tc: '油麻地', en: 'Yau Ma Tei' }, { code: 'MOK', tc: '旺角', en: 'Mong Kok' },
      { code: 'PRE', tc: '太子', en: 'Prince Edward' }, { code: 'SSP', tc: '深水埗', en: 'Sham Shui Po' },
      { code: 'CSW', tc: '長沙灣', en: 'Cheung Sha Wan' }, { code: 'LCK', tc: '荔枝角', en: 'Lai Chi Kok' },
      { code: 'MEF', tc: '美孚', en: 'Mei Foo' }, { code: 'LAK', tc: '荔景', en: 'Lai King' },
      { code: 'KWF', tc: '葵芳', en: 'Kwai Fong' }, { code: 'KWH', tc: '葵興', en: 'Kwai Hing' },
      { code: 'TWH', tc: '大窩口', en: 'Tai Wo Hau' }, { code: 'TSW', tc: '荃灣', en: 'Tsuen Wan' },
    ],
  },
  {
    code: 'KTL', tc: '觀塘綫', en: 'Kwun Tong Line',
    stations: [
      { code: 'WHA', tc: '黃埔', en: 'Whampoa' }, { code: 'HOM', tc: '何文田', en: 'Ho Man Tin' },
      { code: 'YMT', tc: '油麻地', en: 'Yau Ma Tei' }, { code: 'MOK', tc: '旺角', en: 'Mong Kok' },
      { code: 'PRE', tc: '太子', en: 'Prince Edward' }, { code: 'SKM', tc: '石硤尾', en: 'Shek Kip Mei' },
      { code: 'KOT', tc: '九龍塘', en: 'Kowloon Tong' }, { code: 'LOF', tc: '樂富', en: 'Lok Fu' },
      { code: 'WTS', tc: '黃大仙', en: 'Wong Tai Sin' }, { code: 'DIH', tc: '鑽石山', en: 'Diamond Hill' },
      { code: 'CHH', tc: '彩虹', en: 'Choi Hung' }, { code: 'KOB', tc: '九龍灣', en: 'Kowloon Bay' },
      { code: 'NTK', tc: '牛頭角', en: 'Ngau Tau Kok' }, { code: 'KWT', tc: '觀塘', en: 'Kwun Tong' },
      { code: 'LAT', tc: '藍田', en: 'Lam Tin' }, { code: 'YAT', tc: '油塘', en: 'Yau Tong' },
      { code: 'TIK', tc: '調景嶺', en: 'Tiu Keng Leng' },
    ],
  },
  {
    code: 'ISL', tc: '港島綫', en: 'Island Line',
    stations: [
      { code: 'KET', tc: '堅尼地城', en: 'Kennedy Town' }, { code: 'HKU', tc: '香港大學', en: 'HKU' },
      { code: 'SYP', tc: '西營盤', en: 'Sai Ying Pun' }, { code: 'SHW', tc: '上環', en: 'Sheung Wan' },
      { code: 'CEN', tc: '中環', en: 'Central' }, { code: 'ADM', tc: '金鐘', en: 'Admiralty' },
      { code: 'WAC', tc: '灣仔', en: 'Wan Chai' }, { code: 'CAB', tc: '銅鑼灣', en: 'Causeway Bay' },
      { code: 'TIH', tc: '天后', en: 'Tin Hau' }, { code: 'FOH', tc: '炮台山', en: 'Fortress Hill' },
      { code: 'NOP', tc: '北角', en: 'North Point' }, { code: 'QUB', tc: '鰂魚涌', en: 'Quarry Bay' },
      { code: 'TAK', tc: '太古', en: 'Tai Koo' }, { code: 'SWH', tc: '西灣河', en: 'Sai Wan Ho' },
      { code: 'SKW', tc: '筲箕灣', en: 'Shau Kei Wan' }, { code: 'HFC', tc: '杏花邨', en: 'Heng Fa Chuen' },
      { code: 'CHW', tc: '柴灣', en: 'Chai Wan' },
    ],
  },
  {
    code: 'TML', tc: '屯馬綫', en: 'Tuen Ma Line',
    stations: [
      { code: 'WKS', tc: '烏溪沙', en: 'Wu Kai Sha' }, { code: 'MOS', tc: '馬鞍山', en: 'Ma On Shan' },
      { code: 'HEO', tc: '恆安', en: 'Heng On' }, { code: 'TSH', tc: '大水坑', en: 'Tai Shui Hang' },
      { code: 'SHM', tc: '石門', en: 'Shek Mun' }, { code: 'CIO', tc: '第一城', en: 'City One' },
      { code: 'STW', tc: '沙田圍', en: 'Sha Tin Wai' }, { code: 'CKT', tc: '車公廟', en: 'Che Kung Temple' },
      { code: 'TAW', tc: '大圍', en: 'Tai Wai' }, { code: 'HIK', tc: '顯徑', en: 'Hin Keng' },
      { code: 'DIH', tc: '鑽石山', en: 'Diamond Hill' }, { code: 'KAT', tc: '啟德', en: 'Kai Tak' },
      { code: 'SUW', tc: '宋皇臺', en: 'Sung Wong Toi' }, { code: 'TKW', tc: '土瓜灣', en: 'To Kwa Wan' },
      { code: 'HOM', tc: '何文田', en: 'Ho Man Tin' }, { code: 'HUH', tc: '紅磡', en: 'Hung Hom' },
      { code: 'ETS', tc: '尖東', en: 'East Tsim Sha Tsui' }, { code: 'AUS', tc: '柯士甸', en: 'Austin' },
      { code: 'NAC', tc: '南昌', en: 'Nam Cheong' }, { code: 'MEF', tc: '美孚', en: 'Mei Foo' },
      { code: 'TWW', tc: '荃灣西', en: 'Tsuen Wan West' }, { code: 'KSR', tc: '錦上路', en: 'Kam Sheung Road' },
      { code: 'YUL', tc: '元朗', en: 'Yuen Long' }, { code: 'LOP', tc: '朗屏', en: 'Long Ping' },
      { code: 'TIS', tc: '天水圍', en: 'Tin Shui Wai' }, { code: 'SIH', tc: '兆康', en: 'Siu Hong' },
      { code: 'TUM', tc: '屯門', en: 'Tuen Mun' },
    ],
  },
  {
    code: 'EAL', tc: '東鐵綫', en: 'East Rail Line',
    stations: [
      { code: 'ADM', tc: '金鐘', en: 'Admiralty' }, { code: 'EXC', tc: '會展', en: 'Exhibition Centre' },
      { code: 'HUH', tc: '紅磡', en: 'Hung Hom' }, { code: 'MKK', tc: '旺角東', en: 'Mong Kok East' },
      { code: 'KOT', tc: '九龍塘', en: 'Kowloon Tong' }, { code: 'TAW', tc: '大圍', en: 'Tai Wai' },
      { code: 'SHT', tc: '沙田', en: 'Sha Tin' }, { code: 'FOT', tc: '火炭', en: 'Fo Tan' },
      { code: 'UNI', tc: '大學', en: 'University' }, { code: 'TAP', tc: '大埔墟', en: 'Tai Po Market' },
      { code: 'TWO', tc: '太和', en: 'Tai Wo' }, { code: 'FAN', tc: '粉嶺', en: 'Fanling' },
      { code: 'SHS', tc: '上水', en: 'Sheung Shui' }, { code: 'LOW', tc: '羅湖', en: 'Lo Wu' },
      { code: 'LMC', tc: '落馬洲', en: 'Lok Ma Chau' },
    ],
  },
  {
    code: 'TKL', tc: '將軍澳綫', en: 'Tseung Kwan O Line',
    stations: [
      { code: 'NOP', tc: '北角', en: 'North Point' }, { code: 'QUB', tc: '鰂魚涌', en: 'Quarry Bay' },
      { code: 'YAT', tc: '油塘', en: 'Yau Tong' }, { code: 'TIK', tc: '調景嶺', en: 'Tiu Keng Leng' },
      { code: 'TKO', tc: '將軍澳', en: 'Tseung Kwan O' }, { code: 'LHP', tc: '康城', en: 'LOHAS Park' },
      { code: 'HAH', tc: '坑口', en: 'Hang Hau' }, { code: 'POA', tc: '寶琳', en: 'Po Lam' },
    ],
  },
  {
    code: 'TCL', tc: '東涌綫', en: 'Tung Chung Line',
    stations: [
      { code: 'HOK', tc: '香港', en: 'Hong Kong' }, { code: 'KOW', tc: '九龍', en: 'Kowloon' },
      { code: 'OLY', tc: '奧運', en: 'Olympic' }, { code: 'NAC', tc: '南昌', en: 'Nam Cheong' },
      { code: 'LAK', tc: '荔景', en: 'Lai King' }, { code: 'TSY', tc: '青衣', en: 'Tsing Yi' },
      { code: 'SUN', tc: '欣澳', en: 'Sunny Bay' }, { code: 'TUC', tc: '東涌', en: 'Tung Chung' },
    ],
  },
  {
    code: 'SIL', tc: '南港島綫', en: 'South Island Line',
    stations: [
      { code: 'ADM', tc: '金鐘', en: 'Admiralty' }, { code: 'OCP', tc: '海洋公園', en: 'Ocean Park' },
      { code: 'WCH', tc: '黃竹坑', en: 'Wong Chuk Hang' }, { code: 'LET', tc: '利東', en: 'Lei Tung' },
      { code: 'SOH', tc: '海怡半島', en: 'South Horizons' },
    ],
  },
];

const MTR_STATION_MAP: Record<string, MtrStation> = {};
for (const line of MTR_LINES) {
  for (const s of line.stations) MTR_STATION_MAP[s.code] = s;
}

export function mtrLineName(code: string, lang: Lang): string {
  const l = MTR_LINES.find((x) => x.code === code);
  return l ? (lang === 'tc' ? l.tc : l.en) : code;
}

function mtrStationName(code: string, lang: Lang): string {
  const s = MTR_STATION_MAP[code];
  return s ? (lang === 'tc' ? s.tc : s.en) : code;
}

// ───────────────────── 查詢巴士路線車站列表 ─────────────────────
const stopNameCache = new Map<string, { tc: string; en: string }>();

async function fetchBusStopName(operator: 'kmb' | 'ctb', stopId: string): Promise<{ tc: string; en: string }> {
  const key = `${operator}:${stopId}`;
  const hit = stopNameCache.get(key);
  if (hit) return hit;
  try {
    const url = operator === 'kmb' ? `${KMB}/stop/${stopId}` : `${CTB}/stop/${stopId}`;
    const j = await getJson(url);
    const d = j?.data;
    const out = { tc: d?.name_tc || stopId, en: d?.name_en || stopId };
    stopNameCache.set(key, out);
    return out;
  } catch {
    return { tc: stopId, en: stopId };
  }
}

export async function fetchBusRouteStops(
  operator: 'kmb' | 'ctb',
  rawRoute: string,
  bound: 'O' | 'I',
): Promise<{ destTc: string; destEn: string; stops: StopOption[] }> {
  const route = rawRoute.trim().toUpperCase();
  const dir = bound === 'O' ? 'outbound' : 'inbound';
  const [routeInfo, rs] = await Promise.all([
    getJson(operator === 'kmb' ? `${KMB}/route/${route}/${dir}/1` : `${CTB}/route/CTB/${route}`).catch(() => null),
    getJson(operator === 'kmb' ? `${KMB}/route-stop/${route}/${dir}/1` : `${CTB}/route-stop/CTB/${route}/${dir}`),
  ]);
  const list: any[] = Array.isArray(rs?.data) ? rs.data : [];
  if (!list.length) throw new Error('no stops');
  const destTc =
    operator === 'kmb'
      ? routeInfo?.data?.dest_tc || ''
      : bound === 'O'
        ? routeInfo?.data?.dest_tc || ''
        : routeInfo?.data?.orig_tc || '';
  const destEn =
    operator === 'kmb'
      ? routeInfo?.data?.dest_en || ''
      : bound === 'O'
        ? routeInfo?.data?.dest_en || ''
        : routeInfo?.data?.orig_en || '';

  // 分批查站名（最多 40 個站，避免一次發太多請求）
  const slice = list.slice(0, 40);
  const names = await Promise.all(slice.map((x) => fetchBusStopName(operator, x.stop)));
  const stops: StopOption[] = slice.map((x, i) => ({
    stopId: x.stop,
    nameTc: names[i].tc,
    nameEn: names[i].en,
    seq: Number(x.seq) || i + 1,
  }));
  return { destTc, destEn, stops };
}

// ───────────────────── 查詢實時到站 ETA ─────────────────────
export async function fetchStopEta(stop: FavoriteStop, lang: Lang): Promise<StopEtaResult> {
  try {
    if (stop.operator === 'mtr') {
      const j = await getJson(`${MTR}?line=${encodeURIComponent(stop.route)}&sta=${encodeURIComponent(stop.stopId)}&lang=${lang === 'tc' ? 'TC' : 'EN'}`);
      const key = `${stop.route}-${stop.stopId}`;
      const block = j?.data?.[key];
      const up: any[] = Array.isArray(block?.UP) ? block.UP : [];
      const down: any[] = Array.isArray(block?.DOWN) ? block.DOWN : [];
      const list = stop.bound === 'UP' ? up : stop.bound === 'DOWN' ? down : [...up.slice(0, 2), ...down.slice(0, 2)];
      const entries: EtaEntry[] = list.slice(0, 4).map((t) => ({
        minutes: minsUntil(t.time),
        timeStr: t.time ? String(t.time).slice(11, 16) : undefined,
        dest: mtrStationName(t.dest, lang),
        platform: t.plat ? String(t.plat) : undefined,
      }));
      return { stop, entries };
    }

    const url =
      stop.operator === 'kmb'
        ? `${KMB}/eta/${encodeURIComponent(stop.stopId)}/${encodeURIComponent(stop.route)}/${stop.serviceType || '1'}`
        : `${CTB}/eta/CTB/${encodeURIComponent(stop.stopId)}/${encodeURIComponent(stop.route)}`;
    const j = await getJson(url);
    const raw: any[] = Array.isArray(j?.data) ? j.data : [];
    const filtered = stop.bound ? raw.filter((x) => !x.dir || x.dir === stop.bound) : raw;
    const entries: EtaEntry[] = filtered.slice(0, 3).map((x) => ({
      minutes: minsUntil(x.eta),
      timeStr: x.eta ? String(x.eta).slice(11, 16) : undefined,
      dest: (lang === 'tc' ? x.dest_tc : x.dest_en) || (lang === 'tc' ? stop.destTc : stop.destEn) || '',
      remark: (lang === 'tc' ? x.rmk_tc : x.rmk_en) || undefined,
    }));
    return { stop, entries };
  } catch {
    return { stop, entries: [], error: true };
  }
}

export async function fetchAllEtas(stops: FavoriteStop[], lang: Lang): Promise<StopEtaResult[]> {
  if (!stops.length) return [];
  return Promise.all(stops.map((s) => fetchStopEta(s, lang)));
}

export function fmtEta(e: EtaEntry, lang: Lang): string {
  if (e.minutes === null) return e.remark || (lang === 'tc' ? '未有班次' : 'No ETA');
  if (e.minutes === 0) return lang === 'tc' ? '即將到達' : 'Arriving';
  return lang === 'tc' ? `${e.minutes} 分鐘` : `${e.minutes} min`;
}

export function operatorLabel(op: FavoriteStop['operator'], lang: Lang): string {
  if (op === 'kmb') return lang === 'tc' ? '九巴' : 'KMB';
  if (op === 'ctb') return lang === 'tc' ? '城巴' : 'CTB';
  return lang === 'tc' ? '港鐵' : 'MTR';
}
