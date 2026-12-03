import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { CATEGORIES, Category, NewsItem, fetchNews } from './api/news';
import { WeatherBundle, iconUrl } from './api/weather';
import { buildBriefing, sendTest } from './briefing';
import { C, Chip, NewsRow, Section, Tile, WarningBanner, WeatherCard, aqhiColor, st } from './components';
import { WEATHER_STATIONS, distanceKm, nearest } from './data/stations';
import { t } from './i18n';
import { useApp } from './store';

export type WeatherState = { data: WeatherBundle | null; loading: boolean; error: boolean; refresh: () => Promise<void> };

// ───────────────────────── 今日 ─────────────────────────
export function TodayScreen({ weather }: { weather: WeatherState }) {
  const { settings } = useApp();
  const lang = settings.lang;
  const s = t(lang);
  const [news, setNews] = useState<Record<string, NewsItem[]>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const loadNews = useCallback(
    async (force = false) => {
      const cats = Array.from(new Set<Category>(['local', 'international', ...settings.homeCategories]));
      const res = await Promise.all(cats.map((c) => fetchNews(c, lang, force).catch(() => [] as NewsItem[])));
      const out: Record<string, NewsItem[]> = {};
      cats.forEach((c, i) => (out[c] = res[i]));
      setNews(out);
    },
    [lang, settings.homeCategories],
  );

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  useEffect(() => () => void Speech.stop(), []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([weather.refresh(), loadNews(true)]);
    setRefreshing(false);
  };

  const toggleSpeak = async () => {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    if (!weather.data) return;
    const text = buildBriefing(lang, weather.data, news.local ?? [], news.international ?? []);
    setSpeaking(true);
    Speech.speak(text, {
      language: lang === 'tc' ? 'zh-HK' : 'en-GB',
      rate: settings.speechRate,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const w = weather.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={st.h1}>{s.appName}</Text>
      {!w && weather.loading && <ActivityIndicator style={{ marginTop: 40 }} />}
      {!w && weather.error && <Text style={[st.body, { margin: 16 }]}>{s.error}</Text>}
      {w && (
        <>
          <WeatherCard data={w} lang={lang} />
          <WarningBanner data={w} lang={lang} />
          <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 12 }}>
            <Tile
              label={s.aqhi}
              value={w.today.aqhi?.value ?? '-'}
              sub={w.today.aqhi ? `${w.today.aqhi.level} · ${w.today.aqhi.station}` : ''}
              color={aqhiColor(w.today.aqhi?.value)}
            />
            <Tile label={s.uv} value={String(w.today.uv?.value ?? '-')} sub={w.today.uv ? s.uvLevels[String(w.today.uv.desc).toLowerCase()] ?? w.today.uv.desc : ''} />
            <Tile label={s.rain} value={`${w.today.rainMm ?? 0} mm`} sub={w.today.rainDistrict} />
          </View>
          <Section title={w.today.forecastPeriod || s.forecastLabel}>
            <Text style={st.body}>{w.today.forecastDesc}</Text>
            {w.today.outlook ? <Text style={[st.sub, { marginTop: 6 }]}>{w.today.outlook}</Text> : null}
          </Section>
          <Pressable style={[st.btn, speaking && { backgroundColor: '#ef4444' }]} onPress={toggleSpeak}>
            <Text style={st.btnText}>{speaking ? s.stopReading : s.readAloud}</Text>
          </Pressable>
        </>
      )}
      {Array.from(new Set<Category>(['local', 'international', ...settings.homeCategories])).map((c) => (
        <Section key={c} title={c === 'local' ? s.localNews : c === 'international' ? s.worldNews : s.cats[c]}>
          {(news[c] ?? []).slice(0, 5).map((n) => (
            <NewsRow key={n.id} item={n} lang={lang} compact />
          ))}
          {!news[c] && <ActivityIndicator style={{ margin: 10 }} />}
        </Section>
      ))}
    </ScrollView>
  );
}

// ───────────────────────── 預報 ─────────────────────────
export function ForecastScreen({ weather }: { weather: WeatherState }) {
  const { settings } = useApp();
  const s = t(settings.lang);
  const [refreshing, setRefreshing] = useState(false);
  const w = weather.data;
  const all = w?.forecast ?? [];
  const lo = Math.min(...all.map((d) => d.min ?? 99));
  const hi = Math.max(...all.map((d) => d.max ?? -99));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await weather.refresh();
            setRefreshing(false);
          }}
        />
      }
    >
      <Text style={st.h1}>{s.nineDay}</Text>
      {w && (
        <>
          <Section title={s.outlook}>
            <Text style={st.body}>{w.forecastSituation}</Text>
          </Section>
          <View style={st.card}>
            {all.map((d) => {
              const left = ((d.min ?? lo) - lo) / Math.max(1, hi - lo);
              const width = ((d.max ?? hi) - (d.min ?? lo)) / Math.max(1, hi - lo);
              return (
                <View key={d.date} style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: C.line }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 70 }}>
                      <Text style={{ fontWeight: '700', color: C.text }}>{d.week}</Text>
                      <Text style={st.sub}>{`${d.date.slice(6, 8)}/${d.date.slice(4, 6)}`}</Text>
                    </View>
                    <Image source={{ uri: iconUrl(d.icon) }} style={{ width: 34, height: 34, marginRight: 8 }} />
                    <Text style={{ width: 30, color: C.cool, fontWeight: '600' }}>{d.min}°</Text>
                    <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: '#e5e7eb', marginHorizontal: 6 }}>
                      <View
                        style={{
                          position: 'absolute', left: `${left * 100}%`, width: `${Math.max(width, 0.06) * 100}%`,
                          height: 6, borderRadius: 3, backgroundColor: '#f59e0b',
                        }}
                      />
                    </View>
                    <Text style={{ width: 32, textAlign: 'right', color: C.warm, fontWeight: '600' }}>{d.max}°</Text>
                  </View>
                  <Text style={[st.sub, { marginTop: 4 }]}>
                    {d.weather} · {s.humidity} {d.rhMin}–{d.rhMax}% · {s.rainChance} {d.psr}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}
      {!w && <ActivityIndicator style={{ marginTop: 40 }} />}
    </ScrollView>
  );
}

// ───────────────────────── 新聞 ─────────────────────────
export function NewsScreen() {
  const { settings } = useApp();
  const lang = settings.lang;
  const s = t(lang);
  const [cat, setCat] = useState<Category>('local');
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (force = false) => {
      setError(false);
      try {
        setItems(await fetchNews(cat, lang, force));
      } catch {
        setError(true);
        setItems([]);
      }
    },
    [cat, lang],
  );

  useEffect(() => {
    setItems(null);
    load();
  }, [load]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Text style={st.h1}>{s.tabNews}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 10 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={s.cats[c]} active={c === cat} onPress={() => setCat(c)} />
        ))}
      </ScrollView>
      {items === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          style={[st.card, { paddingVertical: 0 }]}
          data={items}
          keyExtractor={(i) => i.id}
          renderItem={({ item }) => <NewsRow item={item} lang={lang} />}
          ListEmptyComponent={<Text style={[st.body, { padding: 16 }]}>{error ? s.error : ''}</Text>}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load(true);
                setRefreshing(false);
              }}
            />
          }
        />
      )}
    </View>
  );
}

// ───────────────────────── 收藏 ─────────────────────────
export function SavedScreen() {
  const { settings, saved } = useApp();
  const s = t(settings.lang);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Text style={st.h1}>{s.tabSaved}</Text>
      {saved.length === 0 ? (
        <Text style={[st.body, { margin: 16, color: C.sub }]}>{s.noSaved}</Text>
      ) : (
        <FlatList
          style={[st.card, { paddingVertical: 0 }]}
          data={saved}
          keyExtractor={(i) => i.id}
          renderItem={({ item }) => <NewsRow item={item} lang={settings.lang} />}
        />
      )}
    </View>
  );
}

// ───────────────────────── 設定 ─────────────────────────
function Stepper({ value, onChange, min, max, step = 1, fmt }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; fmt?: (v: number) => string }) {
  const b = { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e5e7eb', alignItems: 'center' as const, justifyContent: 'center' as const };
  const wrap = (v: number) => (v > max ? min : v < min ? max : v);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable style={b} onPress={() => onChange(wrap(Math.round((value - step) * 100) / 100))}><Text style={{ fontSize: 20 }}>−</Text></Pressable>
      <Text style={{ fontSize: 18, fontWeight: '700', minWidth: 44, textAlign: 'center' }}>{fmt ? fmt(value) : value}</Text>
      <Pressable style={b} onPress={() => onChange(wrap(Math.round((value + step) * 100) / 100))}><Text style={{ fontSize: 20 }}>+</Text></Pressable>
    </View>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
    <Text style={st.body}>{label}</Text>
    {children}
  </View>
);

export function SettingsScreen({ weather }: { weather: WeatherState }) {
  const { settings, update, loc, relocate } = useApp();
  const s = t(settings.lang);
  const pad = (n: number) => String(n).padStart(2, '0');
  const st0 = nearest(loc.coords, WEATHER_STATIONS, (x) => !x.mountain);
  const km = st0 ? distanceKm(loc.coords, st0).toFixed(1) : '-';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={st.h1}>{s.tabSettings}</Text>

      <Section title={s.language}>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <Chip label="繁體中文" active={settings.lang === 'tc'} onPress={() => update({ lang: 'tc' })} />
          <Chip label="English" active={settings.lang === 'en'} onPress={() => update({ lang: 'en' })} />
        </View>
      </Section>

      <Section title={s.locationTitle}>
        <Text style={st.body}>
          {loc.status === 'locating'
            ? s.locating
            : loc.status === 'default'
              ? s.usingDefault
              : `${s.nearestStation}：${settings.lang === 'tc' ? st0?.tc : st0?.en}（${km} km）`}
        </Text>
        <Text style={st.sub}>
          {loc.coords.lat.toFixed(4)}, {loc.coords.lon.toFixed(4)}
        </Text>
        <Pressable onPress={relocate} style={{ marginTop: 8 }}>
          <Text style={{ color: C.accent, fontWeight: '600' }}>{s.relocate}</Text>
        </Pressable>
      </Section>

      <Section title={s.dailyNotify}>
        <Row label={s.dailyNotify}>
          <Switch value={settings.notifyEnabled} onValueChange={(v) => update({ notifyEnabled: v })} />
        </Row>
        {settings.notifyEnabled && (
          <>
            <Row label={s.notifyTime}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Stepper value={settings.notifyHour} min={0} max={23} onChange={(v) => update({ notifyHour: v })} fmt={pad} />
                <Text style={{ fontSize: 18 }}>:</Text>
                <Stepper value={settings.notifyMinute} min={0} max={55} step={5} onChange={(v) => update({ notifyMinute: v })} fmt={pad} />
              </View>
            </Row>
            <Text style={st.sub}>{s.notifyHint}</Text>
          </>
        )}
        <Pressable
          onPress={async () => {
            if (await sendTest(settings.lang, weather.data)) Alert.alert(s.testSent);
          }}
          style={{ marginTop: 10 }}
        >
          <Text style={{ color: C.accent, fontWeight: '600' }}>{s.testNotify}</Text>
        </Pressable>
      </Section>

      <Section title={s.homeCategories}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {CATEGORIES.map((c) => {
            const on = settings.homeCategories.includes(c);
            return (
              <Chip
                key={c}
                label={s.cats[c]}
                active={on}
                onPress={() =>
                  update({ homeCategories: on ? settings.homeCategories.filter((x) => x !== c) : [...settings.homeCategories, c] })
                }
              />
            );
          })}
        </View>
      </Section>

      <Section title={s.speechRate}>
        <Row label={s.speechRate}>
          <Stepper value={settings.speechRate} min={0.5} max={1.5} step={0.1} onChange={(v) => update({ speechRate: v })} fmt={(v) => `${v.toFixed(1)}x`} />
        </Row>
      </Section>

      <Text style={[st.sub, { margin: 16 }]}>{s.about}</Text>
    </ScrollView>
  );
}
