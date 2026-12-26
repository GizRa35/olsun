import { useEffect, useState } from 'react';
import { Alert, Image, Platform, View } from 'react-native';

import { pinWidget } from '../modules/board-video';
import { BoardWidgetFrame, WidgetFrame } from './frames';
import { L } from './i18n';
import { todaysGoal, useStore } from './store';
import { C, shadow } from './theme';
import { Btn, Page, T } from './ui';
import { notifStatus } from './notify';
import { resetWidgetSync, syncWidgets, widgetStatus } from './widgetSync';

/** Ana ekrana ekleme: Android'de telefon kendisi ekler, iPhone'da Apple yalnızca kullanıcıya izin verir */
export function WidgetHelp({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const state = useStore((s) => s);
  const goal = todaysGoal(state);
  const board = state.boards.find((b) => b.id === state.activeBoard) ?? state.boards[0];
  const [manual, setManual] = useState(false);
  const [diag, setDiag] = useState('');
  const refresh = async () => {
    resetWidgetSync();
    await syncWidgets();
    const w = widgetStatus;
    const n = await notifStatus().catch((e) => String(e));
    setDiag(`Widget: ${w.step}${w.error ? ` — ${w.error}` : ''} · görsel ${w.files} · liste ${w.manifest ? 'var' : 'yok'} · ${w.at}\nKlasör: ${w.dir || 'yok'}\nBildirim: ${n}`);
  };
  useEffect(() => { if (visible) refresh(); }, [visible]);
  const droid = Platform.OS === 'android';
  const pin = (name: 'OlsunHedef' | 'OlsunPano') => {
    if (pinWidget(name)) return;
    setManual(true);
    Alert.alert(L('Telefonun buna izin vermiyor', 'Your phone doesn’t allow this'), L('Aşağıdaki adımlarla kendin ekleyebilirsin.', 'You can add it yourself with the steps below.'));
  };
  const s = 0.42;
  const steps = droid
    ? [L('Ana ekranda boş bir yere basılı tut.', 'Press and hold an empty spot on your Home Screen.'), L('“Widget’lar”a dokun ve Olsun’u bul.', 'Tap Widgets and find Olsun.'), L('“Günün hayali” ya da “Panom”u ana ekrana sürükle.', 'Drag “Günün hayali” or “Panom” to your Home Screen.')]
    : [
        L('Bu ekrandan çık, ana ekranındaki Olsun simgesini bul.', 'Go to your Home Screen and find the Olsun icon.'),
        L('Simgeye basılı tut. Açılan menünün üstünde küçük kare resimler çıkar.', 'Press and hold the icon. Small square shapes appear at the top of the menu.'),
        L('Soldaki ilk resim uygulama simgesidir. Yanındakilerden birine dokun: Olsun hayalinin fotoğrafına dönüşür.', 'The first one is the app icon. Tap one of the others: Olsun turns into your dream photo.'),
      ];
  const other = L(
    'Bu küçük resimler çıkmazsa (eski iPhone sürümü): ana ekranda boş bir yere basılı tut, sol üstteki “Düzenle”ye, sonra “Araç Takımı Ekle”ye dokun, Olsun’u arat.',
    'If you don’t see the shapes (older iOS): press and hold an empty spot, tap Edit at the top left, then Add Widget, and search for Olsun.',
  );
  return (
    <Page visible={visible} onClose={onClose} title={L('Ana ekrana ekle', 'Add to Home Screen')}>
      <View style={{ gap: 14, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 18, paddingVertical: 6 }}>
          {goal && (
            <View style={[{ width: 340 * s, height: 340 * s, borderRadius: 26, overflow: 'hidden' }, !droid && shadow(2)]}>
              <View style={{ width: 340, height: 340, transform: [{ scale: s }], transformOrigin: 'top left' }}><WidgetFrame item={goal.item} next={goal.goal.steps.find((x) => !x.done)?.text ?? ''} /></View>
            </View>
          )}
          {board && (
            <View style={[{ width: 360 * s, height: 380 * s, borderRadius: 26, overflow: 'hidden' }, !droid && shadow(2)]}>
              <View style={{ width: 360, height: 380, transform: [{ scale: s }], transformOrigin: 'top left' }}><BoardWidgetFrame board={board} /></View>
            </View>
          )}
        </View>
        {droid && (
          <>
            <Btn label={L('Günün hayalini ekle', 'Add dream of the day')} icon="widget" onPress={() => pin('OlsunHedef')} />
            <Btn kind="light" label={L('Panomu ekle', 'Add my board')} icon="board" onPress={() => pin('OlsunPano')} />
            <T kind="small" style={{ textAlign: 'center' }}>{L('Telefon onay isteyecek, “Ekle”ye dokun.', 'Your phone will ask you to confirm.')}</T>
          </>
        )}
        {!droid && <T kind="small" style={{ textAlign: 'center' }}>{L('iPhone, uygulamaların kendi kendine eklenmesine izin vermiyor. Üç adımda sen ekleyebilirsin:', 'iPhone doesn’t let apps add themselves. You can do it in three steps:')}</T>}
        {(!droid || manual) && steps.map((x, i) => (
          <View key={x} style={{ flexDirection: 'row', gap: 14, backgroundColor: '#fff', padding: 16, borderRadius: 14, alignItems: 'center' }}>
            {!droid && i === 0 ? <Image source={require('../assets/favicon.png')} style={{ width: 34, height: 34, borderRadius: 8 }} /> : <T kind="hand" style={{ fontSize: 34, lineHeight: 36, minWidth: 34, textAlign: 'center', color: C.coralInk }}>{i + 1}</T>}
            <T style={{ flex: 1 }}>{x}</T>
          </View>
        ))}
        {!droid && <T kind="small">{other}</T>}
        <T kind="small">{L('Bugün sekmesinde seçtiğin hayal widget’ta görünür.', 'The dream you pick on the Today tab appears in the widget.')}</T>
        <Btn kind="light" label={L('Anladım', 'Got it')} onPress={onClose} />
        {!!diag && <T kind="small" style={{ opacity: 0.6, fontSize: 11 }}>{diag}</T>}
      </View>
    </Page>
  );
}
