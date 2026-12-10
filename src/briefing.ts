import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { MarketQuote } from './api/finance';
import { NewsItem } from './api/news';
import { StopEtaResult, fmtEta, mtrLineName, operatorLabel } from './api/transport';
import { Warning, WeatherBundle, warningLevel } from './api/weather';
import { Lang, t } from './i18n';
import { BriefingStyle, LlmProvider, Settings } from './store';

export function greeting(lang: Lang, d = new Date()) {
  const s = t(lang);
  const h = d.getHours();
  return h < 12 ? s.morning : h < 18 ? s.afternoon : s.evening;
}

export type BriefingInput = {
  lang: Lang;
  weather: WeatherBundle;
  local: NewsItem[];
  world: NewsItem[];
  finance: NewsItem[];
  markets: MarketQuote[] | null;
  etas?: StopEtaResult[];
};

/** 綜合氣溫、溫差、降雨、警告、UV、AQHI 生成實用「出門一句話提點」 */
export function buildOutingTip(w: WeatherBundle, lang: Lang): string {
  const td = w.today;
  const tips: string[] = [];
  const tc = w.warnings.find((x) => x.group === 'WTCSGNL' || x.code.startsWith('TC'));
  const rain = w.warnings.find((x) => x.group === 'WRAIN' || x.code.startsWith('WRAIN'));
  const tcLv = tc ? warningLevel(tc.code) : 0;
  const rainLv = rain ? warningLevel(rain.code) : 0;

  if (tcLv >= 8 || rainLv >= 2) {
    tips.push(lang === 'tc' ? '現正懸掛強烈風暴或紅黑雨警告，如非必要切勿外出' : 'Severe storm or red/black rainstorm warning in force; stay indoors');
  } else if (rainLv >= 1 || (td.rainMm ?? 0) > 0 || /雨|rain|shower/i.test(td.forecastDesc)) {
    tips.push(lang === 'tc' ? '今日有雨，出門記得帶遮' : 'Rain expected today, bring an umbrella');
  }

  const hi = td.max ?? td.temp;
  const lo = td.min ?? td.temp;
  if (hi !== undefined && hi >= 32) {
    tips.push(lang === 'tc' ? '天氣酷熱，著輕便衫同多飲水' : 'Very hot; dress lightly and stay hydrated');
  } else if (lo !== undefined && lo <= 14) {
    tips.push(lang === 'tc' ? '天氣寒冷，記得著夠保暖衣物' : 'Cold weather; wear warm layers');
  } else if (hi !== undefined && lo !== undefined && hi - lo >= 6) {
    tips.push(lang === 'tc' ? '早晚溫差較大，建議帶件薄褸' : 'Wide temperature swing; bring a light jacket');
  }

  if (td.uv && Number(td.uv.value) >= 6) {
    tips.push(lang === 'tc' ? '紫外線偏高，注意防曬' : 'High UV; use sun protection');
  }
  const aqhiNum = td.aqhi ? parseInt(td.aqhi.value, 10) : 0;
  if (aqhiNum >= 7) {
    tips.push(lang === 'tc' ? '空氣質素較差，建議戴口罩減少戶外劇烈運動' : 'Poor air quality; wear a mask and limit strenuous outdoor activity');
  }

  if (!tips.length) {
    return lang === 'tc' ? '今日天氣整體舒適，放心出門，祝你有愉快一日！' : 'Weather looks comfortable today. Have a great day out!';
  }
  return lang === 'tc' ? `${tips.slice(0, 3).join('；')}。` : `${tips.slice(0, 3).join('. ')}.`;
}

function etaSpeechLine(lang: Lang, etas?: StopEtaResult[]): string | null {
  if (!etas?.length) return null;
  const lines = etas
    .filter((r) => !r.error && r.entries.length > 0)
    .slice(0, 3)
    .map((r) => {
      const s = r.stop;
      const e = r.entries[0];
      const name = s.operator === 'mtr' ? mtrLineName(s.route, lang) : `${operatorLabel(s.operator, lang)}${s.route}`;
      const stopName = lang === 'tc' ? s.stopNameTc : s.stopNameEn;
      return lang === 'tc'
        ? `${name}${stopName}往${e.dest}，${fmtEta(e, lang)}`
        : `${name} at ${stopName} to ${e.dest}, ${fmtEta(e, lang)}`;
    });
  if (!lines.length) return null;
  return lang === 'tc' ? `交通方面，${lines.join('；')}。` : `Transit: ${lines.join('; ')}.`;
}

const r1 = (n: number) => String(Math.round(n * 10) / 10);
const quote = (m: MarketQuote[] | null, k: MarketQuote['key']) => m?.find((q) => q.key === k);

// ───────────────────────── 正經主播版 ─────────────────────────
function marketLinesAnchor(lang: Lang, markets: MarketQuote[] | null): string | null {
  if (!markets?.length) return null;
  const names = t(lang).marketNames;
  const idx = markets.filter((q) => q.key !== 'usdhkd');
  const fx = quote(markets, 'usdhkd');
  if (lang === 'tc') {
    const parts = idx.map((q) => {
      let s = `${names[q.key]}報${Math.round(q.price)}點`;
      if (q.change !== undefined && q.changePct !== undefined) {
        const dir = q.change > 0 ? '升' : q.change < 0 ? '跌' : '無升跌';
        s += q.change === 0 ? `，${dir}` : `，${dir}${Math.abs(Math.round(q.change))}點，即百分之${Math.abs(q.changePct).toFixed(2)}`;
      }
      return s;
    });
    let out = parts.length ? `財經方面，${parts.join('；')}。` : '財經方面。';
    if (fx) out += `美元兌港元報${fx.price.toFixed(4)}。`;
    return out;
  }
  const parts = idx.map((q) => {
    let s = `the ${names[q.key]} is at ${Math.round(q.price)}`;
    if (q.change !== undefined && q.changePct !== undefined && q.change !== 0) {
      s += `, ${q.change > 0 ? 'up' : 'down'} ${Math.abs(Math.round(q.change))} points or ${Math.abs(q.changePct).toFixed(2)} percent`;
    }
    return s;
  });
  let out = parts.length ? `Markets: ${parts.join('; ')}.` : 'Markets.';
  if (fx) out += ` One US dollar buys ${fx.price.toFixed(4)} Hong Kong dollars.`;
  return out;
}

/** 朗讀用嘅每日摘要（正經主播版；亦係 LLM 改寫嘅事實底稿） */
export function buildBriefing(input: BriefingInput): string {
  const { lang, weather: w, local, world, finance, markets, etas } = input;
  const s = t(lang);
  const d = new Date();
  const td = w.today;
  const parts: string[] = [];
  const mk = marketLinesAnchor(lang, markets);
  const tip = buildOutingTip(w, lang);
  const tr = etaSpeechLine(lang, etas);
  if (lang === 'tc') {
    parts.push(`${greeting(lang)}，今日係${d.getMonth() + 1}月${d.getDate()}號，${s.weekdays[d.getDay()]}。`);
    parts.push(`出門提點：${tip}`);
    if (td.temp !== undefined) parts.push(`${td.stationName}而家${td.temp}度，相對濕度百分之${td.humidity ?? '-'}。`);
    if (td.min !== undefined && td.max !== undefined) parts.push(`今日最低${td.min}度，最高${td.max}度。`);
    if (w.warnings.length) parts.push(`現正生效嘅警告：${w.warnings.map((x) => x.name).join('、')}。`);
    if (td.forecastDesc) parts.push(`天文台預測：${td.forecastDesc}`);
    if (td.aqhi) parts.push(`空氣質素健康指數${td.aqhi.value}，屬於${td.aqhi.level}。`);
    if (tr) parts.push(tr);
    if (mk) parts.push(mk);
    if (finance.length) parts.push(`財經頭條。${finance.slice(0, 3).map((n, i) => `第${i + 1}，${n.title}。`).join('')}`);
    if (local.length) parts.push(`本地頭條。${local.slice(0, 3).map((n, i) => `第${i + 1}，${n.title}。`).join('')}`);
    if (world.length) parts.push(`國際頭條。${world.slice(0, 3).map((n, i) => `第${i + 1}，${n.title}。`).join('')}`);
  } else {
    parts.push(`${greeting(lang)}. Today is ${s.weekdays[d.getDay()]}, ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`);
    parts.push(`Outing tip: ${tip}`);
    if (td.temp !== undefined) parts.push(`At ${td.stationName} it is ${td.temp} degrees, humidity ${td.humidity ?? '-'} percent.`);
    if (td.min !== undefined && td.max !== undefined) parts.push(`Today's low ${td.min}, high ${td.max}.`);
    if (w.warnings.length) parts.push(`Warnings in force: ${w.warnings.map((x) => x.name).join(', ')}.`);
    if (td.forecastDesc) parts.push(`Forecast: ${td.forecastDesc}`);
    if (td.aqhi) parts.push(`AQHI is ${td.aqhi.value}, ${td.aqhi.level}.`);
    if (tr) parts.push(tr);
    if (mk) parts.push(mk);
    if (finance.length) parts.push(`Finance headlines. ${finance.slice(0, 3).map((n) => n.title + '.').join(' ')}`);
    if (local.length) parts.push(`Local headlines. ${local.slice(0, 3).map((n) => n.title + '.').join(' ')}`);
    if (world.length) parts.push(`World headlines. ${world.slice(0, 3).map((n) => n.title + '.').join(' ')}`);
  }
  return parts.join('\n');
}

// ───────────────────── 港式口語模板改寫引擎（離線） ─────────────────────
type Facts = {
  greet: string;
  M: number;
  D: number;
  wd: string;
  date: string;
  weekend: boolean;
  temp: string;
  max: string;
  min: string;
  hum?: string;
  band?: 'hot' | 'warm' | 'mild' | 'cool' | 'cold';
  tcLevel: number;
  tcName: string;
  rainLevel: number;
  showers: boolean;
  hotWarn: boolean;
  coldWarn: boolean;
  others: string;
  aqhi?: number;
  uv?: number;
  hsiMove?: 'upBig' | 'upSmall' | 'flat' | 'downSmall' | 'downBig';
  pct: string;
  pts: string;
  rate?: string;
  local: string[];
  world: string[];
  finance: string[];
};

type L = (f: Facts) => string[];
type Persona = {
  open: L; hot: L; warm: L; mild: L; cool: L; cold: L;
  rain1: L; rain2: L; rain3: L; showers: L;
  tc8: L; tc3: L; tc1: L; workday: L; weekend: L;
  hotWarn: L; coldWarn: L; otherWarn: L; aqhi: L; uv: L;
  upBig: L; upSmall: L; flat: L; downSmall: L; downBig: L; fx: L;
  introLocal: string[]; introWorld: string[]; introFinance: string[];
  order: string[]; react: string[]; close: L;
};

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

const DRIVER_TC: Persona = {
  open: (f) => [
    `喂老細，上車上車！${f.greet}呀！今日${f.M}月${f.D}號${f.wd}，坐穩扶好，大佬我一路揸一路同你吹吓今日啲嘢！`,
    `嚟嚟嚟，坐好佢！${f.greet}！今日${f.wd}，${f.M}月${f.D}號，車費照計，新聞送你，免費㗎咋！`,
    `哎呀${f.greet}呀老友！今日${f.M}月${f.D}號${f.wd}喎，我同你講呀，今日啲嘢真係多到爆！`,
  ],
  hot: (f) => [
    `今日最高${f.max}度呀大佬！熱到融呀！行出街好似入咗焗爐咁，我呢架車冷氣開到盡都頂唔順呀！`,
    `${f.max}度喎！個太陽猛到呢，擺隻雞蛋喺車頭蓋都煎得熟呀！`,
  ],
  warm: (f) => [
    `而家${f.temp}度，最高去到${f.max}度，焗到成身汗，記得飲多啲水呀老友，唔好中暑呀！`,
    ...(f.hum ? [`${f.temp}度咋，但係濕度百分之${f.hum}，黐立立，成個人好似浸咗喺糖水度咁！`] : []),
  ],
  mild: (f) => [
    `而家${f.temp}度，唔凍唔熱，啱啱好！呢啲天氣開窗兜風一流，揸去西貢食海鮮就最正！`,
    `${f.temp}度，好天氣嚟㗎，咁好天仲要返工，真係嘥咗佢呀！`,
  ],
  cool: (f) => [
    `而家${f.temp}度，有啲涼喇喎，最低${f.min}度呀，著多件褸啦，唔好扮型扮到冷親呀！`,
    `${f.temp}度，開始凍喇，今晚打邊爐就啱晒，記得叫埋我呀！`,
  ],
  cold: (f) => [
    `嘩！${f.temp}度呀！凍到我隻手都揸唔穩軚盤，返到屋企即刻打邊爐先得㗎！`,
    `${f.temp}度，凍到鼻哥都紅晒，著到成隻糉咁都唔好笑我呀！`,
  ],
  rain3: () => [`黑雨呀大佬！落狗屎咁落呀！馬路變晒河，我架車就嚟變船喇！冇必要就唔好出街喇！`],
  rain2: () => [`紅雨喎！啲雨好似有人喺天上面倒水咁，我睇路都睇唔到，揸慢啲先得！`],
  rain1: () => [`黃雨呀，雨勢唔細，帶定把大遮，唔係淋到落湯雞咪話我冇提你！`],
  showers: () => [`天文台話今日會有驟雨，帶把遮傍身啦，有備無患呀！`, `睇個天陰陰沉沉，隨時落雨，遮就一定要帶喇！`],
  tc8: (f) => [`${f.tcName}呀！收工收工！老細都冇得講，返屋企打邊爐、煲劇、打機啦！不過記住貼好窗呀！`],
  tc3: () => [`三號風球咋，唔使諗喇，照返工！老細唔會放過你㗎，打工仔嘅命呀！`],
  tc1: () => [`掛咗一號波，得個知字，照開工！`],
  workday: () => [`冇八號風球，乖乖地繼續返工啦，打工仔嘅命呀！`, `今日冇波掛，冇得放假，咬實牙根頂硬上啦！`],
  weekend: (f) => [`今日${f.wd}放假喎，仲唔約埋班老友去飲茶？`, `周末呀老細，揸車去郊外行吓啦，我車你去都得㗎！`],
  hotWarn: () => [`酷熱天氣警告都掛埋，唔好喺太陽底下企咁耐呀！`],
  coldWarn: () => [`寒冷天氣警告呀，記得照顧下屋企啲老人家，著夠衫呀！`],
  otherWarn: (f) => [`仲有${f.others}，出入小心啲呀！`],
  aqhi: (f) => [`空氣質素健康指數${f.aqhi}呀，空氣差到呢，吸一啖好似食緊車尾氣，戴返個口罩啦！`],
  uv: (f) => [`紫外線指數${f.uv}，曬到燶呀，記得搽太陽油！`],
  upBig: (f) => [
    `講開又講，個恆指勁升${f.pct}，報${f.pts}點！有貨嘅今晚加餸，記得請我飲杯嘢呀！`,
    `恆指升${f.pct}喎，${f.pts}點！成條街啲人都笑到見牙唔見眼！`,
  ],
  upSmall: (f) => [`恆指升少少，${f.pct}，報${f.pts}點，算係咁啦，聊勝於無！`],
  flat: (f) => [`恆指企喺${f.pts}點，冇乜郁過，好似塞車咁，唔郁就係唔郁！`],
  downSmall: (f) => [`恆指跌少少，${f.pct}，報${f.pts}點，唔使驚，當食少個飯盒啫！`],
  downBig: (f) => [
    `弊喇，恆指插咗${f.pct}呀！跌到${f.pts}點，有貨嘅今晚食公仔麵啦！`,
    `恆指跌${f.pct}，${f.pts}點，我啲乘客個個面都黑晒！`,
  ],
  fx: (f) => [`美元兌港元${f.rate}，聯繫匯率穩過獅子山，呢樣真係唔使擔心！`],
  introLocal: [`收音機頭先講，本地新聞：`, `講返本地嘢：`],
  introWorld: [`國際嗰邊：`, `外國又發生咩事呢？`],
  introFinance: [`財經版又話：`, `講開錢銀嘢：`],
  order: [`第一單，`, `跟住就係，`, `仲有呀，`],
  react: [`留意吓呀。`, `大家關注吓。`, `你點睇呢？`, ``],
  close: () => [
    `好喇老細，到站喇！記得俾錢呀，唔好賒數！今日順順利利，拜拜！`,
    `好喇，講到呢度，落車小心呀，唔好踩到水氹！拜拜！`,
  ],
};

const SPICY_TC: Persona = {
  open: (f) => [
    `喂！${f.greet}呀！今日${f.M}月${f.D}號${f.wd}，咁早就要聽新聞，真係攞命！`,
    `${f.greet}！${f.wd}喇喂，${f.M}月${f.D}號，起身未呀？仲瞓？痴線！`,
  ],
  hot: (f) => [`${f.max}度？！攞命呀！熱到我成個人溶咗喺茶餐廳門口，個冷氣機仲要壞埋，頂你個肺！`],
  warm: (f) => [
    `${f.temp}度，焗到成身汗，搭個巴士又冇位，真係多得佢唔少！`,
    ...(f.hum ? [`${f.temp}度，濕度百分之${f.hum}，黐笠笠，焗到想爆！`] : []),
  ],
  mild: (f) => [`${f.temp}度，難得天氣好，又要返工，真係多得佢唔少！`],
  cool: (f) => [`${f.temp}度，凍親又要睇醫生，診金又貴，攞命！著多件衫啦！`],
  cold: (f) => [`${f.temp}度呀！凍到震！個天文台仲話「寒冷」，我話係冰窖呀，痴線！`],
  rain3: () => [`黑雨呀！落到咁樣，頂你個肺，仲要諗住點返工，真係多得佢唔少！`],
  rain2: () => [`紅雨喎！成條街變河，鞋又濕褲又濕，攞命！`],
  rain1: () => [`黃雨，濕到一身，把遮又俾風吹反，痴線！`],
  showers: () => [`天文台話有驟雨，佢話有就有啦，帶遮啦，唔帶淋親咪嗌！`],
  tc8: (f) => [`${f.tcName}！好嘢！唔使返工！不過屋企啲窗貼好未呀？未貼仲坐喺度聽？痴線！`],
  tc3: () => [`三號波，冇得放！老細笑到見牙唔見眼，真係多得佢唔少！`],
  tc1: () => [`一號波，掛嚟做裝飾㗎咋！`],
  workday: () => [`冇風球，冇假放，返工啦！頂你個肺！`, `又要返工，打工仔冇得揀，攞命！`],
  weekend: () => [`放假仲要早起？痴線！`],
  hotWarn: () => [`酷熱天氣警告呀！出街即刻變燒肉！`],
  coldWarn: () => [`寒冷天氣警告，叫屋企老人家著多件衫，唔好扮強！`],
  otherWarn: (f) => [`仲有${f.others}，搞乜鬼呀，一日到黑咁多嘢！`],
  aqhi: (f) => [`空氣指數${f.aqhi}，吸一啖等於食一包煙，冇眼睇！`],
  uv: (f) => [`紫外線${f.uv}，唔搽太陽油就等住變炭燒啦！`],
  upBig: (f) => [`恆指升${f.pct}，${f.pts}點！又係嗰班大戶賺，我哋得個睇字！`],
  upSmall: (f) => [`恆指升${f.pct}，升咗等於冇升，搞乜鬼呀！`],
  flat: (f) => [`恆指企喺${f.pts}點唔郁，好似我老闆加人工咁，一啲都唔郁！`],
  downSmall: (f) => [`恆指跌${f.pct}，又跌？頂你個肺！`],
  downBig: (f) => [`恆指插${f.pct}呀！${f.pts}點！我啲棺材本呀！冇眼睇！攞命！`],
  fx: (f) => [`美元兌港元${f.rate}，聯繫匯率就係佢最穩陣，其他嘢都靠唔住！`],
  introLocal: [`本地新聞，聽住啦：`],
  introWorld: [`外國又搞乜：`],
  introFinance: [`財經版：`],
  order: [`第一，`, `跟住，`, `仲有，`],
  react: [`唉！`, `真係……`, ``],
  close: () => [`好喇，講完喇！唔好再問我喇，去做嘢啦！`, `收聲喇，我去飲早茶喇，拜拜！`],
};

const DRIVER_EN: Persona = {
  open: (f) => [
    `Alright boss, hop in! ${f.greet}! It's ${f.wd}, ${f.date}. Buckle up, I'll fill you in on the ride.`,
    `In you get, mate! ${f.greet}! ${f.wd}, ${f.date}. Fare's on the meter, the news is on the house!`,
  ],
  hot: (f) => [`Whoa, a high of ${f.max} today, it's an oven out there! My air-con is begging for mercy.`],
  warm: (f) => [
    `${f.temp} degrees, heading up to ${f.max}. Sticky! Drink your water, don't pass out on me.`,
    ...(f.hum ? [`${f.temp} degrees and humidity at ${f.hum} percent, sticky as a pineapple bun, mate!`] : []),
  ],
  mild: (f) => [`${f.temp} degrees, lovely! Windows-down weather, shame you've got to work.`],
  cool: (f) => [`${f.temp} degrees, bit nippy, low of ${f.min}. Grab a jacket, don't play cool and catch a cold!`],
  cold: (f) => [`${f.temp} degrees! My hands are freezing on the wheel. Hotpot tonight, no question.`],
  rain3: () => [`Black rain, boss! It's bucketing down, the roads are rivers. Stay home if you can!`],
  rain2: () => [`Red rain! I can barely see the road, we're taking it slow.`],
  rain1: () => [`Amber rain out there, bring a proper umbrella!`],
  showers: () => [`Observatory says showers, so bring a brolly just in case.`],
  tc8: (f) => [`${f.tcName}! Work's off! Go home, tape those windows and binge some TV.`],
  tc3: () => [`Only signal number 3, so no day off. The boss isn't letting you go!`],
  tc1: () => [`Signal 1 is up, just so you know.`],
  workday: () => [`No typhoon signal, so it's back to the grind!`],
  weekend: () => [`It's the weekend! Go grab some dim sum with your mates.`],
  hotWarn: () => [`Very hot weather warning's up, stay out of that sun!`],
  coldWarn: () => [`Cold weather warning, check on the old folks, yeah?`],
  otherWarn: (f) => [`Also in force: ${f.others}. Mind how you go!`],
  aqhi: (f) => [`Air quality index ${f.aqhi}, it's like sucking on an exhaust pipe. Mask up!`],
  uv: (f) => [`UV index ${f.uv}, you'll fry. Sunscreen!`],
  upBig: (f) => [`Hang Seng's up ${f.pct} at ${f.pts}! Drinks on you tonight!`],
  upSmall: (f) => [`Hang Seng's up a touch, ${f.pct}, at ${f.pts}. Better than nothing!`],
  flat: (f) => [`Hang Seng's sitting at ${f.pts}, going nowhere, like rush hour in Mong Kok.`],
  downSmall: (f) => [`Hang Seng's down a bit, ${f.pct}, at ${f.pts}. Don't sweat it.`],
  downBig: (f) => [`Ouch, Hang Seng's tanked ${f.pct} to ${f.pts}! Instant noodles for dinner, then!`],
  fx: (f) => [`US dollar at ${f.rate} Hong Kong dollars, solid as Lion Rock.`],
  introLocal: [`Radio says, local news:`],
  introWorld: [`Over in the rest of the world:`],
  introFinance: [`Money pages:`],
  order: [`First up, `, `Then, `, `And, `],
  react: [`Keep an eye on that.`, ``],
  close: () => [`Here's your stop, boss! Have a good one!`],
};

const SPICY_EN: Persona = {
  ...DRIVER_EN,
  open: (f) => [`Oi! ${f.greet}! It's ${f.wd}, ${f.date}, and you want the news THIS early? Unbelievable!`],
  hot: (f) => [`${f.max} degrees?! Are you kidding me?! I'm melting outside the cha chaan teng!`],
  mild: (f) => [`${f.temp} degrees, perfect weather, and we've all got to work. Oh, thanks a LOT!`],
  cold: (f) => [`${f.temp} degrees! Freezing! "Cold"? It's a fridge out there!`],
  rain3: () => [`Black rain! And we still have to figure out how to get to work. Give me a break!`],
  workday: () => [`No typhoon, no day off. Back to work. Ugh!`],
  downBig: (f) => [`Hang Seng crashed ${f.pct} to ${f.pts}! My retirement fund! I can't even look!`],
  upSmall: (f) => [`Hang Seng up ${f.pct}. Wow. Whoop-de-doo.`],
  close: () => [`Right, that's it! Stop asking me and go do something useful!`],
};

const PERSONAS: Record<Lang, Record<'driver' | 'spicy', Persona>> = {
  tc: { driver: DRIVER_TC, spicy: SPICY_TC },
  en: { driver: DRIVER_EN, spicy: SPICY_EN },
};

function facts(input: BriefingInput): Facts {
  const { lang, weather: w, markets } = input;
  const s = t(lang);
  const d = new Date();
  const td = w.today;
  const ref = td.max ?? td.temp;
  const band: Facts['band'] =
    ref === undefined ? undefined : ref >= 33 ? 'hot' : ref >= 28 ? 'warm' : ref >= 20 ? 'mild' : ref >= 13 ? 'cool' : 'cold';
  const tc = w.warnings.find((x) => x.group === 'WTCSGNL' || x.code.startsWith('TC'));
  const rain = w.warnings.find((x) => x.group === 'WRAIN' || x.code.startsWith('WRAIN'));
  const special = new Set(['WTCSGNL', 'WRAIN', 'WHOT', 'WCOLD']);
  const others = w.warnings.filter((x) => !special.has(x.group) && !x.code.startsWith('TC') && !x.code.startsWith('WRAIN') && x.code !== 'WHOT' && x.code !== 'WCOLD');
  const hsi = quote(markets, 'hsi');
  const fx = quote(markets, 'usdhkd');
  const p = hsi?.changePct;
  const aqhi = td.aqhi ? parseInt(td.aqhi.value, 10) : undefined;
  return {
    greet: greeting(lang, d),
    M: d.getMonth() + 1,
    D: d.getDate(),
    wd: s.weekdays[d.getDay()],
    date: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }),
    weekend: d.getDay() === 0 || d.getDay() === 6,
    temp: r1(td.temp ?? ref ?? 0),
    max: r1(td.max ?? ref ?? 0),
    min: r1(td.min ?? td.temp ?? 0),
    hum: td.humidity !== undefined ? String(td.humidity) : undefined,
    band,
    tcLevel: tc ? warningLevel(tc.code) : 0,
    tcName: tc?.name ?? '',
    rainLevel: rain ? warningLevel(rain.code) : 0,
    showers: /雨|rain|shower/i.test(td.forecastDesc),
    hotWarn: w.warnings.some((x) => x.code === 'WHOT'),
    coldWarn: w.warnings.some((x) => x.code === 'WCOLD'),
    others: others.map((x) => x.name).join(lang === 'tc' ? '、' : ', '),
    aqhi: Number.isFinite(aqhi) ? aqhi : undefined,
    uv: td.uv ? Number(td.uv.value) : undefined,
    hsiMove:
      !hsi ? undefined
      : p === undefined || Math.abs(p) < 0.05 ? 'flat'
      : p >= 1 ? 'upBig'
      : p > 0 ? 'upSmall'
      : p <= -1 ? 'downBig'
      : 'downSmall',
    pct: p === undefined ? '' : lang === 'tc' ? `百分之${Math.abs(p).toFixed(2)}` : `${Math.abs(p).toFixed(2)} percent`,
    pts: hsi ? String(Math.round(hsi.price)) : '',
    rate: fx ? fx.price.toFixed(4) : undefined,
    local: input.local.slice(0, 3).map((n) => n.title),
    world: input.world.slice(0, 2).map((n) => n.title),
    finance: input.finance.slice(0, 2).map((n) => n.title),
  };
}

function renderPersona(P: Persona, f: Facts, lang: Lang): string {
  const out: string[] = [pick(P.open(f))];
  if (f.band) out.push(pick(P[f.band](f)));
  if (f.rainLevel >= 3) out.push(pick(P.rain3(f)));
  else if (f.rainLevel === 2) out.push(pick(P.rain2(f)));
  else if (f.rainLevel === 1) out.push(pick(P.rain1(f)));
  else if (f.showers) out.push(pick(P.showers(f)));
  if (f.tcLevel >= 8) out.push(pick(P.tc8(f)));
  else if (f.tcLevel >= 3) out.push(pick(P.tc3(f)));
  else if (f.tcLevel >= 1) out.push(pick(P.tc1(f)));
  else out.push(pick(f.weekend ? P.weekend(f) : P.workday(f)));
  if (f.hotWarn) out.push(pick(P.hotWarn(f)));
  if (f.coldWarn) out.push(pick(P.coldWarn(f)));
  if (f.others) out.push(pick(P.otherWarn(f)));
  if (f.aqhi !== undefined && f.aqhi >= 7) out.push(pick(P.aqhi(f)));
  if (f.uv !== undefined && f.uv >= 8) out.push(pick(P.uv(f)));
  if (f.hsiMove) out.push(pick(P[f.hsiMove](f)));
  if (f.rate) out.push(pick(P.fx(f)));
  const sep = lang === 'tc' ? '' : ' ';
  const news = (intro: string[], titles: string[]) => {
    if (!titles.length) return;
    const body = titles.map((title, i) => `${P.order[Math.min(i, P.order.length - 1)]}${title}${lang === 'tc' ? '。' : '.'}${pick(P.react)}`);
    out.push(pick(intro) + sep + body.join(sep));
  };
  news(P.introFinance, f.finance);
  news(P.introLocal, f.local);
  news(P.introWorld, f.world);
  out.push(pick(P.close(f)));
  return out.join(sep);
}

/** 離線生成講稿：唔使 API key */
export function buildStyledBriefing(input: BriefingInput, style: BriefingStyle): string {
  if (style === 'anchor') return buildBriefing(input);
  const tip = buildOutingTip(input.weather, input.lang);
  const tr = etaSpeechLine(input.lang, input.etas);
  const body = renderPersona(PERSONAS[input.lang][style], facts(input), input.lang);
  const prefix = input.lang === 'tc' ? `出門提點：${tip}` : `Outing tip: ${tip}`;
  return [prefix, body, tr].filter(Boolean).join('\n');
}

/** 切分講稿做段落，方便無障礙模式「上一節／下一節」跳讀 */
export function splitBriefingSections(text: string): string[] {
  const byLine = text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (byLine.length >= 2) return byLine;
  return text.match(/[^。！？!?.\n]+[。！？!?.\n]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [text];
}

// ─────────────────────────── LLM 改寫（可選） ───────────────────────────
export type LlmConfig = { provider: LlmProvider; apiKey: string; model?: string };

export const DEFAULT_LLM_MODELS: Record<Exclude<LlmProvider, 'none'>, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
};

const SAFETY_TC = '唔好扮任何真實藝人或者真人，唔好人身攻擊、唔好歧視任何群體；對涉及傷亡或者嚴肅嘅新聞要收斂語氣，唔好攞嚟搞笑。';
const PERSONA_PROMPT: Record<Lang, Record<'driver' | 'spicy', string>> = {
  tc: {
    driver: `你係一個虛構嘅香港麻甩的士司機角色。講嘢用地道香港廣東話口語（唔好用書面語），貼地、誇張、多語氣助詞（喇、囉、㗎、喎、咩、啫），好似喺車廂同乘客吹水咁，有港產片嘅爆笑節奏，但唔好講粗口。${SAFETY_TC}`,
    spicy: `你係一個虛構嘅香港暴躁街坊角色，講嘢用好粗獷貼地嘅香港廣東話口語，可以用「痴線」「攞命」「頂你個肺」「真係多得佢唔少」「冇眼睇」呢類市井感嘆詞同諧音，但唔好用更粗嘅粗口。${SAFETY_TC}`,
  },
  en: {
    driver: 'You are a fictional, chatty Hong Kong taxi driver. Speak casual, cheeky, funny English with local Hong Kong flavour, like chatting with a passenger. No profanity. Do not impersonate real people, no insults or discrimination, and keep a respectful tone for serious news involving casualties.',
    spicy: 'You are a fictional grumpy Hong Kong neighbour. Speak blunt, exasperated, comedic English with mild exclamations ("Unbelievable!", "Give me a break!") but no real profanity. Do not impersonate real people, no insults or discrimination, and keep a respectful tone for serious news involving casualties.',
  },
};

async function postJson(url: string, body: unknown, headers: Record<string, string>, ms = 20000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function llmRewrite(factsText: string, style: 'driver' | 'spicy', lang: Lang, cfg: LlmConfig): Promise<string> {
  const system = PERSONA_PROMPT[lang][style];
  const user =
    lang === 'tc'
      ? `以下係今日真實資料，所有數字、天氣警告同新聞內容都要保留準確，唔好作新資料：\n\n${factsText}\n\n請改寫成大約 300 至 450 字、適合用語音朗讀嘅廣東話口語講稿。只輸出講稿正文，唔好用 emoji、markdown、標題或者括號註解。`
      : `Here are today's real facts. Keep every number, warning and headline accurate and do not invent anything:\n\n${factsText}\n\nRewrite them as a 200-300 word script to be read aloud by text-to-speech. Output only the script, no emoji, markdown, headings or stage directions.`;
  const model = cfg.model?.trim() || DEFAULT_LLM_MODELS[cfg.provider as 'openai' | 'gemini'];
  let text = '';
  if (cfg.provider === 'openai') {
    const j = await postJson(
      'https://api.openai.com/v1/chat/completions',
      { model, temperature: 0.9, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] },
      { Authorization: `Bearer ${cfg.apiKey}` },
    );
    text = j?.choices?.[0]?.message?.content ?? '';
  } else if (cfg.provider === 'gemini') {
    const j = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.9 },
      },
      { 'x-goog-api-key': cfg.apiKey },
    );
    text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? '').join('');
  }
  text = text.replace(/[*#_`>~]/g, '').replace(/\n{2,}/g, '\n').trim();
  if (text.length < 40) throw new Error('empty LLM output');
  return text.slice(0, 3500);
}

export type GeneratedBriefing = { text: string; source: 'template' | 'llm' };

/** 生成講稿：有設定 LLM 就試 AI 改寫，失敗自動退回本地模板 */
export async function generateBriefing(input: BriefingInput, style: BriefingStyle, llm?: LlmConfig | null): Promise<GeneratedBriefing> {
  if (style !== 'anchor' && llm && llm.provider !== 'none' && llm.apiKey) {
    try {
      return { text: await llmRewrite(buildBriefing(input), style, input.lang, llm), source: 'llm' };
    } catch (e) {
      console.warn('llm rewrite failed, fallback to template', e);
    }
  }
  return { text: buildStyledBriefing(input, style), source: 'template' };
}

// ─────────────────────────────── 通知 ───────────────────────────────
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

/** 串行執行，避免同一時間多次排程／比對造成重複通知 */
function serial() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = tail.then(fn, fn);
    tail = run.catch(() => {});
    return run;
  };
}
const dailyQueue = serial();
const outingQueue = serial();
const warnQueue = serial();

const K_DAILY_IDS = 'notify.dailyIds.v2';
const K_OUTING_IDS = 'notify.outingIds.v1';
const K_LEGACY_CLEARED = 'notify.legacyCleared.v2';

/** 只取消每日排程通知，唔會掂到警告／測試通知 */
async function cancelDaily() {
  if (!(await AsyncStorage.getItem(K_LEGACY_CLEARED))) {
    // 舊版排程冇記錄 ID 亦冇 data.kind，升級後一次性清走
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((r) => !(r.content.data as Record<string, unknown> | null)?.kind)
        .map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier).catch(() => {})),
    );
    await AsyncStorage.setItem(K_LEGACY_CLEARED, '1');
  }
  let ids: string[] = [];
  try {
    ids = JSON.parse((await AsyncStorage.getItem(K_DAILY_IDS)) ?? '[]');
  } catch {}
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  await AsyncStorage.removeItem(K_DAILY_IDS);
}

/**
 * Expo Go 冇得喺背景攞新數據，所以每次開 app 就用最新嘅九天預報
 * 預先排定未來 7 日每朝嘅通知，內容係當日預測。
 */
export function scheduleDaily(settings: Settings, w: WeatherBundle | null) {
  return dailyQueue(async () => {
    await cancelDaily();
    if (!settings.notifyEnabled) return;
    if (!(await ensureNotifyPermission())) return;
    const s = t(settings.lang);
    const now = new Date();
    const ids: string[] = [];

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
      const id = await Notifications.scheduleNotificationAsync({
        identifier: `daily-${ymd}`,
        content: { title: `${greeting(settings.lang, at)} · ${s.notifyTitle(s.weekdays[at.getDay()])}`, body, data: { kind: 'daily' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
      ids.push(id);
    }
    await AsyncStorage.setItem(K_DAILY_IDS, JSON.stringify(ids));
  });
}

/** 獨立排程「出門一句話提點」通知（唔會影響每日預測或天氣警告通知） */
export function scheduleOutingTip(settings: Settings, w: WeatherBundle | null) {
  return outingQueue(async () => {
    let oldIds: string[] = [];
    try {
      oldIds = JSON.parse((await AsyncStorage.getItem(K_OUTING_IDS)) ?? '[]');
    } catch {}
    await Promise.all(oldIds.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
    await AsyncStorage.removeItem(K_OUTING_IDS);

    if (!settings.outingNotifyEnabled) return;
    if (!(await ensureNotifyPermission())) return;
    const s = t(settings.lang);
    const now = new Date();
    const ids: string[] = [];

    for (let i = 0; i < 7; i++) {
      const at = new Date(now);
      at.setDate(now.getDate() + i);
      at.setHours(settings.outingNotifyHour, settings.outingNotifyMinute, 0, 0);
      if (at <= now) continue;

      const ymd = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, '0')}${String(at.getDate()).padStart(2, '0')}`;
      const day = w?.forecast.find((f) => f.date === ymd);
      let body: string;
      if (i === 0 && w) {
        body = buildOutingTip(w, settings.lang);
      } else if (day) {
        const rainHint = /雨|rain|shower/i.test(day.weather)
          ? settings.lang === 'tc' ? '記得帶遮。' : 'Bring an umbrella.'
          : '';
        body = `${day.min}–${day.max}°C · ${day.weather} ${rainHint}`.trim();
      } else {
        body = settings.lang === 'tc' ? '出門前睇吓今日天氣同帶遮提點！' : "Check today's outing tip before heading out!";
      }
      const id = await Notifications.scheduleNotificationAsync({
        identifier: `outing-${ymd}`,
        content: { title: s.outingNotifyTitle, body, data: { kind: 'outing' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
      ids.push(id);
    }
    await AsyncStorage.setItem(K_OUTING_IDS, JSON.stringify(ids));
  });
}

export async function sendTest(lang: Lang, w: WeatherBundle | null) {
  if (!(await ensureNotifyPermission())) return false;
  const s = t(lang);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${s.appName} · ${s.today}`,
      body: w ? `${w.today.stationName} ${w.today.temp ?? '-'}°C · ${s.humidity} ${w.today.humidity ?? '-'}% · ${w.today.forecastDesc}` : s.loading,
      data: { kind: 'test' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
  return true;
}

// ─────────────────────── 天氣警告偵測與即時通知 ───────────────────────
const K_SEEN_WARNINGS = 'warnings.seen.v1';
type Seen = Record<string, { code: string; level: number }>;
export type WarningChange = { warning: Warning; kind: 'new' | 'upgrade' };

function toSeen(ws: Warning[]): Seen {
  const out: Seen = {};
  for (const w of ws) {
    const level = warningLevel(w.code);
    if (!out[w.group] || level > out[w.group].level) out[w.group] = { code: w.code, level };
  }
  return out;
}

/** 只有新出現嘅類別，或者同類別等級上升（三號→八號、黃雨→紅／黑雨）先算 */
export function diffWarnings(prev: Seen, cur: Warning[]): WarningChange[] {
  const changes: WarningChange[] = [];
  const now = toSeen(cur);
  for (const [group, v] of Object.entries(now)) {
    const w = cur.find((x) => x.group === group && x.code === v.code)!;
    const old = prev[group];
    if (!old) changes.push({ warning: w, kind: 'new' });
    else if (v.level > old.level) changes.push({ warning: w, kind: 'upgrade' });
  }
  return changes;
}

export function checkWarnings(
  warnings: Warning[],
  opts: { lang: Lang; enabled: boolean; messages?: string[] },
): Promise<WarningChange[]> {
  return warnQueue(async () => {
    let prev: Seen | null = null;
    try {
      const raw = await AsyncStorage.getItem(K_SEEN_WARNINGS);
      prev = raw ? JSON.parse(raw) : null;
    } catch {}
    await AsyncStorage.setItem(K_SEEN_WARNINGS, JSON.stringify(toSeen(warnings)));
    // 第一次運行只建立基準，唔通知（避免一裝 app 就彈舊警告）
    if (!prev) return [];
    const changes = diffWarnings(prev, warnings);
    if (!changes.length || !opts.enabled) return changes;
    if (!(await Notifications.getPermissionsAsync()).granted) return changes;

    const s = t(opts.lang);
    const label = (c: WarningChange) => (c.kind === 'upgrade' ? `${c.warning.name}（${s.warnUpgradeTag}）` : c.warning.name);
    const title =
      changes.length === 1
        ? `⚠️ ${changes[0].kind === 'upgrade' ? s.warnUpgradeTitle : s.warnNewTitle}：${changes[0].warning.name}`
        : `⚠️ ${s.warnMultiTitle(changes.length)}`;
    const msgs = opts.messages ?? [];
    const detail = msgs.find((m) => changes.some((c) => m.includes(c.warning.name))) ?? '';
    const body = [changes.length > 1 ? changes.map(label).join(opts.lang === 'tc' ? '、' : ', ') : '', detail.slice(0, 180)]
      .filter(Boolean)
      .join('\n') || s.warnTapHint;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { kind: 'warning', codes: changes.map((c) => c.warning.code) },
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null,
    });
    return changes;
  });
}
