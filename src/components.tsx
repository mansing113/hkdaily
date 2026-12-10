import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { MarketQuote, fmtChange, fmtPrice } from './api/finance';
import { NewsItem, timeAgo } from './api/news';
import { StopEtaResult, fmtEta, mtrLineName, operatorLabel } from './api/transport';
import { WatchedWeather, WeatherBundle, iconUrl, warningColor } from './api/weather';
import { hapticImpact, hapticTap } from './haptics';
import { Lang, t } from './i18n';
import { speak, speechOptions, stopSpeaking } from './speech';
import { useApp } from './store';
import { useTheme } from './theme';

export { useTheme } from './theme';

const pad = (n: number) => String(n).padStart(2, '0');

function skyColors(icon?: number, highContrast?: boolean): [string, string] {
  if (highContrast) return ['#000000', '#18181b'];
  if (!icon) return ['#3b82c4', '#7fb6e6'];
  if (icon >= 70 && icon <= 77) return ['#0f172a', '#334155']; // 夜間
  if (icon >= 60 && icon <= 65) return ['#475569', '#94a3b8']; // 雨、雷暴
  if (icon >= 53 && icon <= 54) return ['#64748b', '#a3b3c6']; // 多雲有雨
  if (icon >= 90) return ['#b45309', '#f59e0b']; // 熱
  return ['#2f7bd1', '#8cc3f0'];
}

/** 類似 iPhone 天氣 widget 嘅大卡（內建完整 VoiceOver / TalkBack 自然語言讀屏） */
export function WeatherCard({ data, lang }: { data: WeatherBundle; lang: Lang }) {
  const s = t(lang);
  const td = data.today;
  const now = new Date();
  const tmr = data.forecast[0];
  const dateStr =
    lang === 'tc'
      ? `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日 - ${s.weekdays[now.getDay()]}`
      : `${s.weekdays[now.getDay()]}, ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const u = td.updated;
  const upd = `${pad(u.getMonth() + 1)}/${pad(u.getDate())} ${pad(u.getHours())}:${pad(u.getMinutes())}`;
  const uvDesc = td.uv ? s.uvLevels[String(td.uv.desc).toLowerCase()] ?? td.uv.desc : '';
  const { st, highContrast } = useTheme();

  const a11ySummary =
    lang === 'tc'
      ? `${dateStr}，${td.stationName}而家${td.temp !== undefined ? td.temp.toFixed(1) : '未知'}度，${td.min !== undefined ? `最低${td.min.toFixed(1)}度，最高${td.max?.toFixed(1)}度，` : ''}相對濕度百分之${td.humidity ?? '未知'}，紫外線${td.uv?.value ?? '未知'}${uvDesc ? uvDesc : ''}。`
      : `${dateStr}. ${td.stationName}, ${td.temp !== undefined ? td.temp.toFixed(1) : 'unknown'} degrees, humidity ${td.humidity ?? 'unknown'} percent, UV ${td.uv?.value ?? 'unknown'}.`;

  return (
    <LinearGradient
      colors={skyColors(td.icon, highContrast)}
      style={st.wcard}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={a11ySummary}
    >
      <Text style={st.wDate}>{dateStr}</Text>
      <Text style={st.wPlace}>◉ {td.stationName}</Text>
      <View style={st.wMain}>
        {td.icon ? <Image source={{ uri: iconUrl(td.icon) }} style={st.wIcon} accessibilityIgnoresInvertColors /> : null}
        <Text style={st.wTemp}>{td.temp !== undefined ? td.temp.toFixed(1) : '--'}</Text>
        <View>
          <Text style={st.wUnit}>°C</Text>
          {td.min !== undefined && (
            <Text style={st.wMinMax}>
              <Text style={{ color: '#bfdbfe' }}>↓</Text>
              {td.min.toFixed(1)}  <Text style={{ color: '#fecaca' }}>↑</Text>
              {td.max?.toFixed(1)}
            </Text>
          )}
        </View>
      </View>
      <View style={st.wRow}>
        <Text style={st.wSmall}>
          {s.wind} {td.windDir ? s.windDir[td.windDir] ?? td.windDir : '-'} {td.windSpeed ?? '-'}
          <Text style={st.wTiny}> {s.kmh}</Text>
        </Text>
        <Text style={st.wSmall}>{s.humidity} {td.humidity ?? '-'}%</Text>
        <Text style={st.wSmall}>
          UV {td.uv?.value ?? '-'} {uvDesc ? `(${uvDesc})` : ''}
        </Text>
      </View>
      <View style={st.wFoot}>
        {tmr ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={st.wSmall}>({s.tomorrow}) </Text>
            <Image source={{ uri: iconUrl(tmr.icon) }} style={{ width: 22, height: 22 }} />
            <Text style={st.wSmall}>
              {'  '}↓{tmr.min}°  ↑{tmr.max}°
            </Text>
          </View>
        ) : (
          <View />
        )}
        <Text style={st.wTiny}>
          {s.updated} {upd}
        </Text>
      </View>
    </LinearGradient>
  );
}

/** 出門一句話提點卡（放喺天氣卡下面） */
export function OutingTipCard({ tip, lang, onShare }: { tip: string; lang: Lang; onShare?: () => void }) {
  const { C, st, fontScale } = useTheme();
  const s = t(lang);
  return (
    <View
      style={[st.card, { borderLeftWidth: 4, borderLeftColor: C.accent }]}
      accessible
      accessibilityLabel={`${s.outingTip}：${tip}`}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={st.h3}>💡 {s.outingTip}</Text>
        {onShare && (
          <Pressable
            onPress={onShare}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={s.waShareToday}
          >
            <Text style={[st.link, { fontSize: Math.round(13 * fontScale) }]}>WhatsApp ↗</Text>
          </Pressable>
        )}
      </View>
      <Text style={[st.body, { marginTop: 6 }]}>{tip}</Text>
    </View>
  );
}

export function WarningBanner({ data, lang }: { data: WeatherBundle; lang: Lang }) {
  const s = t(lang);
  const { settings } = useApp();
  const [open, setOpen] = React.useState(false);
  const { st, isDark } = useTheme();
  if (!data.warnings.length) return null;
  const names = data.warnings.map((w) => w.name).join(lang === 'tc' ? '、' : ', ');
  return (
    <Pressable
      onPress={() => {
        hapticTap(settings.hapticFeedback);
        setOpen(!open);
      }}
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${s.warnings}：${names}`}
      accessibilityHint={s.a11yTapToggle}
      style={[st.card, { borderLeftWidth: 5, borderLeftColor: warningColor(data.warnings[0].code) }]}
    >
      <Text style={st.h3}>⚠️ {s.warnings}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {data.warnings.map((w) => (
          <View key={w.code} style={[st.pill, { backgroundColor: warningColor(w.code) }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{w.name}</Text>
            {isDark && warningColor(w.code) === '#111' ? <View style={{ position: 'absolute', inset: 0, borderRadius: 999, borderWidth: 1, borderColor: '#4b5563' }} /> : null}
          </View>
        ))}
      </View>
      {open && data.today.warningMessages.map((m, i) => (
        <Text key={i} style={[st.body, { marginTop: 8 }]}>{m}</Text>
      ))}
    </Pressable>
  );
}

export function Tile({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  const { st } = useTheme();
  return (
    <View style={st.tile} accessible accessibilityLabel={`${label} ${value}${sub ? `，${sub}` : ''}`}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, color ? { color } : null]}>{value}</Text>
      {sub ? <Text style={st.tileSub} numberOfLines={2}>{sub}</Text> : null}
    </View>
  );
}

export function aqhiColor(v?: string) {
  const n = parseInt(v ?? '0', 10);
  if (n <= 3) return '#16a34a';
  if (n <= 6) return '#ca8a04';
  if (n === 7) return '#ea580c';
  if (n <= 10) return '#dc2626';
  return '#7f1d1d';
}

export function NewsRow({ item, lang, compact }: { item: NewsItem; lang: Lang; compact?: boolean }) {
  const { isSaved, toggleSaved, settings } = useApp();
  const saved = isSaved(item.id);
  const { C, st } = useTheme();
  const s = t(lang);
  const [reading, setReading] = React.useState(false);

  const readItem = () => {
    hapticImpact(settings.hapticFeedback);
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    stopSpeaking();
    setReading(true);
    const text = item.summary ? `${item.title}。${item.summary}` : item.title;
    speak(text, {
      ...speechOptions(settings, 'anchor'),
      onDone: () => setReading(false),
      onError: () => setReading(false),
    });
  };

  return (
    <View style={st.newsRow}>
      <Pressable
        onPress={() => {
          hapticTap(settings.hapticFeedback);
          WebBrowser.openBrowserAsync(item.link);
        }}
        accessibilityRole="link"
        accessibilityLabel={`${item.title}，${item.source} ${timeAgo(item.date, lang)}`}
        style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}
      >
        <Text style={st.newsTitle} numberOfLines={compact ? 2 : 3}>{item.title}</Text>
        {!compact && item.summary ? <Text style={st.newsSum} numberOfLines={2}>{item.summary}</Text> : null}
        <Text style={st.newsMeta}>
          {item.source} · {timeAgo(item.date, lang)}
        </Text>
      </Pressable>
      {settings.a11yMode && (
        <Pressable
          hitSlop={10}
          onPress={readItem}
          accessibilityRole="button"
          accessibilityLabel={reading ? s.stopReading : s.readThisNews}
          style={{
            marginLeft: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
            backgroundColor: reading ? C.danger : C.accent,
          }}
        >
          <Text style={{ color: reading ? '#fff' : C.accentText, fontWeight: '700', fontSize: 14 }}>
            {reading ? '■' : '🔊'}
          </Text>
        </Pressable>
      )}
      <Pressable
        hitSlop={12}
        onPress={() => {
          hapticTap(settings.hapticFeedback);
          toggleSaved(item);
        }}
        accessibilityRole="button"
        accessibilityLabel={saved ? s.unsaveNews : s.saveNews}
        style={{ paddingLeft: 12 }}
      >
        <Text style={{ fontSize: 22, color: saved ? '#f59e0b' : C.tabIcon }}>{saved ? '★' : '☆'}</Text>
      </Pressable>
    </View>
  );
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  const { st } = useTheme();
  return (
    <View style={st.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={st.h3} accessibilityRole="header">{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { C, st } = useTheme();
  const { settings } = useApp();
  return (
    <Pressable
      onPress={() => {
        hapticTap(settings.hapticFeedback);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[st.chip, active && st.chipOn]}
    >
      <Text style={[st.chipText, active && { color: C.accentText }]}>{label}</Text>
    </Pressable>
  );
}

/** 市場行情卡：恒指、國指、恒生科指、美元/港元（升綠跌紅＋文字方向） */
export function MarketCard({ quotes, lang, error, embedded }: { quotes: MarketQuote[] | null; lang: Lang; error?: boolean; embedded?: boolean }) {
  const { C, st, fontScale } = useTheme();
  const s = t(lang);
  const stale = quotes?.some((q) => q.stale);
  const times = (quotes ?? []).map((q) => q.time).filter(Boolean).sort() as string[];
  const latest = times.length ? new Date(times[times.length - 1]) : null;
  const body = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
        <Text style={st.h3} accessibilityRole="header">{s.markets}</Text>
        <Text style={st.sub}>
          {stale ? `${s.marketStale} · ` : ''}
          {latest ? `${s.updated} ${pad(latest.getMonth() + 1)}/${pad(latest.getDate())} ${pad(latest.getHours())}:${pad(latest.getMinutes())}` : ''}
        </Text>
      </View>
      {!quotes && !error && <ActivityIndicator color={C.sub} style={{ margin: 10 }} />}
      {!quotes && error && <Text style={[st.sub, { marginTop: 8 }]}>{s.marketUnavailable}</Text>}
      {quotes && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {quotes.map((q) => {
            const color = q.change === undefined || q.change === 0 ? C.sub : q.change > 0 ? C.up : C.down;
            const arrow = q.change === undefined || q.change === 0 ? '' : q.change > 0 ? (lang === 'tc' ? '▲ 升 ' : '▲ ') : (lang === 'tc' ? '▼ 跌 ' : '▼ ');
            return (
              <View
                key={q.key}
                style={st.mTile}
                accessible
                accessibilityLabel={`${s.marketNames[q.key]} ${fmtPrice(q)}，${arrow}${fmtChange(q)}`}
              >
                <Text style={st.tileLabel}>{s.marketNames[q.key]}</Text>
                <Text style={[st.tileValue, { fontSize: Math.round(19 * fontScale) }]}>{fmtPrice(q)}</Text>
                <Text style={{ fontSize: Math.round(12 * fontScale), color, marginTop: 2, fontWeight: '600' }} numberOfLines={1}>
                  {arrow}{fmtChange(q)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </>
  );
  return embedded ? <View style={{ paddingTop: 10, paddingBottom: 6 }}>{body}</View> : <View style={st.card}>{body}</View>;
}

/** 多地區關注（屋企人）卡 ＋ 每行一鍵 WhatsApp 通知 */
export function WatchedPlacesCard({
  places,
  lang,
  onWhatsApp,
}: {
  places: WatchedWeather[];
  lang: Lang;
  onWhatsApp: (p: WatchedWeather) => void;
}) {
  const { C, st } = useTheme();
  const s = t(lang);
  if (!places.length) return null;
  return (
    <Section title={`🏠 ${s.watchedPlaces}`}>
      {places.map((p) => {
        const raining = (p.rainMm ?? 0) > 0;
        const rainText = raining ? s.rainingMm(p.rainMm!) : s.noRainNow;
        const title = p.label && p.label !== p.stationName ? `${p.label}（${p.stationName}）` : p.stationName;
        return (
          <View
            key={p.id}
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: C.line, gap: 8,
            }}
          >
            <View style={{ flex: 1 }} accessible accessibilityLabel={`${title}，${p.temp !== undefined ? `${p.temp.toFixed(1)}度` : ''}，${rainText}`}>
              <Text style={[st.body, { fontWeight: '700' }]}>{title}</Text>
              <Text style={st.sub}>
                {p.temp !== undefined ? `${p.temp.toFixed(1)}°C` : '--'} · {s.humidity} {p.humidity ?? '-'}% ·{' '}
                <Text style={{ color: raining ? C.cool : C.sub, fontWeight: raining ? '700' : '400' }}>
                  {raining ? '🌧️ ' : '☀️ '}{rainText}
                </Text>
              </Text>
            </View>
            <Pressable
              onPress={() => onWhatsApp(p)}
              accessibilityRole="button"
              accessibilityLabel={`${s.waNotifyPlace} ${title}`}
              style={{
                backgroundColor: '#16a34a', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>WhatsApp</Text>
            </Pressable>
          </View>
        );
      })}
    </Section>
  );
}

/** 九巴／城巴／港鐵實時到站卡 */
export function TransportCard({
  results,
  loading,
  lang,
  onRefresh,
}: {
  results: StopEtaResult[];
  loading: boolean;
  lang: Lang;
  onRefresh: () => void;
}) {
  const { C, st } = useTheme();
  const s = t(lang);
  if (!results.length && !loading) return null;
  return (
    <Section
      title={`🚌 ${s.transportTitle}`}
      right={
        <Pressable onPress={onRefresh} hitSlop={10} accessibilityRole="button" accessibilityLabel={s.refreshEta}>
          <Text style={st.link}>{loading ? s.loading : s.refreshEta}</Text>
        </Pressable>
      }
    >
      {loading && !results.length && <ActivityIndicator color={C.sub} style={{ margin: 10 }} />}
      {results.map((r) => {
        const stp = r.stop;
        const badge = operatorLabel(stp.operator, lang);
        const routeTitle = stp.operator === 'mtr' ? mtrLineName(stp.route, lang) : `${badge} ${stp.route}`;
        const stopName = lang === 'tc' ? stp.stopNameTc : stp.stopNameEn;
        return (
          <View
            key={stp.id}
            style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: C.line }}
            accessible
            accessibilityLabel={`${routeTitle} ${stopName}，${r.entries.length ? r.entries.map((e) => `${e.dest} ${fmtEta(e, lang)}`).join('，') : s.etaUnavailable}`}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <Text style={[st.body, { fontWeight: '700' }]}>{routeTitle} · {stopName}</Text>
            </View>
            {r.error ? (
              <Text style={[st.sub, { marginTop: 4 }]}>{s.etaUnavailable}</Text>
            ) : !r.entries.length ? (
              <Text style={[st.sub, { marginTop: 4 }]}>{s.etaNoBus}</Text>
            ) : (
              r.entries.slice(0, 3).map((e, idx) => (
                <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                  <Text style={st.sub} numberOfLines={1}>
                    → {e.dest}{e.platform ? ` (${s.platform} ${e.platform})` : ''}
                  </Text>
                  <Text style={[st.body, { fontWeight: '700', color: e.minutes !== null && e.minutes <= 3 ? C.up : C.text }]}>
                    {fmtEta(e, lang)}
                  </Text>
                </View>
              ))
            )}
          </View>
        );
      })}
    </Section>
  );
}
