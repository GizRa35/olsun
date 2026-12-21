import { ScrollView, useWindowDimensions, View } from 'react-native';

import { Picture, Stamp } from './BoardView';
import { fmtDate, L } from './i18n';
import { useStore } from './store';
import { C, F, shadow } from './theme';
import { T } from './ui';

export function DoneTab() {
  const win = useWindowDimensions();
  const list = useStore((s) => s.achievements);
  const w = Math.floor(Math.min((win.width - 56) / 2, 230));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <T kind="hand" style={{ fontSize: 40, lineHeight: 44 }}>{L('Başarılarım', 'My achievements')}</T>
      {list.length ? (
        <>
          <T style={{ marginBottom: 20 }}>{L(`${list.length} hayalin gerçek oldu.`, `${list.length} ${list.length === 1 ? 'dream' : 'dreams'} came true.`)}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {list.map((a, i) => (
              <View key={a.id} style={[{ width: w, backgroundColor: '#fff', padding: 9, paddingBottom: 10, transform: [{ rotate: `${[-1.5, 1.2, 0.8, -1][i % 4]}deg` }] }, shadow(2)]}>
                <Picture src={a.src} style={{ width: '100%', aspectRatio: 1 }} />
                <View style={{ position: 'absolute', top: w * 0.32, left: 0, right: 0, alignItems: 'center' }}><Stamp size={w * 0.8} /></View>
                <T kind="hand" style={{ fontSize: 23, lineHeight: 26, textAlign: 'center', marginTop: 8 }} numberOfLines={2}>{a.title}</T>
                <T kind="small" style={{ textAlign: 'center' }}>{fmtDate(a.at)}</T>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={{ alignItems: 'center', gap: 18, paddingTop: 40 }}>
          <View style={[{ width: 210, height: 250, backgroundColor: '#fff', padding: 13 }, shadow(2)]}>
            <View style={{ height: 184, backgroundColor: C.feltLight, alignItems: 'center', justifyContent: 'center' }}><Stamp size={170} /></View>
          </View>
          <T style={{ textAlign: 'center', maxWidth: 320, fontFamily: F.body }}>{L('Bir hayalin gerçekleşince kartında “Gerçekleşti”ye dokun. Damgalı fotoğrafın burada saklanır.', 'When a dream comes true, tap “It happened” on its card. The stamped photo is kept here.')}</T>
        </View>
      )}
    </ScrollView>
  );
}
