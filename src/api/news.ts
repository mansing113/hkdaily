import { XMLParser } from 'fast-xml-parser';
import { Lang } from '../i18n';

export type Category = 'local' | 'greaterchina' | 'international' | 'finance' | 'sport' | 'bbc';
export const CATEGORIES: Category[] = ['local', 'greaterchina', 'international', 'finance', 'sport', 'bbc'];

export type NewsItem = {
  id: string;
  title: string;
  link: string;
  summary: string;
  date?: string; // ISO
  source: string;
  category: Category;
};

const RTHK = 'https://rthk9.rthk.hk/rthk/news/rss';

function feedUrl(cat: Category, lang: Lang): string {
  if (cat === 'bbc') {
    return lang === 'tc'
      ? 'https://feeds.bbci.co.uk/zhongwen/trad/rss.xml'
      : 'https://feeds.bbci.co.uk/news/world/rss.xml';
  }
  if (lang === 'tc') {
    return cat === 'greaterchina'
      ? `${RTHK}/c_expressnews_greaterchina.xml`
      : `${RTHK}/c_expressnews_c${cat}.xml`;
  }
  return `${RTHK}/e_expressnews_e${cat}.xml`;
}

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true });

const clean = (s: unknown) =>
  String(s ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const cache = new Map<string, { at: number; items: NewsItem[] }>();

export async function fetchNews(cat: Category, lang: Lang, force = false): Promise<NewsItem[]> {
  const url = feedUrl(cat, lang);
  const hit = cache.get(url);
  if (!force && hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.items;

  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const xml = await r.text();
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel;
  const raw = channel?.item ?? [];
  const list = Array.isArray(raw) ? raw : [raw];
  const source = cat === 'bbc' ? 'BBC' : lang === 'tc' ? '香港電台' : 'RTHK';

  const items: NewsItem[] = list.slice(0, 40).map((it: any) => {
    const link = clean(it.link || it.guid);
    const d = it.pubDate ? new Date(it.pubDate) : undefined;
    return {
      id: link,
      title: clean(it.title),
      link,
      summary: clean(it.description).slice(0, 300),
      date: d && !isNaN(d.getTime()) ? d.toISOString() : undefined,
      source,
      category: cat,
    };
  });
  cache.set(url, { at: Date.now(), items });
  return items;
}

export function timeAgo(iso: string | undefined, lang: Lang): string {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return lang === 'tc' ? `${mins} 分鐘前` : `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return lang === 'tc' ? `${h} 小時前` : `${h}h ago`;
  const d = Math.round(h / 24);
  return lang === 'tc' ? `${d} 日前` : `${d}d ago`;
}
