# 每日香港 HK Daily

iOS app（Expo / React Native），每日匯報你附近嘅天氣同新聞。

## 功能
- 根據 GPS 揀最近嘅天文台氣象站：即時溫度、濕度、風向風速、當日最高最低溫
- 天氣警告（八號風球、黑雨、酷熱等）
- 九天天氣預報
- 紫外線指數、空氣質素健康指數（AQHI，最近監測站）、地區雨量
- 本地、大中華、國際、財經、體育新聞（香港電台），BBC
- 新聞收藏
- 朗讀今日摘要（粵語 / 英文）
- 每日定時通知當日天氣預測
- 繁體中文 / English 介面

## 資料來源
香港天文台開放數據、環境保護署 AQHI RSS、香港電台 RSS、BBC RSS。

## 開發
```bash
npm install
npx expo start
```
用 iPhone 嘅 Expo Go 掃 QR code 試用。

## 之後
- 主畫面 Widget（需要 development build 同 Apple Developer 帳戶）
- 用 EAS Build 上架 App Store
