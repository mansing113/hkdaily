import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { Coords } from './data/stations';
import { FontScale, useApp } from './store';

export type Palette = {
  bg: string;
  card: string;
  text: string;
  sub: string;
  line: string;
  accent: string;
  accentText: string;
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
  borderW: number;
};

export const LIGHT: Palette = {
  bg: '#f2f4f7',
  card: '#ffffff',
  text: '#111827',
  sub: '#6b7280',
  line: '#e5e7eb',
  accent: '#0a6cff',
  accentText: '#ffffff',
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
  borderW: 0,
};

export const DARK: Palette = {
  bg: '#000000',
  card: '#111827',
  text: '#f9fafb',
  sub: '#9ca3af',
  line: '#1f2937',
  accent: '#3b82f6',
  accentText: '#ffffff',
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
  borderW: 0,
};

/** 純黑高對比模式（WCAG AAA，方便弱視／低視力人士） */
export const HIGH_CONTRAST: Palette = {
  bg: '#000000',
  card: '#000000',
  text: '#ffffff',
  sub: '#fde047',
  line: '#ffffff',
  accent: '#facc15',
  accentText: '#000000',
  warm: '#fda4af',
  cool: '#7dd3fc',
  chip: '#18181b',
  control: '#18181b',
  track: '#3f3f46',
  tabBar: '#000000',
  tabIcon: '#d4d4d8',
  tabLabel: '#e4e4e7',
  input: '#000000',
  up: '#4ade80',
  down: '#fb7185',
  danger: '#dc2626',
  borderW: 1.5,
};

export function makeStyles(C: Palette, scale: FontScale = 1) {
  const f = (n: number) => Math.round(n * scale);
  const border = C.borderW ? { borderWidth: C.borderW, borderColor: C.line } : {};
  const wide = scale >= 1.3;
  return StyleSheet.create({
    wcard: { borderRadius: 24, padding: 18, marginHorizontal: 16, marginTop: 8, ...border },
    wDate: { color: '#fff', textAlign: 'center', fontSize: f(16) },
    wPlace: { color: '#fff', textAlign: 'center', fontSize: f(16), marginTop: 2 },
    wMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
    wIcon: { width: 56, height: 56, marginRight: 6 },
    wTemp: { color: '#fff', fontSize: Math.min(f(72), 92), fontWeight: '300', letterSpacing: -2 },
    wUnit: { color: '#fff', fontSize: f(22), marginTop: 8 },
    wMinMax: { color: '#fff', fontSize: f(15), marginTop: 4 },
    wRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginTop: 4 },
    wSmall: { color: '#fff', fontSize: f(15) },
    wTiny: { color: 'rgba(255,255,255,0.9)', fontSize: f(12) },
    wFoot: {
      flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 12,
      paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.5)',
    },
    card: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginHorizontal: 16, marginTop: 12, ...border },
    h1: { fontSize: f(30), fontWeight: '700', color: C.text, marginHorizontal: 16, marginTop: 8 },
    h3: { fontSize: f(17), fontWeight: '700', color: C.text },
    body: { fontSize: f(15), color: C.text, lineHeight: f(22) },
    sub: { fontSize: f(13), color: C.sub, lineHeight: f(18) },
    pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    tile: { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12, ...border },
    tileLabel: { fontSize: f(12), color: C.sub },
    tileValue: { fontSize: f(22), fontWeight: '700', color: C.text, marginTop: 2 },
    tileSub: { fontSize: f(12), color: C.sub, marginTop: 2 },
    newsRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, alignItems: 'center' },
    newsTitle: { fontSize: f(16), fontWeight: '600', color: C.text, lineHeight: f(22) },
    newsSum: { fontSize: f(14), color: C.sub, marginTop: 4, lineHeight: f(20) },
    newsMeta: { fontSize: f(12), color: C.sub, marginTop: 4 },
    chip: { paddingHorizontal: 14, paddingVertical: Math.max(7, Math.round(7 * scale)), borderRadius: 999, backgroundColor: C.chip, marginRight: 8, ...border },
    chipOn: { backgroundColor: C.accent, borderColor: C.accent },
    chipText: { fontSize: f(14), color: C.text, fontWeight: '600' },
    btn: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: Math.max(13, Math.round(13 * scale)), alignItems: 'center', marginHorizontal: 16, marginTop: 12 },
    btnBig: { backgroundColor: C.accent, borderRadius: 18, paddingVertical: 20, paddingHorizontal: 16, alignItems: 'center', marginHorizontal: 16, marginTop: 12, minHeight: 68, justifyContent: 'center', ...border },
    btnText: { color: C.accentText, fontSize: f(16), fontWeight: '700' },
    btnBigText: { color: C.accentText, fontSize: f(20), fontWeight: '800' },
    link: { color: C.accent, fontWeight: '700', fontSize: f(15) },
    input: {
      backgroundColor: C.input, color: C.text, borderRadius: 10, borderWidth: C.borderW || StyleSheet.hairlineWidth, borderColor: C.line,
      paddingHorizontal: 12, paddingVertical: 9, fontSize: f(15), marginTop: 6,
    },
    mTile: { width: wide ? '100%' : '48%', backgroundColor: C.bg, borderRadius: 12, padding: 10, marginTop: 8, ...border },
  });
}

export type Styles = ReturnType<typeof makeStyles>;
export type Theme = { C: Palette; st: Styles; isDark: boolean; fontScale: FontScale; highContrast: boolean };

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

const DEFAULT_THEME: Theme = { C: LIGHT, st: makeStyles(LIGHT, 1), isDark: false, fontScale: 1, highContrast: false };
const ThemeCtx = createContext<Theme>(DEFAULT_THEME);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, loc } = useApp();
  const mode = settings.themeMode;
  const [night, setNight] = useState(() => isNightNow(loc.coords));

  useEffect(() => {
    if (mode !== 'auto') return;
    const tick = () => setNight(isNightNow(loc.coords));
    tick();
    const id = setInterval(tick, 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [mode, loc.coords]);

  const hc = settings.a11yMode && settings.highContrast;
  const isDark = hc || mode === 'dark' || (mode === 'auto' && night);
  const fontScale = settings.fontScale || 1;
  const value = useMemo<Theme>(() => {
    const C = hc ? HIGH_CONTRAST : isDark ? DARK : LIGHT;
    return { C, st: makeStyles(C, fontScale), isDark, fontScale, highContrast: hc };
  }, [hc, isDark, fontScale]);

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeCtx);
}
