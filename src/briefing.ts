import * as Notifications from 'expo-notifications';
import { NewsItem } from './api/news';
import { WeatherBundle } from './api/weather';
import { Lang, t } from './i18n';
import { Settings } from './store';

export function greeting(lang: Lang, d = new Date()) {
  const s = t(lang);
  const h = d.getHours();
  return h < 12 ? s.morning : h < 18 ? s.afternoon : s.evening;
}

/** 朗讀用嘅每日摘要 */
export function buildBriefing(lang: Lang, w: WeatherBundle, local: NewsItem[], world: NewsItem[]): string {
  const s = t(lang);
  const d = new Date();
  const td = w.today;
  const parts: string[] = [];
  if (lang === 'tc') {
    parts.push(`${greeting(lang)}，今日係${d.getMonth() + 1}月${d.getDate()}號，${s.weekdays[d.getDay()]}。`);
    if (td.temp !== undefined) parts.push(`${td.stationName}而家${td.temp}度，相對濕度百分之${td.humidity ?? '-'}。`);
    if (td.min !== undefined && td.max !== undefined) parts.push(`今日最低${td.min}度，最高${td.max}度。`);
    if (w.warnings.length) parts.push(`現正生效嘅警告：${w.warnings.map((x) => x.name).join('、')}。`);
    if (td.forecastDesc) parts.push(`天文台預測：${td.forecastDesc}`);
    if (td.aqhi) parts.push(`空氣質素健康指數${td.aqhi.value}，屬於${td.aqhi.level}。`);
    if (local.length) parts.push(`本地頭條。${local.slice(0, 3).map((n, i) => `第${i + 1}，${n.title}。`).join('')}`);
    if (world.length) parts.push(`國際頭條。${world.slice(0, 3).map((n, i) => `第${i + 1}，${n.title}。`).join('')}`);
  } else {
    parts.push(`${greeting(lang)}. Today is ${s.weekdays[d.getDay()]}, ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`);
    if (td.temp !== undefined) parts.push(`At ${td.stationName} it is ${td.temp} degrees, humidity ${td.humidity ?? '-'} percent.`);
    if (td.min !== undefined && td.max !== undefined) parts.push(`Today's low ${td.min}, high ${td.max}.`);
    if (w.warnings.length) parts.push(`Warnings in force: ${w.warnings.map((x) => x.name).join(', ')}.`);
    if (td.forecastDesc) parts.push(`Forecast: ${td.forecastDesc}`);
    if (td.aqhi) parts.push(`AQHI is ${td.aqhi.value}, ${td.aqhi.level}.`);
    if (local.length) parts.push(`Local headlines. ${local.slice(0, 3).map((n) => n.title + '.').join(' ')}`);
    if (world.length) parts.push(`World headlines. ${world.slice(0, 3).map((n) => n.title + '.').join(' ')}`);
  }
  return parts.join(' ');
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotifyPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted;
}

/**
 * Expo Go 冇得喺背景攞新數據，所以每次開 app 就用最新嘅九天預報
 * 預先排定未來 7 日每朝嘅通知，內容係當日預測。
 */
export async function scheduleDaily(settings: Settings, w: WeatherBundle | null) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notifyEnabled) return;
  if (!(await ensureNotifyPermission())) return;
  const s = t(settings.lang);
  const now = new Date();

  for (let i = 0; i < 8; i++) {
    const at = new Date(now);
    at.setDate(now.getDate() + i);
    at.setHours(settings.notifyHour, settings.notifyMinute, 0, 0);
    if (at <= now) continue;

    const ymd = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, '0')}${String(at.getDate()).padStart(2, '0')}`;
    const day = w?.forecast.find((f) => f.date === ymd);
    let body: string;
    if (day) {
      body = `${day.min}–${day.max}°C · ${day.rhMin}–${day.rhMax}% · ${day.weather}`;
    } else if (i === 0 && w) {
      body = w.today.forecastDesc;
    } else {
      body = settings.lang === 'tc' ? '撳入嚟睇今日天氣同新聞' : "Tap to see today's weather and news";
    }
    await Notifications.scheduleNotificationAsync({
      content: { title: `${greeting(settings.lang, at)} · ${s.notifyTitle(s.weekdays[at.getDay()])}`, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  }
}

export async function sendTest(lang: Lang, w: WeatherBundle | null) {
  if (!(await ensureNotifyPermission())) return false;
  const s = t(lang);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${s.appName} · ${s.today}`,
      body: w ? `${w.today.stationName} ${w.today.temp ?? '-'}°C · ${s.humidity} ${w.today.humidity ?? '-'}% · ${w.today.forecastDesc}` : s.loading,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
  return true;
}
