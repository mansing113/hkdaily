# 每日香港 HK Daily

Expo / React Native（iOS & Android）手機應用，每日一站式匯報你附近嘅天氣、實時交通、財經行情同本地／國際新聞，支援粵語／英文語音朗讀及視障／弱視無障礙友善模式。

## 功能一覽

### 🌤️ 天氣、出門提點與警告
- **最近氣象站即時天氣**：根據 GPS 自動揀最近嘅香港天文台氣象站，顯示即時溫度、濕度、風向風速、當日最高／最低溫
- **出門一句話提點**：綜合天氣警告、氣溫／溫差、降雨、紫外線、空氣質素自動生成實用提點，顯示喺天氣卡下方、加入朗讀開頭，並可於設定獨立排程每日推送時間
- **環境數據**：紫外線指數、最近監測站空氣質素健康指數（AQHI）、所屬地區過去一小時雨量
- **九天天氣預報**：每日溫度區間條、降雨機會及天氣概況
- **天氣警告即時通知**：自動比對新警告及警告升級（如三號升八號、黃雨升紅／黑雨）即時推送本地通知，避免重複打擾；前景每 5 分鐘輕量檢查，development build 亦支援背景定時檢查
- **每日定時通知**：自訂每日推送時間，預先排定未來 7 日當日天氣預測（與出門提點及警告通知獨立管理排程 ID）

### 🏠 多地區關注（屋企人）與一鍵 WhatsApp
- **多地區關注**：除咗自己 GPS 位置，可新增多個香港地區並自訂稱呼（例如「阿媽（觀塘）」），即時睇嗰邊溫度、濕度同過去一小時有冇落雨
- **一鍵 WhatsApp 自訂範本**：內置多款常用範本，並可自訂新增／編輯／刪除訊息格式及預設電話號碼，支援 `{place}`、`{temp}`、`{humidity}`、`{rain}`、`{warnings}`、`{tip}`、`{hsi}`、`{date}`、`{headlines}` 等實時變數，於「今日」頁或屋企人地區旁一鍵發送

### 🚌 實時交通到站（免 API Key）
- **九巴（KMB）／城巴（CTB）／港鐵（MTR）實時到站**：串接香港政府及交通機構官方開放數據，於設定頁收藏常用巴士站或港鐵站後，喺「今日」頁即時睇下班車仲有幾分鐘到，朝早朗讀摘要亦會一併報讀

### 📈 財經與新聞
- **市場行情卡**：即時顯示恒生指數（HSI）、國企指數（HSCEI）、恒生科技指數（HSTECH）及美元／港元匯率（5 分鐘 cache＋離線後備），於「今日」頁及「新聞 → 財經」顯示
- **多分類新聞**：香港電台（本地、大中華、國際、財經、體育）及 BBC（中文／World），首頁預設顯示本地、國際及財經
- **新聞收藏**：一鍵收藏／管理心水新聞

### 🎙️ 語音朗讀與鬼馬語氣
- **今日摘要朗讀**：自動整合出門提點、當日天氣、警告、常用站點到站時間、恒指／匯率重點以及財經／本地／國際頭條
- **人聲與聲線設定**：支援揀選裝置上嘅廣東話（`zh-HK`）或英文人聲，微調語速（Rate）同音調（Pitch），並設有「試聽」掣；語音層已抽離為 `TtsEngine` 介面，方便日後接駁雲端 TTS（如 ElevenLabs / Azure）
- **三種朗讀語氣**（支援離線模板，無需 API Key）：
  - **🎙️ 正經主播**：清晰新聞報道語氣
  - **🚕 麻甩司機**：貼地香港廣東話口語、街頭吹水節奏，按溫度／風球／暴雨／恒指升跌動態配對對白
  - **🌶️ 暴躁街坊（微辣版）**：市井感嘆詞搞笑模式（需用戶主動確認啟用）
- **可選 AI 講稿改寫**：可喺設定填寫 OpenAI 或 Gemini API Key（存於裝置 `SecureStore`）即時改寫每日講稿，失敗自動退回離線模板

### ♿ 無障礙友善模式與外觀設定
- **字體大小自訂**：提供標準（1.0x）、大（1.15x）、特大（1.3x）、超大（1.5x）四檔字體，放大時自動調整單欄排布防切字
- **視障／弱視無障礙模式（設定頁可開關）**：
  - 完整支援 iOS VoiceOver 與 Android TalkBack 自然語言讀屏標註
  - 今日頁頂部顯示超大高對比「▶ 朗讀今日摘要」掣，朗讀期間支援「上一節／下一節」跳讀
  - 每條新聞新增「🔊」一鍵朗讀標題＋摘要掣，無需打開細字網頁
  - 支援獨立開關：**純黑高對比模式（WCAG AAA）**、**開 App 自動朗讀**、**觸覺震動回饋（Haptics）**
- **外觀模式**：淺色、純黑深色（AMOLED 友善），以及**隨時間自動切換**（依 GPS 計算日出／日落時間，後備 06:00–18:59 淺色、19:00–05:59 深色）
- **雙語介面**：繁體中文 / English 即時切換

## 資料來源
- 天氣與警告：[香港天文台開放數據](https://www.hko.gov.hk/tc/abouthko/opendata_intro.htm)
- 空氣質素：[環境保護署 AQHI RSS](https://www.aqhi.gov.hk/)
- 實時交通：九巴 Open Data（`data.etabus.gov.hk`）、城巴及港鐵開放數據（`rt.data.gov.hk`）
- 新聞：[香港電台 RSS](https://rthk.hk/)、[BBC RSS](https://www.bbc.com/)
- 市場行情：Yahoo Finance、ExchangeRate-API（市場數據或有延誤，僅供參考）

## 專案結構
```text
App.tsx                   # 主入口、Tab 導航、天氣更新、通知排程與前景警告輪詢
index.ts                  # 註冊背景任務及 Root Component
src/
  api/
    weather.ts            # 天氣、九天預報、AQHI、警告等級與多地區關注數據
    news.ts               # RTHK / BBC RSS 抓取與快取
    finance.ts            # 恒指／國指／科指／美元港元行情與後備
    transport.ts          # 九巴／城巴／港鐵實時到站（ETA）與車站查詢
  data/stations.ts        # 香港氣象站、地區及 AQHI 監測站座標
  briefing.ts             # 出門提點、每日摘要、離線口語／LLM 改寫、通知與警告比對
  speech.ts               # TTS 播放服務（預留雲端 TTS 介面）與人聲篩選
  whatsapp.ts             # WhatsApp 範本變數替換與一鍵開啟
  haptics.ts              # 觸覺震動回饋封裝
  background.ts           # expo-background-task 背景警告檢查
  theme.tsx               # 淺色／純黑深色／高對比調色板、字體縮放與日出日落自動切換
  store.tsx               # 設定持久化（AsyncStorage + SecureStore）、收藏與定位
  components.tsx          # 共用 UI 元件（天氣卡、出門提點、關注地區、交通到站、市場行情等）
  screens.tsx             # 今日、預報、新聞、收藏、設定五個分頁
  settings-panels.tsx     # 關注地區、WhatsApp 範本、交通站點管理面板
  i18n.ts                 # 繁體中文／English 文案
```

## 開發與測試

```bash
npm install
npx expo start
```

- **Expo Go 快速試用**：用手機 Expo Go 掃描終端機 QR Code（如果手機與電腦唔同網絡可改用 `npx expo start --tunnel ngrok`）。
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
