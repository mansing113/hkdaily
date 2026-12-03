import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Category, NewsItem } from './api/news';
import { Coords, DEFAULT_COORDS } from './data/stations';
import { Lang } from './i18n';

export type Settings = {
  lang: Lang;
  notifyEnabled: boolean;
  notifyHour: number;
  notifyMinute: number;
  homeCategories: Category[];
  speechRate: number;
};

const DEFAULT_SETTINGS: Settings = {
  lang: 'tc',
  notifyEnabled: true,
  notifyHour: 7,
  notifyMinute: 30,
  homeCategories: ['local', 'international'],
  speechRate: 1.0,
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
};

const AppCtx = createContext<Ctx | null>(null);
const K_SETTINGS = 'settings.v1';
const K_SAVED = 'saved.v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState<NewsItem[]>([]);
  const [loc, setLoc] = useState<LocState>({ coords: DEFAULT_COORDS, status: 'locating' });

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
      setReady(true);
    })();
    relocate();
  }, [relocate]);

  const update = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...p };
      AsyncStorage.setItem(K_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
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
    <AppCtx.Provider value={{ ready, settings, update, saved, toggleSaved, isSaved, loc, relocate }}>
      {children}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
