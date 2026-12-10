# 每日香港 HK Daily

Expo / React Native（iOS & Android）手機應用，每日一站式匯報你附近嘅天氣、財經行情同本地／國際新聞，支援粵語／英文語音朗讀。

## 功能一覽

### 🌤️ 天氣與警告
- **最近氣象站即時天氣**：根據 GPS 自動揀最近嘅香港天文台氣象站，顯示即時溫度、濕度、風向風速、當日最高／最低溫
- **環境數據**：紫外線指數、最近監測站空氣質素健康指數（AQHI）、所屬地區過去一小時雨量
- **九天天氣預報**：每日溫度區間條、降雨機會及天氣概況
- **天氣警告即時通知**：自動比對新警告及警告升級（如三號升八號、黃雨升紅／黑雨）即時推送本地通知，避免重複打擾；前景每 5 分鐘輕量檢查，development build 亦支援背景定時檢查
- **每日定時通知**：自訂每日推送時間，預先排定未來 7 日當日天氣預測（獨立管理排程 ID，唔會影響警告通知）

### 📈 財經與新聞
- **市場行情卡**：即時顯示恒生指數（HSI）、國企指數（HSCEI）、恒生科技指數（HSTECH）及美元／港元匯率（5 分鐘 cache＋離線後備），於「今日」頁及「新聞 → 財經」顯示
- **多分類新聞**：香港電台（本地、大中華、國際、財經、體育）及 BBC（中文／World），首頁預設顯示本地、國際及財經
- **新聞收藏**：一鍵收藏／管理心水新聞

### 🎙️ 語音朗讀與鬼馬語氣
- **今日摘要朗讀**：自動整合當日天氣、警告、恒指／匯率重點以及財經／本地／國際頭條
- **人聲與聲線設定**：支援揀選裝置上嘅廣東話（`zh-HK`）或英文人聲，微調語速（Rate）同音調（Pitch），並設有「試聽」掣；語音層已抽離為 `TtsEngine` 介面，方便日後接駁雲端 TTS（如 ElevenLabs / Azure）
- **三種朗讀語氣**（支援離線模板，無需 API Key）：
  - **🎙️ 正經主播**：清晰新聞報道語氣
  - **🚕 麻甩司機**：貼地香港廣東話口語、街頭吹水節奏，按溫度／風球／暴雨／恒指升跌動態配對對白
  - **🌶️ 暴躁街坊（微辣版）**：市井感嘆詞搞笑模式（需用戶主動確認啟用）
- **可選 AI 講稿改寫**：可喺設定填寫 OpenAI 或 Gemini API Key（存於裝置 `SecureStore`）即時改寫每日講稿，失敗自動退回離線模板

### 🌓 外觀與語言
- **外觀模式**：淺色、純黑深色（AMOLED 友善），以及**隨時間自動切換**（依 GPS 計算日出／日落時間，後備 06:00–18:59 淺色、19:00–05:59 深色）
- **雙語介面**：繁體中文 / English 即時切換

## 資料來源
- 天氣與警告：[香港天文台開放數據](https://www.hko.gov.hk/tc/abouthko/opendata_intro.htm)
- 空氣質素：[環境保護署 AQHI RSS](https://www.aqhi.gov.hk/)
- 新聞：[香港電台 RSS](https://rthk.hk/)、[BBC RSS](https://www.bbc.com/)
- 市場行情：Yahoo Finance、ExchangeRate-API（市場數據或有延誤，僅供參考）

## 專案結構
```text
App.tsx                 # 主入口、Tab 導航、天氣更新與前景警告輪詢
index.ts                # 註冊背景任務及 Root Component
src/
  api/
    weather.ts          # 天氣、九天預報、AQHI、警告解析與等級
    news.ts             # RTHK / BBC RSS 抓取與快取
    finance.ts          # 恒指／國指／科指／美元港元行情與後備
  data/stations.ts      # 香港氣象站、地區及 AQHI 監測站座標
  briefing.ts           # 每日摘要、離線口語改寫、可選 LLM 改寫、通知與警告比對
  speech.ts             # TTS 播放服務（預留雲端 TTS 介面）與人聲篩選
  background.ts         # expo-background-task 背景警告檢查
  theme.tsx             # 淺色／純黑深色調色板與日出日落自動切換
  store.tsx             # 設定持久化（AsyncStorage + SecureStore）、收藏與定位
  components.tsx        # 共用 UI 元件（天氣卡、警告橫幅、市場行情卡等）
  screens.tsx           # 今日、預報、新聞、收藏、設定五個分頁
  i18n.ts               # 繁體中文／English 文案
```

## 開發與測試

```bash
npm install
npx expo start
```

- **Expo Go 快速試用**：用手機 Expo Go 掃描終端機 QR Code（如果同電腦唔同網絡可改用 `npx expo start --tunnel`）。
- **型別與語法檢查**：
  ```bash
  npx tsc --noEmit
  npx expo lint
  ```
- **Development Build**（如需測試背景警告檢查 `expo-background-task` 或獨立安裝上機）：
  ```bash
  npx eas-cli@latest build --profile development --platform ios
  npx eas-cli@latest build --profile development --platform android
  ```

## 之後
- 主畫面 Widget（需要 development build 同 Apple Developer 帳戶）
- 接駁雲端廣東話 TTS（ElevenLabs / Azure）
- 用 EAS Build 上架 App Store / Google Play
