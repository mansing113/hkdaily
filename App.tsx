import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WeatherBundle, fetchWarnings, fetchWeather } from './src/api/weather';
import { syncWarningTask } from './src/background';
import { checkWarnings, ensureNotifyPermission, scheduleDaily, scheduleOutingTip } from './src/briefing';
import { hapticAlert, hapticTap } from './src/haptics';
import { t } from './src/i18n';
import { ForecastScreen, NewsScreen, SavedScreen, SettingsScreen, TodayScreen, WeatherState } from './src/screens';
import { AppProvider, useApp } from './src/store';
import { ThemeProvider, useTheme } from './src/theme';

type Tab = 'today' | 'forecast' | 'news' | 'saved' | 'settings';

const WARNING_POLL_MS = 5 * 60 * 1000;

function useWeather(): WeatherState {
  const { loc, settings, ready } = useApp();
  const [data, setData] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const last = useRef(Date.now());
  // 用 ref 讀通知設定，避免切換開關時觸發重新攞天氣
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const dataRef = useRef<WeatherBundle | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const d = await fetchWeather(loc.coords, settings.lang, settingsRef.current.watchedPlaces);
      last.current = Date.now();
      dataRef.current = d;
      setData(d);
      // 每次成功攞到新數據（開 app／返前景／下拉／輪詢）都比對警告
      checkWarnings(d.warnings, {
        lang: settings.lang,
        enabled: settingsRef.current.warningNotifyEnabled,
        messages: d.today.warningMessages,
      })
        .then((changes) => {
          if (changes.length) hapticAlert(settingsRef.current.hapticFeedback);
        })
        .catch((e) => console.warn('warn check', e));
    } catch (e) {
      console.warn(e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [loc.coords, settings.lang]);

  useEffect(() => {
    if (ready && loc.status !== 'locating') refresh();
  }, [ready, loc.status, refresh, settings.watchedPlaces]);

  // 由背景返嚟 app 就自動更新
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && Date.now() - last.current > 5 * 60 * 1000) refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  // 前景輪詢：每 5 分鐘輕量檢查警告；有變化先完整更新（完整更新會負責通知）
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const ws = await fetchWarnings(settingsRef.current.lang);
        const key = (list: { code: string }[]) => list.map((w) => w.code).sort().join(',');
        if (!dataRef.current || key(ws) !== key(dataRef.current.warnings)) refresh();
      } catch {}
    }, WARNING_POLL_MS);
    return () => clearInterval(id);
  }, [ready, refresh]);

  return { data, loading, error, refresh };
}

function Main() {
  const { settings, ready } = useApp();
  const { C, isDark, fontScale } = useTheme();
  const s = t(settings.lang);
  const [tab, setTab] = useState<Tab>('today');
  const weather = useWeather();

  // 每次有新天氣數據或改咗設定，就重新排定每日通知（只會取消每日通知，唔會掂警告通知）
  useEffect(() => {
    if (!ready) return;
    scheduleDaily(settings, weather.data).catch((e) => console.warn('notify', e));
  }, [ready, settings.notifyEnabled, settings.notifyHour, settings.notifyMinute, settings.lang, weather.data]);

  // 獨立排程「出門一句話提點」通知
  useEffect(() => {
    if (!ready) return;
    scheduleOutingTip(settings, weather.data).catch((e) => console.warn('outing notify', e));
  }, [ready, settings.outingNotifyEnabled, settings.outingNotifyHour, settings.outingNotifyMinute, settings.lang, weather.data]);

  // 警告通知：攞權限＋登記／取消背景檢查
  useEffect(() => {
    if (!ready) return;
    if (settings.warningNotifyEnabled) ensureNotifyPermission().catch(() => {});
    syncWarningTask(settings.warningNotifyEnabled);
  }, [ready, settings.warningNotifyEnabled]);

  const tabs: { key: Tab; label: string; glyph: string }[] = [
    { key: 'today', label: s.tabToday, glyph: '◐' },
    { key: 'forecast', label: s.tabForecast, glyph: '▤' },
    { key: 'news', label: s.tabNews, glyph: '▦' },
    { key: 'saved', label: s.tabSaved, glyph: '★' },
    { key: 'settings', label: s.tabSettings, glyph: '⚙︎' },
  ];

  const tabLabelSize = Math.min(Math.round(11 * fontScale), 15);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        {tab === 'today' && <TodayScreen weather={weather} />}
        {tab === 'forecast' && <ForecastScreen weather={weather} />}
        {tab === 'news' && <NewsScreen />}
        {tab === 'saved' && <SavedScreen />}
        {tab === 'settings' && <SettingsScreen weather={weather} />}
      </View>
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.tabBar, borderTopWidth: C.borderW || 0.5, borderTopColor: C.line }}>
        <View style={{ flexDirection: 'row', paddingTop: 6 }} accessibilityRole="tablist">
          {tabs.map((x) => {
            const on = tab === x.key;
            return (
              <Pressable
                key={x.key}
                onPress={() => {
                  hapticTap(settings.hapticFeedback);
                  setTab(x.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={x.label}
                style={{ flex: 1, alignItems: 'center', paddingVertical: settings.a11yMode ? 8 : 4 }}
              >
                <Text style={{ fontSize: settings.a11yMode ? 24 : 20, color: on ? C.accent : C.tabIcon }}>{x.glyph}</Text>
                <Text style={{ fontSize: tabLabelSize, color: on ? C.accent : C.tabLabel, fontWeight: on ? '700' : '500' }}>{x.label}</Text>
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
        <ThemeProvider>
          <Main />
        </ThemeProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
