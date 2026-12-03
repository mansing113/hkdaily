import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { NewsItem, timeAgo } from './api/news';
import { WeatherBundle, iconUrl, warningColor } from './api/weather';
import { Lang, t } from './i18n';
import { useApp } from './store';

export const C = {
  bg: '#f2f4f7',
  card: '#ffffff',
  text: '#111827',
  sub: '#6b7280',
  line: '#e5e7eb',
  accent: '#0a6cff',
  warm: '#f87171',
  cool: '#60a5fa',
};

const pad = (n: number) => String(n).padStart(2, '0');

function skyColors(icon?: number): [string, string] {
  if (!icon) return ['#3b82c4', '#7fb6e6'];
  if (icon >= 70 && icon <= 77) return ['#0f172a', '#334155']; // 夜間
  if (icon >= 60 && icon <= 65) return ['#475569', '#94a3b8']; // 雨、雷暴
  if (icon >= 53 && icon <= 54) return ['#64748b', '#a3b3c6']; // 多雲有雨
  if (icon >= 90) return ['#b45309', '#f59e0b']; // 熱
  return ['#2f7bd1', '#8cc3f0'];
}

/** 類似 iPhone 天氣 widget 嘅大卡 */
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

  return (
    <LinearGradient colors={skyColors(td.icon)} style={st.wcard}>
      <Text style={st.wDate}>{dateStr}</Text>
      <Text style={st.wPlace}>◉ {td.stationName}</Text>
      <View style={st.wMain}>
        {td.icon ? <Image source={{ uri: iconUrl(td.icon) }} style={st.wIcon} /> : null}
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

export function WarningBanner({ data, lang }: { data: WeatherBundle; lang: Lang }) {
  const s = t(lang);
  const [open, setOpen] = React.useState(false);
  if (!data.warnings.length) return null;
  return (
    <Pressable onPress={() => setOpen(!open)} style={[st.card, { borderLeftWidth: 5, borderLeftColor: warningColor(data.warnings[0].code) }]}>
      <Text style={st.h3}>{s.warnings}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {data.warnings.map((w) => (
          <View key={w.code} style={[st.pill, { backgroundColor: warningColor(w.code) }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{w.name}</Text>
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
  return (
    <View style={st.tile}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, color ? { color } : null]}>{value}</Text>
      {sub ? <Text style={st.tileSub} numberOfLines={1}>{sub}</Text> : null}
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
  const { isSaved, toggleSaved } = useApp();
  const saved = isSaved(item.id);
  return (
    <Pressable
      onPress={() => WebBrowser.openBrowserAsync(item.link)}
      style={({ pressed }) => [st.newsRow, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={st.newsTitle} numberOfLines={compact ? 2 : 3}>{item.title}</Text>
        {!compact && item.summary ? <Text style={st.newsSum} numberOfLines={2}>{item.summary}</Text> : null}
        <Text style={st.newsMeta}>
          {item.source} · {timeAgo(item.date, lang)}
        </Text>
      </View>
      <Pressable hitSlop={12} onPress={() => toggleSaved(item)} style={{ paddingLeft: 12 }}>
        <Text style={{ fontSize: 22, color: saved ? '#f59e0b' : '#9ca3af' }}>{saved ? '★' : '☆'}</Text>
      </Pressable>
    </Pressable>
  );
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={st.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={st.h3}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.chip, active && st.chipOn]}>
      <Text style={[st.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export const st = StyleSheet.create({
  wcard: { borderRadius: 24, padding: 18, marginHorizontal: 16, marginTop: 8 },
  wDate: { color: '#fff', textAlign: 'center', fontSize: 16 },
  wPlace: { color: '#fff', textAlign: 'center', fontSize: 16, marginTop: 2 },
  wMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  wIcon: { width: 56, height: 56, marginRight: 6 },
  wTemp: { color: '#fff', fontSize: 72, fontWeight: '300', letterSpacing: -2 },
  wUnit: { color: '#fff', fontSize: 22, marginTop: 8 },
  wMinMax: { color: '#fff', fontSize: 15, marginTop: 4 },
  wRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  wSmall: { color: '#fff', fontSize: 15 },
  wTiny: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  wFoot: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12,
    paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.5)',
  },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginHorizontal: 16, marginTop: 12 },
  h1: { fontSize: 30, fontWeight: '700', color: C.text, marginHorizontal: 16, marginTop: 8 },
  h3: { fontSize: 17, fontWeight: '700', color: C.text },
  body: { fontSize: 15, color: C.text, lineHeight: 22 },
  sub: { fontSize: 13, color: C.sub },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  tile: { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12 },
  tileLabel: { fontSize: 12, color: C.sub },
  tileValue: { fontSize: 22, fontWeight: '700', color: C.text, marginTop: 2 },
  tileSub: { fontSize: 12, color: C.sub, marginTop: 2 },
  newsRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  newsTitle: { fontSize: 16, fontWeight: '600', color: C.text, lineHeight: 22 },
  newsSum: { fontSize: 14, color: C.sub, marginTop: 4, lineHeight: 20 },
  newsMeta: { fontSize: 12, color: C.sub, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#e5e7eb', marginRight: 8 },
  chipOn: { backgroundColor: C.accent },
  chipText: { fontSize: 14, color: C.text, fontWeight: '600' },
  btn: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginHorizontal: 16, marginTop: 12 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
