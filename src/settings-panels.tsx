import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { MTR_LINES, StopOption, fetchBusRouteStops, mtrLineName, operatorLabel } from './api/transport';
import { WEATHER_STATIONS } from './data/stations';
import { hapticTap } from './haptics';
import { t } from './i18n';
import { FavoriteStop, WhatsAppTemplate, useApp } from './store';
import { useTheme } from './theme';
import { Chip, Section } from './components';
import { WA_PLACEHOLDERS } from './whatsapp';

const NON_MOUNTAIN_STATIONS = WEATHER_STATIONS.filter((x) => !x.mountain);

// ───────────────────── 多地區關注（屋企人）管理 ─────────────────────
export function WatchedPlacesPanel() {
  const { settings, update } = useApp();
  const { C, st } = useTheme();
  const s = t(settings.lang);
  const [adding, setAdding] = useState(false);
  const [nickname, setNickname] = useState('');
  const [selectedEn, setSelectedEn] = useState(NON_MOUNTAIN_STATIONS[0].en);

  const addPlace = () => {
    const stObj = NON_MOUNTAIN_STATIONS.find((x) => x.en === selectedEn);
    if (!stObj) return;
    hapticTap(settings.hapticFeedback);
    const next = [
      ...settings.watchedPlaces,
      {
        id: `${stObj.en}-${Date.now()}`,
        label: nickname.trim() || (settings.lang === 'tc' ? stObj.tc : stObj.en),
        stationEn: stObj.en,
        stationTc: stObj.tc,
        lat: stObj.lat,
        lon: stObj.lon,
      },
    ];
    update({ watchedPlaces: next });
    setNickname('');
    setAdding(false);
  };

  return (
    <Section title={`🏠 ${s.watchedPlaces}`}>
      <Text style={st.sub}>{s.watchedPlacesHint}</Text>
      {settings.watchedPlaces.map((p) => (
        <View
          key={p.id}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: C.line }}
        >
          <Text style={st.body}>
            {p.label}（{settings.lang === 'tc' ? p.stationTc : p.stationEn}）
          </Text>
          <Pressable
            onPress={() => update({ watchedPlaces: settings.watchedPlaces.filter((x) => x.id !== p.id) })}
            hitSlop={10}
          >
            <Text style={[st.link, { color: C.danger }]}>{s.remove}</Text>
          </Pressable>
        </View>
      ))}
      {!adding ? (
        <Pressable onPress={() => setAdding(true)} style={{ marginTop: 10 }}>
          <Text style={st.link}>＋ {s.addWatchedPlace}</Text>
        </Pressable>
      ) : (
        <View style={{ marginTop: 10 }}>
          <Text style={st.sub}>{s.placeNickname}</Text>
          <TextInput
            style={st.input}
            value={nickname}
            onChangeText={setNickname}
            placeholder={s.placeNicknamePlaceholder}
            placeholderTextColor={C.sub}
          />
          <Text style={[st.sub, { marginTop: 10 }]}>{s.selectStation}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
            {NON_MOUNTAIN_STATIONS.map((x) => (
              <Chip
                key={x.en}
                label={settings.lang === 'tc' ? x.tc : x.en}
                active={selectedEn === x.en}
                onPress={() => setSelectedEn(x.en)}
              />
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 20, marginTop: 12 }}>
            <Pressable onPress={addPlace}><Text style={st.link}>{s.add}</Text></Pressable>
            <Pressable onPress={() => setAdding(false)}><Text style={[st.link, { color: C.sub }]}>{s.cancel}</Text></Pressable>
          </View>
        </View>
      )}
    </Section>
  );
}

// ───────────────────── 一鍵 WhatsApp 範本管理 ─────────────────────
export function WhatsAppTemplatesPanel() {
  const { settings, update } = useApp();
  const { C, st } = useTheme();
  const s = t(settings.lang);
  const [editing, setEditing] = useState<WhatsAppTemplate | null>(null);

  const startNew = () => {
    setEditing({
      id: `wa-${Date.now()}`,
      name: '',
      phone: '',
      body: settings.lang === 'tc' ? '【每日香港】{place}而家 {temp}°C，{rain}。{tip}' : '[HK Daily] {place} is {temp}°C, {rain}. {tip}',
    });
  };

  const saveEdit = () => {
    if (!editing || !editing.name.trim() || !editing.body.trim()) return;
    hapticTap(settings.hapticFeedback);
    const cleaned: WhatsAppTemplate = {
      id: editing.id,
      name: editing.name.trim(),
      phone: editing.phone?.trim() || undefined,
      body: editing.body.trim(),
    };
    const exists = settings.whatsappTemplates.some((x) => x.id === cleaned.id);
    const next = exists
      ? settings.whatsappTemplates.map((x) => (x.id === cleaned.id ? cleaned : x))
      : [...settings.whatsappTemplates, cleaned];
    update({ whatsappTemplates: next });
    setEditing(null);
  };

  return (
    <Section title={`💬 ${s.waTemplates}`}>
      <Text style={st.sub}>{s.waTemplatesHint}</Text>
      {settings.whatsappTemplates.map((tpl) => (
        <View
          key={tpl.id}
          style={{ paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: C.line }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable onPress={() => setEditing({ ...tpl })} style={{ flex: 1 }}>
              <Text style={[st.body, { fontWeight: '700' }]}>
                {tpl.name}{tpl.phone ? ` (${tpl.phone})` : ''}
              </Text>
              <Text style={st.sub} numberOfLines={2}>{tpl.body}</Text>
            </Pressable>
            <Pressable
              onPress={() => update({ whatsappTemplates: settings.whatsappTemplates.filter((x) => x.id !== tpl.id) })}
              hitSlop={10}
              style={{ paddingLeft: 12 }}
            >
              <Text style={[st.link, { color: C.danger }]}>{s.remove}</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {!editing ? (
        <Pressable onPress={startNew} style={{ marginTop: 10 }}>
          <Text style={st.link}>＋ {s.waNewTemplate}</Text>
        </Pressable>
      ) : (
        <View style={{ marginTop: 10 }}>
          <Text style={st.sub}>{s.waTplName}</Text>
          <TextInput
            style={st.input}
            value={editing.name}
            onChangeText={(v) => setEditing({ ...editing, name: v })}
            placeholder={s.waTplNamePlaceholder}
            placeholderTextColor={C.sub}
          />
          <Text style={[st.sub, { marginTop: 8 }]}>{s.waTplPhone}</Text>
          <TextInput
            style={st.input}
            value={editing.phone ?? ''}
            onChangeText={(v) => setEditing({ ...editing, phone: v })}
            placeholder="85291234567"
            placeholderTextColor={C.sub}
            keyboardType="phone-pad"
          />
          <Text style={[st.sub, { marginTop: 8 }]}>{s.waTplBody}</Text>
          <TextInput
            style={[st.input, { minHeight: 72, textAlignVertical: 'top' }]}
            value={editing.body}
            onChangeText={(v) => setEditing({ ...editing, body: v })}
            multiline
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
            {WA_PLACEHOLDERS.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                active={false}
                onPress={() => setEditing({ ...editing, body: `${editing.body}${tag}` })}
              />
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 20, marginTop: 12 }}>
            <Pressable onPress={saveEdit}><Text style={st.link}>{s.save}</Text></Pressable>
            <Pressable onPress={() => setEditing(null)}><Text style={[st.link, { color: C.sub }]}>{s.cancel}</Text></Pressable>
          </View>
        </View>
      )}
    </Section>
  );
}

// ───────────────────── 九巴／城巴／港鐵實時到站管理 ─────────────────────
export function TransportStopsPanel() {
  const { settings, update } = useApp();
  const { C, st } = useTheme();
  const s = t(settings.lang);
  const [adding, setAdding] = useState(false);
  const [op, setOp] = useState<'mtr' | 'kmb' | 'ctb'>('mtr');

  // 港鐵選擇
  const [lineCode, setLineCode] = useState(MTR_LINES[0].code);
  const [mtrDir, setMtrDir] = useState<'BOTH' | 'UP' | 'DOWN'>('BOTH');

  // 巴士選擇
  const [routeInput, setRouteInput] = useState('');
  const [bound, setBound] = useState<'O' | 'I'>('O');
  const [searching, setSearching] = useState(false);
  const [foundStops, setFoundStops] = useState<StopOption[]>([]);
  const [foundDest, setFoundDest] = useState({ tc: '', en: '' });

  const addFavorite = (stop: FavoriteStop) => {
    hapticTap(settings.hapticFeedback);
    const exists = settings.favoriteStops.some((x) => x.id === stop.id);
    if (!exists) update({ favoriteStops: [...settings.favoriteStops, stop] });
    setAdding(false);
    setFoundStops([]);
    setRouteInput('');
  };

  const searchBus = async () => {
    if (!routeInput.trim() || op === 'mtr') return;
    setSearching(true);
    setFoundStops([]);
    try {
      const res = await fetchBusRouteStops(op, routeInput, bound);
      setFoundStops(res.stops);
      setFoundDest({ tc: res.destTc, en: res.destEn });
    } catch {
      Alert.alert(s.noStopsFound);
    } finally {
      setSearching(false);
    }
  };

  const currentLine = MTR_LINES.find((l) => l.code === lineCode) ?? MTR_LINES[0];

  return (
    <Section title={`🚌 ${s.transportTitle}`}>
      <Text style={st.sub}>{s.transportHint}</Text>
      {settings.favoriteStops.map((stp) => {
        const title = stp.operator === 'mtr'
          ? `${mtrLineName(stp.route, settings.lang)} · ${settings.lang === 'tc' ? stp.stopNameTc : stp.stopNameEn}`
          : `${operatorLabel(stp.operator, settings.lang)} ${stp.route} · ${settings.lang === 'tc' ? stp.stopNameTc : stp.stopNameEn}`;
        return (
          <View
            key={stp.id}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: C.line }}
          >
            <Text style={[st.body, { flex: 1, marginRight: 8 }]}>{title}</Text>
            <Pressable
              onPress={() => update({ favoriteStops: settings.favoriteStops.filter((x) => x.id !== stp.id) })}
              hitSlop={10}
            >
              <Text style={[st.link, { color: C.danger }]}>{s.remove}</Text>
            </Pressable>
          </View>
        );
      })}
      {!adding ? (
        <Pressable onPress={() => setAdding(true)} style={{ marginTop: 10 }}>
          <Text style={st.link}>＋ {s.addStop}</Text>
        </Pressable>
      ) : (
        <View style={{ marginTop: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label={operatorLabel('mtr', settings.lang)} active={op === 'mtr'} onPress={() => setOp('mtr')} />
            <Chip label={operatorLabel('kmb', settings.lang)} active={op === 'kmb'} onPress={() => { setOp('kmb'); setFoundStops([]); }} />
            <Chip label={operatorLabel('ctb', settings.lang)} active={op === 'ctb'} onPress={() => { setOp('ctb'); setFoundStops([]); }} />
          </View>

          {op === 'mtr' ? (
            <View style={{ marginTop: 10 }}>
              <Text style={st.sub}>{s.selectLine}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                {MTR_LINES.map((l) => (
                  <Chip key={l.code} label={settings.lang === 'tc' ? l.tc : l.en} active={lineCode === l.code} onPress={() => setLineCode(l.code)} />
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Chip label={s.mtrDirBoth} active={mtrDir === 'BOTH'} onPress={() => setMtrDir('BOTH')} />
                <Chip label={s.mtrDirUp} active={mtrDir === 'UP'} onPress={() => setMtrDir('UP')} />
                <Chip label={s.mtrDirDown} active={mtrDir === 'DOWN'} onPress={() => setMtrDir('DOWN')} />
              </View>
              <Text style={[st.sub, { marginTop: 10 }]}>{s.selectMtrStation}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                {currentLine.stations.map((stItem) => (
                  <Chip
                    key={stItem.code}
                    label={settings.lang === 'tc' ? stItem.tc : stItem.en}
                    active={false}
                    onPress={() =>
                      addFavorite({
                        id: `mtr-${currentLine.code}-${stItem.code}-${mtrDir}`,
                        operator: 'mtr',
                        route: currentLine.code,
                        bound: mtrDir,
                        stopId: stItem.code,
                        stopNameTc: stItem.tc,
                        stopNameEn: stItem.en,
                      })
                    }
                  />
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={{ marginTop: 10 }}>
              <Text style={st.sub}>{s.busRoute}</Text>
              <TextInput
                style={st.input}
                value={routeInput}
                onChangeText={setRouteInput}
                placeholder={s.busRoutePlaceholder}
                placeholderTextColor={C.sub}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
                <Chip label={s.boundOut} active={bound === 'O'} onPress={() => setBound('O')} />
                <Chip label={s.boundIn} active={bound === 'I'} onPress={() => setBound('I')} />
                <Pressable onPress={searchBus} style={{ marginLeft: 8 }}>
                  <Text style={st.link}>{s.searchStops}</Text>
                </Pressable>
              </View>
              {searching && <ActivityIndicator color={C.sub} style={{ marginTop: 10 }} />}
              {foundStops.length > 0 && (
                <View style={{ marginTop: 10 }}>
                  <Text style={st.sub}>
                    {s.selectStop}{foundDest.tc ? `（→ ${settings.lang === 'tc' ? foundDest.tc : foundDest.en}）` : ''}
                  </Text>
                  <ScrollView style={{ maxHeight: 200, marginTop: 6 }} nestedScrollEnabled>
                    {foundStops.map((stp) => (
                      <Pressable
                        key={`${stp.seq}-${stp.stopId}`}
                        onPress={() =>
                          addFavorite({
                            id: `${op}-${routeInput.trim().toUpperCase()}-${bound}-${stp.stopId}`,
                            operator: op,
                            route: routeInput.trim().toUpperCase(),
                            bound,
                            serviceType: '1',
                            stopId: stp.stopId,
                            stopNameTc: stp.nameTc,
                            stopNameEn: stp.nameEn,
                            destTc: foundDest.tc,
                            destEn: foundDest.en,
                          })
                        }
                        style={{ paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: C.line }}
                      >
                        <Text style={st.body}>{stp.seq}. {settings.lang === 'tc' ? stp.nameTc : stp.nameEn}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          )}

          <Pressable onPress={() => setAdding(false)} style={{ marginTop: 12 }}>
            <Text style={[st.link, { color: C.sub }]}>{s.cancel}</Text>
          </Pressable>
        </View>
      )}
    </Section>
  );
}
