import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { MarketQuote, fetchMarkets } from './api/finance';
import { CATEGORIES, Category, NewsItem, fetchNews } from './api/news';
import { WeatherBundle, iconUrl } from './api/weather';
import { DEFAULT_LLM_MODELS, GeneratedBriefing, ensureNotifyPermission, generateBriefing, sendTest } from './briefing';
import { Chip, MarketCard, NewsRow, Section, Tile, WarningBanner, WeatherCard, aqhiColor, useTheme } from './components';
import { WEATHER_STATIONS, distanceKm, nearest } from './data/stations';
import { t } from './i18n';
import { listVoices, speak, speechOptions, stopSpeaking, voiceLabel } from './speech';
import { BriefingStyle, LlmProvider, ThemeMode, useApp } from './store';
import { sunTimes } from './theme';

export type WeatherState = { data: WeatherBundle | null; loading: boolean; error: boolean; refresh: () => Promise<void> };

const STYLES: BriefingStyle[] = ['anchor', 'driver', 'spicy'];

/** 揀語氣；「暴躁街坊」第一次要用戶主動確認先啟用 */
function useStyleChooser() {
  const { settings, update } = useApp();
  const s = t(settings.lang);
  return useCallback(
    (style: BriefingStyle) => {
      if (style === 'spicy' && !settings.spicyUnlocked) {
        Alert.alert(s.spicyWarnTitle, s.spicyWarnBody, [
          { text: s.cancel, style: 'cancel' },
          { text: s.confirm, onPress: () => update({ briefingStyle: 'spicy', spicyUnlocked: true }) },
        ]);
        return;
      }
      update({ briefingStyle: style });
    },
    [settings.spicyUnlocked, s, update],
  );
}

// ───────────────────────── 今日 ─────────────────────────
export function TodayScreen({ weather }: { weather: WeatherState }) {
  const { settings, llmKey } = useApp();
  const { C, st } = useTheme();
  const lang = settings.lang;
  const s = t(lang);
  const chooseStyle = useStyleChooser();
  const [news, setNews] = useState<Record<string, NewsItem[]>>({});
  const [markets, setMarkets] = useState<MarketQuote[] | null>(null);
  const [marketErr, setMarketErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [speakState, setSpeakState] = useState<'idle' | 'preparing' | 'speaking'>('idle');
  const [script, setScript] = useState<GeneratedBriefing | null>(null);
  const [showScript, setShowScript] = useState(false);
  const speakToken = useRef(0);

  // 顯示用：本地＋國際＋用戶揀嘅分類；朗讀另外一定讀埋財經
  const displayCats = Array.from(new Set<Category>(['local', 'international', ...settings.homeCategories]));

  const loadNews = useCallback(
    async (force = false) => {
      const cats = Array.from(new Set<Category>(['local', 'international', 'finance', ...settings.homeCategories]));
      const mk = fetchMarkets(force)
        .then((q) => {
          setMarkets(q);
          setMarketErr(false);
        })
        .catch(() => setMarketErr(true));
      const res = await Promise.all(cats.map((c) => fetchNews(c, lang, force).catch(() => [] as NewsItem[])));
      const out: Record<string, NewsItem[]> = {};
      cats.forEach((c, i) => (out[c] = res[i]));
      setNews(out);
      await mk;
    },
    [lang, settings.homeCategories],
  );

  useEffect(() => {
    // 狀態只喺 fetch 完成後先更新（外部數據同步）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadNews();
  }, [loadNews]);

  useEffect(
    () => () => {
      speakToken.current++;
      stopSpeaking();
    },
    [],
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([weather.refresh(), loadNews(true)]);
    setRefreshing(false);
  };

  const stop = () => {
    speakToken.current++;
    stopSpeaking();
    setSpeakState('idle');
  };

  const toggleSpeak = async () => {
    if (speakState !== 'idle') return stop();
    if (!weather.data) return;
    const token = ++speakToken.current;
    setSpeakState('preparing');
    const style = settings.briefingStyle;
    const res = await generateBriefing(
      {
        lang,
        weather: weather.data,
        local: news.local ?? [],
        world: news.international ?? [],
        finance: news.finance ?? [],
        markets,
      },
      style,
      { provider: settings.llmProvider, apiKey: llmKey, model: settings.llmModel },
    );
    if (token !== speakToken.current) return; // 準備期間用戶已撳停
    setScript(res);
    setSpeakState('speaking');
    speak(res.text, {
      ...speechOptions(settings, style),
      onDone: () => token === speakToken.current && setSpeakState('idle'),
      onError: () => token === speakToken.current && setSpeakState('idle'),
    });
  };

  const onStyle = (x: BriefingStyle) => {
    if (speakState !== 'idle') stop();
    chooseStyle(x);
  };

  const w = weather.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.sub} />}
    >
      <Text style={st.h1}>{s.appName}</Text>
      {!w && weather.loading && <ActivityIndicator color={C.sub} style={{ marginTop: 40 }} />}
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
        </>
      )}
      {settings.showMarkets && <MarketCard quotes={markets} lang={lang} error={marketErr} />}
      {w && (
        <>
          <Section title={w.today.forecastPeriod || s.forecastLabel}>
            <Text style={st.body}>{w.today.forecastDesc}</Text>
            {w.today.outlook ? <Text style={[st.sub, { marginTop: 6 }]}>{w.today.outlook}</Text> : null}
          </Section>
          <Pressable style={[st.btn, speakState !== 'idle' && { backgroundColor: C.danger }]} onPress={toggleSpeak}>
            <Text style={st.btnText}>
              {speakState === 'preparing' ? s.preparing : speakState === 'speaking' ? s.stopReading : s.readAloud}
            </Text>
          </Pressable>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
            {STYLES.map((x) => (
              <Chip key={x} label={s.styles[x]} active={settings.briefingStyle === x} onPress={() => onStyle(x)} />
            ))}
          </ScrollView>
          {script && (
            <View style={{ marginHorizontal: 16, marginTop: 8 }}>
              <Pressable onPress={() => setShowScript(!showScript)}>
                <Text style={[st.link, { fontSize: 13 }]}>
                  {showScript ? s.hideScript : s.showScript} · {script.source === 'llm' ? s.scriptByAi : s.scriptByTemplate}
                </Text>
              </Pressable>
              {showScript && <Text style={[st.sub, { marginTop: 6, lineHeight: 20 }]}>{script.text}</Text>}
            </View>
          )}
        </>
      )}
      {displayCats.map((c) => (
        <Section key={c} title={c === 'local' ? s.localNews : c === 'international' ? s.worldNews : s.cats[c]}>
          {(news[c] ?? []).slice(0, 5).map((n) => (
            <NewsRow key={n.id} item={n} lang={lang} compact />
          ))}
          {!news[c] && <ActivityIndicator color={C.sub} style={{ margin: 10 }} />}
        </Section>
      ))}
    </ScrollView>
  );
}

// ───────────────────────── 預報 ─────────────────────────
export function ForecastScreen({ weather }: { weather: WeatherState }) {
  const { settings } = useApp();
  const { C, st } = useTheme();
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
          tintColor={C.sub}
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
                    <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.track, marginHorizontal: 6 }}>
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
      {!w && <ActivityIndicator color={C.sub} style={{ marginTop: 40 }} />}
    </ScrollView>
  );
}

// ───────────────────────── 新聞 ─────────────────────────
export function NewsScreen() {
  const { settings } = useApp();
  const { C, st } = useTheme();
  const lang = settings.lang;
  const s = t(lang);
  const [cat, setCat] = useState<Category>('local');
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [markets, setMarkets] = useState<MarketQuote[] | null>(null);
  const [marketErr, setMarketErr] = useState(false);

  const load = useCallback(
    async (force = false) => {
      setError(false);
      const mk =
        cat === 'finance'
          ? fetchMarkets(force)
              .then((q) => {
                setMarkets(q);
                setMarketErr(false);
              })
              .catch(() => setMarketErr(true))
          : Promise.resolve();
      try {
        setItems(await fetchNews(cat, lang, force));
      } catch {
        setError(true);
        setItems([]);
      }
      await mk;
    },
    [cat, lang],
  );

  useEffect(() => {
    let alive = true;
    if (cat === 'finance') {
      fetchMarkets(false)
        .then((q) => {
          if (!alive) return;
          setMarkets(q);
          setMarketErr(false);
        })
        .catch(() => alive && setMarketErr(true));
    }
    fetchNews(cat, lang, false)
      .then((res) => {
        if (!alive) return;
        setError(false);
        setItems(res);
      })
      .catch(() => {
        if (!alive) return;
        setError(true);
        setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [cat, lang]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Text style={st.h1}>{s.tabNews}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 10 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            label={s.cats[c]}
            active={c === cat}
            onPress={() => {
              if (c === cat) return;
              setItems(null);
              setCat(c);
            }}
          />
        ))}
      </ScrollView>
      {items === null ? (
        <ActivityIndicator color={C.sub} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          style={[st.card, { paddingVertical: 0 }]}
          data={items}
          keyExtractor={(i) => i.id}
          renderItem={({ item }) => <NewsRow item={item} lang={lang} />}
          ListHeaderComponent={cat === 'finance' ? <MarketCard quotes={markets} lang={lang} error={marketErr} embedded /> : undefined}
          ListEmptyComponent={<Text style={[st.body, { padding: 16 }]}>{error ? s.error : ''}</Text>}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={C.sub}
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
  const { C, st } = useTheme();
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
function Stepper({ value, onChange, min, max, step = 1, fmt, wrap = true }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; fmt?: (v: number) => string; wrap?: boolean }) {
  const { C } = useTheme();
  const b = { width: 36, height: 36, borderRadius: 18, backgroundColor: C.control, alignItems: 'center' as const, justifyContent: 'center' as const };
  const fix = (v: number) => (wrap ? (v > max ? min : v < min ? max : v) : Math.min(max, Math.max(min, v)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable style={b} onPress={() => onChange(fix(Math.round((value - step) * 100) / 100))}><Text style={{ fontSize: 20, color: C.text }}>−</Text></Pressable>
      <Text style={{ fontSize: 18, fontWeight: '700', minWidth: 44, textAlign: 'center', color: C.text }}>{fmt ? fmt(value) : value}</Text>
      <Pressable style={b} onPress={() => onChange(fix(Math.round((value + step) * 100) / 100))}><Text style={{ fontSize: 20, color: C.text }}>+</Text></Pressable>
    </View>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => {
  const { st } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
      <Text style={[st.body, { flexShrink: 1, marginRight: 8 }]}>{label}</Text>
      {children}
    </View>
  );
};

function VoicePicker({ title, voices, value, onChange, emptyText, defaultLabel }: { title: string; voices: Speech.Voice[]; value?: string; onChange: (id?: string) => void; emptyText: string; defaultLabel: string }) {
  const { st } = useTheme();
  return (
    <View style={{ marginTop: 8 }}>
      <Text style={st.sub}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
        <Chip label={defaultLabel} active={!value} onPress={() => onChange(undefined)} />
        {voices.map((v) => (
          <Chip key={v.identifier} label={voiceLabel(v)} active={value === v.identifier} onPress={() => onChange(v.identifier)} />
        ))}
      </ScrollView>
      {!voices.length && <Text style={[st.sub, { marginTop: 4 }]}>{emptyText}</Text>}
    </View>
  );
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const hm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

export function SettingsScreen({ weather }: { weather: WeatherState }) {
  const { settings, update, loc, relocate, llmKey, setLlmKey } = useApp();
  const { C, st } = useTheme();
  const s = t(settings.lang);
  const chooseStyle = useStyleChooser();
  const st0 = nearest(loc.coords, WEATHER_STATIONS, (x) => !x.mountain);
  const km = st0 ? distanceKm(loc.coords, st0).toFixed(1) : '-';
  const sun = sunTimes(new Date(), loc.coords);

  const [voicesTc, setVoicesTc] = useState<Speech.Voice[]>([]);
  const [voicesEn, setVoicesEn] = useState<Speech.Voice[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [modelDraft, setModelDraft] = useState(settings.llmModel);

  const loadVoices = useCallback(async () => {
    try {
      const [tc, en] = await Promise.all([listVoices('tc'), listVoices('en')]);
      setVoicesTc(tc);
      setVoicesEn(en);
    } catch (e) {
      console.warn('voices', e);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([listVoices('tc'), listVoices('en')])
      .then(([tc, en]) => {
        if (!alive) return;
        setVoicesTc(tc);
        setVoicesEn(en);
      })
      .catch((e) => console.warn('voices', e));
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, []);

  const preview = () => {
    if (previewing) {
      stopSpeaking();
      setPreviewing(false);
      return;
    }
    setPreviewing(true);
    speak(s.previewText[settings.briefingStyle], {
      ...speechOptions(settings),
      onDone: () => setPreviewing(false),
      onError: () => setPreviewing(false),
    });
  };

  const themes: { key: ThemeMode; label: string }[] = [
    { key: 'light', label: s.themeLight },
    { key: 'dark', label: s.themeDark },
    { key: 'auto', label: s.themeAuto },
  ];
  const providers: { key: LlmProvider; label: string }[] = [
    { key: 'none', label: s.llmNone },
    { key: 'openai', label: 'OpenAI' },
    { key: 'gemini', label: 'Gemini' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={st.h1}>{s.tabSettings}</Text>

      <Section title={s.language}>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <Chip label="繁體中文" active={settings.lang === 'tc'} onPress={() => update({ lang: 'tc' })} />
          <Chip label="English" active={settings.lang === 'en'} onPress={() => update({ lang: 'en' })} />
        </View>
      </Section>

      <Section title={s.appearance}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {themes.map((x) => (
            <Chip key={x.key} label={x.label} active={settings.themeMode === x.key} onPress={() => update({ themeMode: x.key })} />
          ))}
        </View>
        {settings.themeMode === 'auto' && (
          <Text style={[st.sub, { marginTop: 8 }]}>{sun ? s.themeAutoHint(hm(sun.rise), hm(sun.set)) : s.themeAutoFallback}</Text>
        )}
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
          <Text style={st.link}>{s.relocate}</Text>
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
                <Stepper value={settings.notifyHour} min={0} max={23} onChange={(v) => update({ notifyHour: v })} fmt={pad2} />
                <Text style={{ fontSize: 18, color: C.text }}>:</Text>
                <Stepper value={settings.notifyMinute} min={0} max={55} step={5} onChange={(v) => update({ notifyMinute: v })} fmt={pad2} />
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
          <Text style={st.link}>{s.testNotify}</Text>
        </Pressable>
      </Section>

      <Section title={s.warningNotify}>
        <Row label={s.warningNotify}>
          <Switch
            value={settings.warningNotifyEnabled}
            onValueChange={(v) => {
              update({ warningNotifyEnabled: v });
              if (v) ensureNotifyPermission().catch(() => {});
            }}
          />
        </Row>
        <Text style={st.sub}>{s.warningNotifyHint}</Text>
      </Section>

      <Section title={s.homeCategories}>
        <Row label={s.showMarkets}>
          <Switch value={settings.showMarkets} onValueChange={(v) => update({ showMarkets: v })} />
        </Row>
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

      <Section title={s.speechSection}>
        <Text style={st.sub}>{s.briefingStyle}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {STYLES.map((x) => (
            <Chip key={x} label={s.styles[x]} active={settings.briefingStyle === x} onPress={() => chooseStyle(x)} />
          ))}
        </View>
        <Text style={[st.sub, { marginTop: 6 }]}>{s.styleHints[settings.briefingStyle]}</Text>
        <Row label={s.speechRate}>
          <Stepper value={settings.speechRate} min={0.5} max={1.5} step={0.1} wrap={false} onChange={(v) => update({ speechRate: v })} fmt={(v) => `${v.toFixed(1)}x`} />
        </Row>
        <Row label={s.speechPitch}>
          <Stepper value={settings.speechPitch} min={0.5} max={2} step={0.1} wrap={false} onChange={(v) => update({ speechPitch: v })} fmt={(v) => v.toFixed(1)} />
        </Row>
        <VoicePicker
          title={s.voiceTc}
          voices={voicesTc}
          value={settings.speechVoiceTc}
          onChange={(id) => update({ speechVoiceTc: id })}
          emptyText={s.noVoices}
          defaultLabel={s.voiceDefault}
        />
        {settings.lang === 'en' && (
          <VoicePicker
            title={s.voiceEn}
            voices={voicesEn}
            value={settings.speechVoiceEn}
            onChange={(id) => update({ speechVoiceEn: id })}
            emptyText={s.noVoices}
            defaultLabel={s.voiceDefault}
          />
        )}
        <View style={{ flexDirection: 'row', gap: 20, marginTop: 12 }}>
          <Pressable onPress={preview}>
            <Text style={st.link}>{previewing ? s.stopReading : `▶ ${s.preview}`}</Text>
          </Pressable>
          <Pressable onPress={loadVoices}>
            <Text style={st.link}>{s.reloadVoices}</Text>
          </Pressable>
        </View>
      </Section>

      <Section title={s.llmTitle}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {providers.map((x) => (
            <Chip key={x.key} label={x.label} active={settings.llmProvider === x.key} onPress={() => update({ llmProvider: x.key })} />
          ))}
        </View>
        {settings.llmProvider !== 'none' && (
          <>
            <Text style={[st.sub, { marginTop: 10 }]}>
              {s.llmKey}
              {llmKey ? ` · ${s.llmKeySaved(llmKey.slice(-4))}` : ''}
            </Text>
            <TextInput
              style={st.input}
              value={keyDraft}
              onChangeText={setKeyDraft}
              placeholder={s.llmKeyPlaceholder}
              placeholderTextColor={C.sub}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={{ flexDirection: 'row', gap: 20, marginTop: 8 }}>
              <Pressable
                onPress={async () => {
                  if (!keyDraft.trim()) return;
                  await setLlmKey(keyDraft);
                  setKeyDraft('');
                }}
              >
                <Text style={st.link}>{s.save}</Text>
              </Pressable>
              {!!llmKey && (
                <Pressable onPress={() => setLlmKey('')}>
                  <Text style={[st.link, { color: C.danger }]}>{s.clear}</Text>
                </Pressable>
              )}
            </View>
            <Text style={[st.sub, { marginTop: 10 }]}>{s.llmModel}</Text>
            <TextInput
              style={st.input}
              value={modelDraft}
              onChangeText={setModelDraft}
              onEndEditing={() => update({ llmModel: modelDraft.trim() })}
              placeholder={DEFAULT_LLM_MODELS[settings.llmProvider]}
              placeholderTextColor={C.sub}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        )}
        <Text style={[st.sub, { marginTop: 8 }]}>{s.llmHint}</Text>
      </Section>

      <Text style={[st.sub, { margin: 16 }]}>{s.about}</Text>
    </ScrollView>
  );
}
