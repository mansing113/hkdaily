// 天文台自動氣象站、地區雨量、環保署空氣質素監測站嘅大約座標
// 用嚟根據 GPS 揀最近嘅站

export type Station = { en: string; tc: string; lat: number; lon: number; mountain?: boolean };

export const WEATHER_STATIONS: Station[] = [
  { en: 'Central Pier', tc: '中環碼頭', lat: 22.289, lon: 114.155 },
  { en: 'Chek Lap Kok', tc: '赤鱲角', lat: 22.31, lon: 113.922 },
  { en: 'Cheung Chau', tc: '長洲', lat: 22.201, lon: 114.027 },
  { en: 'Cheung Chau Beach', tc: '長洲泳灘', lat: 22.214, lon: 114.03 },
  { en: 'Clear Water Bay', tc: '清水灣', lat: 22.264, lon: 114.3 },
  { en: 'Green Island', tc: '青洲', lat: 22.285, lon: 114.113, mountain: true },
  { en: 'Happy Valley', tc: '跑馬地', lat: 22.27, lon: 114.184 },
  { en: 'HK Observatory', tc: '香港天文台', lat: 22.302, lon: 114.174 },
  { en: 'HK Park', tc: '香港公園', lat: 22.278, lon: 114.162 },
  { en: 'Hong Kong Sea School', tc: '香港航海學校', lat: 22.219, lon: 114.213 },
  { en: 'Kai Tak', tc: '啟德', lat: 22.31, lon: 114.213 },
  { en: 'Kai Tak Runway Park', tc: '啟德跑道公園', lat: 22.305, lon: 114.216 },
  { en: 'Kau Sai Chau', tc: '滘西洲', lat: 22.37, lon: 114.312 },
  { en: "King's Park", tc: '京士柏', lat: 22.312, lon: 114.173 },
  { en: 'Kowloon City', tc: '九龍城', lat: 22.335, lon: 114.185 },
  { en: 'Kwun Tong', tc: '觀塘', lat: 22.319, lon: 114.225 },
  { en: 'Lamma Island', tc: '南丫島', lat: 22.226, lon: 114.109 },
  { en: 'Lau Fau Shan', tc: '流浮山', lat: 22.469, lon: 113.984 },
  { en: 'Ngong Ping', tc: '昂坪', lat: 22.259, lon: 113.913, mountain: true },
  { en: 'North Point', tc: '北角', lat: 22.292, lon: 114.2 },
  { en: 'Pak Tam Chung', tc: '北潭涌', lat: 22.403, lon: 114.323 },
  { en: 'Peng Chau', tc: '坪洲', lat: 22.291, lon: 114.043 },
  { en: 'Sai Kung', tc: '西貢', lat: 22.376, lon: 114.275 },
  { en: 'Sha Chau', tc: '沙洲', lat: 22.346, lon: 113.89, mountain: true },
  { en: 'Sha Tin', tc: '沙田', lat: 22.402, lon: 114.21 },
  { en: 'Sham Shui Po', tc: '深水埗', lat: 22.336, lon: 114.137 },
  { en: 'Shau Kei Wan', tc: '筲箕灣', lat: 22.282, lon: 114.236 },
  { en: 'Shek Kong', tc: '石崗', lat: 22.436, lon: 114.085 },
  { en: 'Sheung Shui', tc: '上水', lat: 22.502, lon: 114.111 },
  { en: 'Star Ferry', tc: '天星碼頭', lat: 22.294, lon: 114.169 },
  { en: 'Stanley', tc: '赤柱', lat: 22.214, lon: 114.219 },
  { en: 'Ta Kwu Ling', tc: '打鼓嶺', lat: 22.529, lon: 114.157 },
  { en: 'Tai Lung', tc: '大隴', lat: 22.483, lon: 114.117 },
  { en: 'Tai Mei Tuk', tc: '大美督', lat: 22.475, lon: 114.237 },
  { en: 'Tai Mo Shan', tc: '大帽山', lat: 22.411, lon: 114.124, mountain: true },
  { en: 'Tai Po', tc: '大埔', lat: 22.446, lon: 114.179 },
  { en: 'Tai Po Kau', tc: '大埔滘', lat: 22.443, lon: 114.184 },
  { en: 'Tap Mun', tc: '塔門', lat: 22.471, lon: 114.361 },
  { en: "Tate's Cairn", tc: '大老山', lat: 22.358, lon: 114.218, mountain: true },
  { en: 'The Peak', tc: '山頂', lat: 22.264, lon: 114.155, mountain: true },
  { en: 'Tseung Kwan O', tc: '將軍澳', lat: 22.316, lon: 114.256 },
  { en: 'Tsing Yi', tc: '青衣', lat: 22.344, lon: 114.11 },
  { en: 'Tsuen Wan Ho Koon', tc: '荃灣可觀', lat: 22.383, lon: 114.108 },
  { en: 'Tsuen Wan Shing Mun Valley', tc: '荃灣城門谷', lat: 22.376, lon: 114.127 },
  { en: 'Tuen Mun', tc: '屯門', lat: 22.386, lon: 113.964 },
  { en: 'Waglan Island', tc: '橫瀾島', lat: 22.182, lon: 114.303, mountain: true },
  { en: 'Wetland Park', tc: '濕地公園', lat: 22.467, lon: 114.009 },
  { en: 'Wong Chuk Hang', tc: '黃竹坑', lat: 22.248, lon: 114.174 },
  { en: 'Wong Tai Sin', tc: '黃大仙', lat: 22.339, lon: 114.206 },
  { en: 'Yuen Long Park', tc: '元朗公園', lat: 22.441, lon: 114.018 },
];

export const DISTRICTS: Station[] = [
  { en: 'Central & Western District', tc: '中西區', lat: 22.283, lon: 114.15 },
  { en: 'Eastern District', tc: '東區', lat: 22.279, lon: 114.226 },
  { en: 'Kwai Tsing', tc: '葵青', lat: 22.354, lon: 114.104 },
  { en: 'Islands District', tc: '離島區', lat: 22.261, lon: 113.946 },
  { en: 'North District', tc: '北區', lat: 22.494, lon: 114.138 },
  { en: 'Sai Kung', tc: '西貢', lat: 22.381, lon: 114.27 },
  { en: 'Sha Tin', tc: '沙田', lat: 22.383, lon: 114.197 },
  { en: 'Southern District', tc: '南區', lat: 22.243, lon: 114.198 },
  { en: 'Tai Po', tc: '大埔', lat: 22.45, lon: 114.164 },
  { en: 'Tsuen Wan', tc: '荃灣', lat: 22.371, lon: 114.114 },
  { en: 'Tuen Mun', tc: '屯門', lat: 22.391, lon: 113.977 },
  { en: 'Wan Chai', tc: '灣仔', lat: 22.276, lon: 114.182 },
  { en: 'Yuen Long', tc: '元朗', lat: 22.445, lon: 114.022 },
  { en: 'Yau Tsim Mong', tc: '油尖旺', lat: 22.311, lon: 114.17 },
  { en: 'Sham Shui Po', tc: '深水埗', lat: 22.33, lon: 114.159 },
  { en: 'Kowloon City', tc: '九龍城', lat: 22.328, lon: 114.191 },
  { en: 'Wong Tai Sin', tc: '黃大仙', lat: 22.342, lon: 114.194 },
  { en: 'Kwun Tong', tc: '觀塘', lat: 22.313, lon: 114.226 },
];

export const AQHI_STATIONS: Station[] = [
  { en: 'Central/Western', tc: '中西區', lat: 22.285, lon: 114.144 },
  { en: 'Southern', tc: '南區', lat: 22.247, lon: 114.16 },
  { en: 'Eastern', tc: '東區', lat: 22.283, lon: 114.219 },
  { en: 'Kwun Tong', tc: '觀塘', lat: 22.31, lon: 114.231 },
  { en: 'Sham Shui Po', tc: '深水埗', lat: 22.33, lon: 114.159 },
  { en: 'Kwai Chung', tc: '葵涌', lat: 22.357, lon: 114.129 },
  { en: 'Tsuen Wan', tc: '荃灣', lat: 22.371, lon: 114.114 },
  { en: 'Tseung Kwan O', tc: '將軍澳', lat: 22.318, lon: 114.259 },
  { en: 'Yuen Long', tc: '元朗', lat: 22.445, lon: 114.023 },
  { en: 'Tuen Mun', tc: '屯門', lat: 22.391, lon: 113.977 },
  { en: 'Tung Chung', tc: '東涌', lat: 22.289, lon: 113.944 },
  { en: 'Tai Po', tc: '大埔', lat: 22.451, lon: 114.165 },
  { en: 'Sha Tin', tc: '沙田', lat: 22.374, lon: 114.185 },
  { en: 'North', tc: '北區', lat: 22.497, lon: 114.128 },
  { en: 'Tap Mun', tc: '塔門', lat: 22.471, lon: 114.361 },
];

export type Coords = { lat: number; lon: number };

// 預設：香港天文台總部（尖沙咀）
export const DEFAULT_COORDS: Coords = { lat: 22.302, lon: 114.174 };

function dist2(a: Coords, b: Coords) {
  const dLat = a.lat - b.lat;
  const dLon = (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180);
  return dLat * dLat + dLon * dLon;
}

/** 喺 candidates 入面揀最近嘅站。filter 用嚟限制只揀有數據嘅站 */
export function nearest(
  coords: Coords,
  candidates: Station[],
  filter?: (s: Station) => boolean,
): Station | undefined {
  let best: Station | undefined;
  let bestD = Infinity;
  for (const s of candidates) {
    if (filter && !filter(s)) continue;
    const d = dist2(coords, s);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function distanceKm(a: Coords, b: Coords) {
  return Math.sqrt(dist2(a, b)) * 111;
}
