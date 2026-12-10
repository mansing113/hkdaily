import { Alert, Linking } from 'react-native';
import { MarketQuote } from './api/finance';
import { NewsItem } from './api/news';
import { WatchedWeather, WeatherBundle } from './api/weather';
import { buildOutingTip } from './briefing';
import { Lang, t } from './i18n';
import { WhatsAppTemplate } from './store';

export const WA_PLACEHOLDERS = ['{place}', '{temp}', '{humidity}', '{rain}', '{warnings}', '{tip}', '{hsi}', '{date}', '{headlines}'] as const;

export type WhatsAppContext = {
  lang: Lang;
  weather: WeatherBundle | null;
  place?: WatchedWeather; // 指定某個關注地區（屋企人）；留空則用自己位置
  markets?: MarketQuote[] | null;
  headlines?: NewsItem[];
};

export function renderWhatsAppMessage(body: string, ctx: WhatsAppContext): string {
  const { lang, weather: w, place, markets, headlines } = ctx;
  const s = t(lang);
  const now = new Date();
  const dateStr =
    lang === 'tc'
      ? `${now.getMonth() + 1}月${now.getDate()}日（${s.weekdays[now.getDay()]}）`
      : `${s.weekdays[now.getDay()]}, ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;

  const placeName = place
    ? place.label || place.stationName
    : w?.today.stationName ?? (lang === 'tc' ? '香港' : 'Hong Kong');
  const tempVal = place ? place.temp : w?.today.temp;
  const humVal = place ? place.humidity : w?.today.humidity;
  const rainMm = place ? place.rainMm : w?.today.rainMm;

  const rainStr =
    rainMm !== undefined && rainMm > 0
      ? lang === 'tc'
        ? `過去一小時落緊雨（${rainMm} mm）`
        : `raining (${rainMm} mm past hour)`
      : lang === 'tc'
        ? '過去一小時無雨'
        : 'no rain in the past hour';

  const warnStr = w?.warnings.length
    ? lang === 'tc'
      ? `生效警告：${w.warnings.map((x) => x.name).join('、')}`
      : `Warnings: ${w.warnings.map((x) => x.name).join(', ')}`
    : lang === 'tc'
      ? '現時沒有天氣警告'
      : 'No weather warnings';

  const tipStr = w ? buildOutingTip(w, lang) : '';
  const hsi = markets?.find((m) => m.key === 'hsi');
  const hsiStr = hsi
    ? `${Math.round(hsi.price)}${hsi.changePct !== undefined ? ` (${hsi.changePct >= 0 ? '+' : ''}${hsi.changePct.toFixed(2)}%)` : ''}`
    : '-';
  const hlStr = (headlines ?? []).slice(0, 3).map((n, i) => `${i + 1}. ${n.title}`).join('\n');

  const vars: Record<string, string> = {
    '{place}': placeName,
    '{temp}': tempVal !== undefined ? tempVal.toFixed(1) : '-',
    '{humidity}': humVal !== undefined ? String(humVal) : '-',
    '{rain}': rainStr,
    '{warnings}': warnStr,
    '{tip}': tipStr,
    '{hsi}': hsiStr,
    '{date}': dateStr,
    '{headlines}': hlStr,
  };

  let out = body;
  for (const [k, v] of Object.entries(vars)) out = out.split(k).join(v);
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export async function sendWhatsApp(tpl: WhatsAppTemplate, ctx: WhatsAppContext) {
  const text = renderWhatsAppMessage(tpl.body, ctx);
  const digits = (tpl.phone ?? '').replace(/[^\d]/g, '');
  const url = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(t(ctx.lang).waOpenError);
  }
}
