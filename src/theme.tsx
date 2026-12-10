import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { Coords } from './data/stations';
import { useApp } from './store';

export type Palette = {
  bg: string;
  card: string;
  text: string;
  sub: string;
  line: string;
  accent: string;
  warm: string;
  cool: string;
  chip: string;
  control: string;
  track: string;
  tabBar: string;
  tabIcon: string;
  tabLabel: string;
  input: string;
  up: string;
  down: string;
  danger: string;
};

export const LIGHT: Palette = {
  bg: '#f2f4f7',
  card: '#ffffff',
  text: '#111827',
  sub: '#6b7280',
  line: '#e5e7eb',
  accent: '#0a6cff',
  warm: '#f87171',
  cool: '#60a5fa',
  chip: '#e5e7eb',
  control: '#e5e7eb',
  track: '#e5e7eb',
  tabBar: '#ffffff',
  tabIcon: '#9ca3af',
  tabLabel: '#6b7280',
  input: '#f9fafb',
  up: '#16a34a', // 香港慣例：升綠跌紅
  down: '#dc2626',
  danger: '#ef4444',
};

export const DARK: Palette = {
  bg: '#000000',
  card: '#111827',
  text: '#f9fafb',
  sub: '#9ca3af',
  line: '#1f2937',
  accent: '#3b82f6',
  warm: '#f87171',
  cool: '#60a5fa',
  chip: '#1f2937',
  control: '#1f2937',
  track: '#1f2937',
  tabBar: '#0a0a0a',
  tabIcon: '#6b7280',
  tabLabel: '#9ca3af',
  input: '#0b1220',
  up: '#22c55e',
  down: '#f87171',
  danger: '#ef4444',
};

export function makeStyles(C: Palette) {
  return StyleSheet.create({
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
    chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: C.chip, marginRight: 8 },
    chipOn: { backgroundColor: C.accent },
    chipText: { fontSize: 14, color: C.text, fontWeight: '600' },
    btn: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginHorizontal: 16, marginTop: 12 },
    btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    link: { color: C.accent, fontWeight: '600' },
    input: {
      backgroundColor: C.input, color: C.text, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line,
      paddingHorizontal: 12, paddingVertical: 9, fontSize: 15, marginTop: 6,
    },
    mTile: { width: '48%', backgroundColor: C.bg, borderRadius: 12, padding: 10, marginTop: 8 },
  });
}

export type Styles = ReturnType<typeof makeStyles>;
export type Theme = { C: Palette; st: Styles; isDark: boolean };

const LIGHT_THEME: Theme = { C: LIGHT, st: makeStyles(LIGHT), isDark: false };
const DARK_THEME: Theme = { C: DARK, st: makeStyles(DARK), isDark: true };

// ───────────── 日出日落（NOAA 簡化公式，誤差約 1–2 分鐘） ─────────────
const RAD = Math.PI / 180;

export function sunTimes(date: Date, { lat, lon }: Coords): { rise: Date; set: Date } | null {
  const noon = new Date(date);
  noon.setHours(12, 0, 0, 0);
  const jd = noon.getTime() / 86400000 + 2440587.5;
  const n = Math.round(jd - 2451545.0 + 0.0008);
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const Cc = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const lambda = (M + Cc + 180 + 102.9372) % 360;
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.44 * RAD);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
  if (!Number.isFinite(cosW) || cosW < -1 || cosW > 1) return null; // 極晝／極夜
  const w0 = Math.acos(cosW) / RAD;
  const toDate = (j: number) => new Date((j - 2440587.5) * 86400000);
  return { rise: toDate(jTransit - w0 / 360), set: toDate(jTransit + w0 / 360) };
}

/** 夜晚＝日落後至日出前；計唔到就用 19:00–05:59 */
export function isNightNow(coords: Coords, now = new Date()): boolean {
  const sun = sunTimes(now, coords);
  if (!sun) {
    const h = now.getHours();
    return h >= 19 || h < 6;
  }
  return now < sun.rise || now >= sun.set;
}

const ThemeCtx = createContext<Theme>(LIGHT_THEME);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, loc } = useApp();
  const mode = settings.themeMode;
  const [night, setNight] = useState(() => isNightNow(loc.coords));

  useEffect(() => {
    if (mode !== 'auto') return;
    const tick = () => setNight(isNightNow(loc.coords));
    tick();
    // 每分鐘檢查一次，跨過日出／日落就即時轉；返前景亦即刻重新計
    const id = setInterval(tick, 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [mode, loc.coords]);

  const isDark = mode === 'dark' || (mode === 'auto' && night);
  const value = useMemo(() => (isDark ? DARK_THEME : LIGHT_THEME), [isDark]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeCtx);
}
