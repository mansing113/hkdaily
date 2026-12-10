import * as Speech from 'expo-speech';
import { Lang } from './i18n';
import { BriefingStyle, Settings } from './store';

/**
 * 語音播放服務。預設用裝置內置 TTS（expo-speech）；
 * 日後要接駁雲端 TTS（ElevenLabs / Azure 等），實作一個 TtsEngine 再 setTtsEngine() 就得，
 * 畫面嗰邊唔使改。
 */
export type SpeakOptions = {
  language: string;
  voice?: string;
  rate: number;
  pitch: number;
  onDone?: () => void;
  onError?: (e: unknown) => void;
};

export interface TtsEngine {
  id: string;
  speak(text: string, opts: SpeakOptions): void | Promise<void>;
  stop(): void | Promise<void>;
}

/** 長文切句，避免超過 Android TTS 單次長度上限 */
function chunk(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const parts = text.match(/[^。！？!?；;.\n]+[。！？!?；;.\n]*/g) ?? [text];
  const out: string[] = [];
  let cur = '';
  for (const p of parts) {
    if ((cur + p).length > max && cur) {
      out.push(cur);
      cur = '';
    }
    cur += p.length > max ? p.slice(0, max) : p;
  }
  if (cur) out.push(cur);
  return out;
}

export const deviceEngine: TtsEngine = {
  id: 'device',
  speak(text, o) {
    const max = Math.min(Speech.maxSpeechInputLength || 4000, 3500);
    const parts = chunk(text, max);
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      Speech.speak(p, {
        language: o.language,
        voice: o.voice,
        rate: o.rate,
        pitch: o.pitch,
        onDone: last ? o.onDone : undefined,
        onStopped: last ? o.onDone : undefined,
        onError: (e) => o.onError?.(e),
      });
    });
  },
  stop() {
    return Speech.stop();
  },
};

let engine: TtsEngine = deviceEngine;

export function setTtsEngine(e: TtsEngine) {
  Promise.resolve(engine.stop()).catch(() => {});
  engine = e;
}

export function speak(text: string, opts: SpeakOptions) {
  return engine.speak(text, opts);
}

export function stopSpeaking() {
  return Promise.resolve(engine.stop()).catch(() => {});
}

export const speechLang = (lang: Lang) => (lang === 'tc' ? 'zh-HK' : 'en-GB');

/** 唔同語氣模式嘅聲線微調（疊加喺用戶設定之上） */
export const STYLE_TUNING: Record<BriefingStyle, { rate: number; pitch: number }> = {
  anchor: { rate: 1, pitch: 1 },
  driver: { rate: 1.06, pitch: 0.9 },
  spicy: { rate: 1.12, pitch: 0.85 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function speechOptions(settings: Settings, style: BriefingStyle = settings.briefingStyle): Omit<SpeakOptions, 'onDone' | 'onError'> {
  const tune = STYLE_TUNING[style];
  return {
    language: speechLang(settings.lang),
    voice: (settings.lang === 'tc' ? settings.speechVoiceTc : settings.speechVoiceEn) || undefined,
    rate: clamp(settings.speechRate * tune.rate, 0.3, 2),
    pitch: clamp(settings.speechPitch * tune.pitch, 0.5, 2),
  };
}

const norm = (s: string) => s.replace('_', '-').toLowerCase();

/** 篩選裝置上支援指定語言嘅人聲（廣東話：zh-HK / yue） */
export async function listVoices(lang: Lang): Promise<Speech.Voice[]> {
  let voices = await Speech.getAvailableVoicesAsync();
  if (!voices.length) {
    // Android TTS 引擎第一次初始化可能未返回，等一陣再試
    await new Promise((r) => setTimeout(r, 800));
    voices = await Speech.getAvailableVoicesAsync();
  }
  const match = (v: Speech.Voice) => {
    const l = norm(v.language);
    return lang === 'tc' ? l.startsWith('zh-hk') || l.startsWith('yue') : l.startsWith('en');
  };
  return voices
    .filter(match)
    .sort((a, b) => a.language.localeCompare(b.language) || (a.name || a.identifier).localeCompare(b.name || b.identifier));
}

export const voiceLabel = (v: Speech.Voice) =>
  `${v.name || v.identifier}${v.quality === Speech.VoiceQuality.Enhanced ? ' ★' : ''} · ${v.language}`;
