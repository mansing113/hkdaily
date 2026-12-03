import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WeatherBundle, fetchWeather } from './src/api/weather';
import { scheduleDaily } from './src/briefing';
import { C } from './src/components';
import { t } from './src/i18n';
import { ForecastScreen, NewsScreen, SavedScreen, SettingsScreen, TodayScreen, WeatherState } from './src/screens';
import { AppProvider, useApp } from './src/store';

type Tab = 'today' | 'forecast' | 'news' | 'saved' | 'settings';

function useWeather(): WeatherState {
  const { loc, settings, ready } = useApp();
  const [data, setData] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setData(await fetchWeather(loc.coords, settings.lang));
    } catch (e) {
      console.warn(e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [loc.coords, settings.lang]);

  useEffect(() => {
    if (ready && loc.status !== 'locating') refresh();
  }, [ready, loc.status, refresh]);

  // 由背景返嚟 app 就自動更新
  const last = useRef(Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && Date.now() - last.current > 5 * 60 * 1000) {
        last.current = Date.now();
        refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  return { data, loading, error, refresh };
}

function Main() {
  const { settings, ready } = useApp();
  const s = t(settings.lang);
  const [tab, setTab] = useState<Tab>('today');
  const weather = useWeather();

  // 每次有新天氣數據或改咗設定，就重新排定每日通知
  useEffect(() => {
    if (!ready) return;
    scheduleDaily(settings, weather.data).catch((e) => console.warn('notify', e));
  }, [ready, settings.notifyEnabled, settings.notifyHour, settings.notifyMinute, settings.lang, weather.data]);

  const tabs: { key: Tab; label: string; glyph: string }[] = [
    { key: 'today', label: s.tabToday, glyph: '◐' },
    { key: 'forecast', label: s.tabForecast, glyph: '▤' },
    { key: 'news', label: s.tabNews, glyph: '▦' },
    { key: 'saved', label: s.tabSaved, glyph: '★' },
    { key: 'settings', label: s.tabSettings, glyph: '⚙︎' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        {tab === 'today' && <TodayScreen weather={weather} />}
        {tab === 'forecast' && <ForecastScreen weather={weather} />}
        {tab === 'news' && <NewsScreen />}
        {tab === 'saved' && <SavedScreen />}
        {tab === 'settings' && <SettingsScreen weather={weather} />}
      </View>
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff', borderTopWidth: 0.5, borderTopColor: C.line }}>
        <View style={{ flexDirection: 'row', paddingTop: 6 }}>
          {tabs.map((x) => {
            const on = tab === x.key;
            return (
              <Pressable key={x.key} onPress={() => setTab(x.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                <Text style={{ fontSize: 20, color: on ? C.accent : '#9ca3af' }}>{x.glyph}</Text>
                <Text style={{ fontSize: 11, color: on ? C.accent : '#6b7280', fontWeight: on ? '700' : '500' }}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Main />
      </AppProvider>
    </SafeAreaProvider>
  );
}
