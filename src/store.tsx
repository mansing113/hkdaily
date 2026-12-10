import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Category, NewsItem } from './api/news';
import { Coords, DEFAULT_COORDS } from './data/stations';
import { Lang } from './i18n';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type BriefingStyle = 'anchor' | 'driver' | 'spicy';
export type LlmProvider = 'none' | 'openai' | 'gemini';
export type FontScale = 1 | 1.15 | 1.3 | 1.5;

export type WatchedPlace = {
  id: string;
  label: string;
  stationEn: string;
  stationTc: string;
  lat: number;
  lon: number;
};

export type WhatsAppTemplate = {
  id: string;
  name: string;
  phone?: string;
  body: string;
};

export type FavoriteStop = {
  id: string;
  operator: 'kmb' | 'ctb' | 'mtr';
  /** 巴士路線（如 1A / 968）或港鐵路線代碼（如 TWL / KTL） */
  route: string;
  /** 巴士方向：O = outbound, I = inbound；港鐵方向：UP / DOWN / BOTH */
  bound?: string;
  serviceType?: string;
  stopId: string;
  stopNameTc: string;
  stopNameEn: string;
  destTc?: string;
  destEn?: string;
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'rain-family',
    name: '落雨提屋企人',
    body: '【每日香港】{place}而家 {temp}°C，{rain}。{tip} 出門記得帶遮呀！',
  },
  {
    id: 'daily-summary',
    name: '每日天氣摘要',
    body: '早晨！{date} {place}而家 {temp}°C（濕度 {humidity}%），{rain}。{warnings}\n出門提點：{tip}',
  },
  {
    id: 'cold-alert',
    name: '轉涼著衫提點',
    body: '{place}而家 {temp}°C，記得著多件衫唔好冷親！{tip}',
  },
];

export type Settings = {
  lang: Lang;
  notifyEnabled: boolean;
  notifyHour: number;
  notifyMinute: number;
  /** 天氣警告即時通知（新警告／升級先通知） */
  warningNotifyEnabled: boolean;
  /** 出門一句話提點定時通知 */
  outingNotifyEnabled: boolean;
  outingNotifyHour: number;
  outingNotifyMinute: number;
  homeCategories: Category[];
  /** 今日頁顯示市場行情卡 */
  showMarkets: boolean;
  themeMode: ThemeMode;
  fontScale: FontScale;
  /** 視障／弱視無障礙友善模式（總開關） */
  a11yMode: boolean;
  /** 純黑高對比模式 */
  highContrast: boolean;
  /** 開 App 載入天氣後自動朗讀 */
  autoReadOnOpen: boolean;
  /** 觸覺震動回饋 */
  hapticFeedback: boolean;
  speechRate: number;
  speechPitch: number;
  speechVoiceTc?: string;
  speechVoiceEn?: string;
  briefingStyle: BriefingStyle;
  /** 用戶已確認啟用「暴躁街坊微辣版」 */
  spicyUnlocked: boolean;
  llmProvider: LlmProvider;
  /** 留空用預設模型 */
  llmModel: string;
  /** 多地區關注（自己＋屋企人） */
  watchedPlaces: WatchedPlace[];
  /** 一鍵 WhatsApp 自訂範本 */
  whatsappTemplates: WhatsAppTemplate[];
  /** 實時到站收藏站點（九巴／城巴／港鐵） */
  favoriteStops: FavoriteStop[];
};

export const DEFAULT_SETTINGS: Settings = {
  lang: 'tc',
  notifyEnabled: true,
  notifyHour: 7,
  notifyMinute: 30,
  warningNotifyEnabled: true,
  outingNotifyEnabled: true,
  outingNotifyHour: 8,
  outingNotifyMinute: 0,
  homeCategories: ['local', 'international', 'finance'],
  showMarkets: true,
  themeMode: 'auto',
  fontScale: 1,
  a11yMode: false,
  highContrast: false,
  autoReadOnOpen: false,
  hapticFeedback: false,
  speechRate: 1.0,
  speechPitch: 1.0,
  briefingStyle: 'anchor',
  spicyUnlocked: false,
  llmProvider: 'none',
  llmModel: '',
  watchedPlaces: [],
  whatsappTemplates: DEFAULT_WHATSAPP_TEMPLATES,
  favoriteStops: [],
};

type LocState = { coords: Coords; status: 'locating' | 'ok' | 'default' };

type Ctx = {
  ready: boolean;
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  saved: NewsItem[];
  toggleSaved: (item: NewsItem) => void;
  isSaved: (id: string) => boolean;
  loc: LocState;
  relocate: () => Promise<void>;
  /** LLM API Key（存喺 SecureStore，唔會同普通設定一齊明文儲存） */
  llmKey: string;
  setLlmKey: (k: string) => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);
export const K_SETTINGS = 'settings.v1';
const K_SAVED = 'saved.v1';
const K_LLM_KEY = 'llm.apiKey';

/** 背景任務等無 React 環境都用得 */
export async function loadSettings(): Promise<Settings> {
  try {
    const s = await AsyncStorage.getItem(K_SETTINGS);
    if (s) return { ...DEFAULT_SETTINGS, ...JSON.parse(s) };
  } catch {}
  return DEFAULT_SETTINGS;
}

const secret = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState<NewsItem[]>([]);
  const [loc, setLoc] = useState<LocState>({ coords: DEFAULT_COORDS, status: 'locating' });
  const [llmKey, setKeyState] = useState('');

  const relocate = useCallback(async () => {
    setLoc((l) => ({ ...l, status: 'locating' }));
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('denied');
      const last = await Location.getLastKnownPositionAsync();
      if (last) setLoc({ coords: { lat: last.coords.latitude, lon: last.coords.longitude }, status: 'ok' });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLoc({ coords: { lat: pos.coords.latitude, lon: pos.coords.longitude }, status: 'ok' });
    } catch {
      setLoc((l) => (l.status === 'ok' ? l : { coords: DEFAULT_COORDS, status: 'default' }));
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [s, b] = await Promise.all([AsyncStorage.getItem(K_SETTINGS), AsyncStorage.getItem(K_SAVED)]);
        if (s) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(s) });
        if (b) setSaved(JSON.parse(b));
      } catch {}
      try {
        setKeyState((await secret.get(K_LLM_KEY)) ?? '');
      } catch {}
      setReady(true);
    })();
    // 初始 loc 已經係 'locating'，呢度只係開始定位（結果喺 await 後先 set）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    relocate();
  }, [relocate]);

  const update = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...p };
      AsyncStorage.setItem(K_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const setLlmKey = useCallback(async (k: string) => {
    const v = k.trim();
    setKeyState(v);
    try {
      if (v) await secret.set(K_LLM_KEY, v);
      else await secret.del(K_LLM_KEY);
    } catch (e) {
      console.warn('llm key', e);
    }
  }, []);

  const toggleSaved = useCallback((item: NewsItem) => {
    setSaved((prev) => {
      const next = prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [item, ...prev];
      AsyncStorage.setItem(K_SAVED, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const isSaved = useCallback((id: string) => saved.some((x) => x.id === id), [saved]);

  return (
    <AppCtx.Provider value={{ ready, settings, update, saved, toggleSaved, isSaved, loc, relocate, llmKey, setLlmKey }}>
      {children}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
