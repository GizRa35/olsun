import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { Picture } from './BoardView';
import { GOALS } from './goals';
import { L, pick } from './i18n';
import { importPhoto } from './media';
import { SCENE_AR } from './scenes';
import { searchStock, stockReady, type Stock } from './stock';
import { C, F } from './theme';
import type { PhotoItem } from './types';
import { Btn, Chip, Page, T, tap } from './ui';

export type Picked = { src: string; ar: number; caption: string; credit?: PhotoItem['credit'] };
const IDEAS: [string, string][] = [['deniz', 'sea'], ['ev', 'home'], ['ofis', 'office'], ['koşu', 'running'], ['aile', 'family'], ['dağ', 'mountain'], ['kahve', 'coffee'], ['düğün', 'wedding']];

export function PhotoPicker({ visible, multi, onClose, onPick }: { visible: boolean; multi?: boolean; onClose: () => void; onPick: (p: Picked[]) => void }) {
  const { width } = useWindowDimensions();
  const col = Math.floor((Math.min(width, 600) - 36 - 20) / 3);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Stock[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const page = useRef(1);
  const last = useRef('');

  const finish = async (uri: string, w?: number, h?: number, credit?: Picked['credit']) => {
    setBusy(true);
    try {
      onPick([{ ...(await importPhoto(uri, w, h)), caption: '', credit }]);
    } catch {
      Alert.alert(L('Fotoğraf eklenemedi', 'Couldn’t add the photo'), L('Bağlantını kontrol edip yeniden dene.', 'Check your connection and try again.'));
    }
    setBusy(false);
  };
  const gallery = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: !!multi, orderedSelection: true, selectionLimit: multi ? 12 : 1 });
    if (r.canceled) return;
    setBusy(true);
    const ok: Picked[] = [];
    for (const a of r.assets) {
      try { ok.push({ ...(await importPhoto(a.uri, a.width, a.height)), caption: '' }); } catch {}
    }
    setBusy(false);
    if (ok.length) onPick(ok);
    if (ok.length < r.assets.length) Alert.alert(L('Bazı fotoğraflar eklenemedi', 'Some photos couldn’t be added'), L('iCloud’da duruyorlarsa önce telefonuna indir, sonra yeniden dene.', 'If they are in iCloud, download them to your phone and try again.'));
  };
  const search = async (text: string, more = false) => {
    if (!text.trim()) return;
    setErr(false);
    setBusy(true);
    last.current = text;
    page.current = more ? page.current + 1 : 1;
    try {
      const list = await searchStock(text.trim(), page.current);
      if (last.current === text) setRes(more && res ? [...res, ...list] : list);
    } catch {
      setErr(true);
    }
    setBusy(false);
  };

  return (
    <Page visible={visible} onClose={onClose} title={L('Fotoğraf seç', 'Choose a photo')} scroll={false}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 50, maxWidth: 600, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Btn label={multi ? L('Galerimden seç (birden fazla olur)', 'Choose from my photos (pick several)') : L('Galerimden seç', 'Choose from my photos')} icon="photo" onPress={gallery} />
        {stockReady && (
          <View style={{ gap: 10 }}>
            <TextInput
              value={q}
              onChangeText={setQ}
              onSubmitEditing={() => search(q)}
              placeholder={L('Ücretsiz fotoğraflarda ara', 'Search free photos')}
              placeholderTextColor={C.ink2}
              returnKeyType="search"
              style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 16, height: 50, fontFamily: F.body, fontSize: 16, color: C.ink }}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {IDEAS.map((i) => <Chip key={i[1]} label={pick(i)} on={q === pick(i)} onPress={() => { setQ(pick(i)); search(pick(i)); }} />)}
            </ScrollView>
            {err && <T kind="small">{L('Arama şu an çalışmıyor. İnternetini kontrol et ya da aşağıdaki hazır fotoğraflardan seç.', 'Search isn’t working right now. Check your connection or pick a ready photo below.')}</T>}
            {res && !res.length && !busy && <T kind="small">{L('Sonuç çıkmadı. Daha kısa bir kelime dene.', 'No results. Try a shorter word.')}</T>}
            {res && res.length > 0 && (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {res.map((p) => (
                    <Pressable key={p.id} accessibilityRole="imagebutton" accessibilityLabel={`${q}, ${p.by}`} onPress={() => { tap(); finish(p.full, undefined, undefined, { name: p.by, url: p.link }); }}>
                      <Image source={{ uri: p.thumb }} style={{ width: col, height: col * 1.2, backgroundColor: '#E7ECE2' }} />
                    </Pressable>
                  ))}
                </View>
                <Btn kind="light" label={L('Daha fazla', 'More')} onPress={() => search(last.current, true)} />
                <Pressable onPress={() => Linking.openURL('https://pixabay.com')} accessibilityRole="link">
                  <T kind="small" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>{L('Fotoğraflar Pixabay’den', 'Photos from Pixabay')}</T>
                </Pressable>
              </>
            )}
          </View>
        )}
        {busy && <ActivityIndicator color={C.ink} />}
        <T kind="h">{L('Hazır fotoğraflar', 'Ready photos')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {GOALS.map((g) => (
            <Pressable key={g.id} accessibilityRole="imagebutton" accessibilityLabel={pick(g.short)} onPress={() => { tap(); onPick([{ src: `scene:${g.scene}`, ar: SCENE_AR[g.scene] ?? 1, caption: pick(g.short) }]); }}>
              <Picture src={`scene:${g.scene}`} style={{ width: col, height: col }} radius={6} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Page>
  );
}
