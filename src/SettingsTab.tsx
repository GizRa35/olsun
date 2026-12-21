import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Switch, View } from 'react-native';

import { exportBackup, importBackup } from './backup';
import { PRIVACY_URL, SUPPORT_EMAIL } from './config';
import { L } from './i18n';
import { Icon } from './icons';
import { askPermission, reschedule } from './notify';
import { usePurchased } from './premium';
import { setState, useStore } from './store';
import { C } from './theme';
import { Btn, Page, RoundBtn, T, tap } from './ui';

function Row({ icon, title, sub, onPress, right }: { icon: string; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable disabled={!onPress} onPress={() => { tap(); onPress?.(); }} accessibilityRole={onPress ? 'button' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10, borderBottomWidth: 1.5, borderColor: C.feltDeep }}>
      <Icon name={icon} size={23} />
      <View style={{ flex: 1 }}><T kind="bold">{title}</T>{sub ? <T kind="small">{sub}</T> : null}</View>
      {right ?? (onPress ? <Icon name="chev" size={18} color={C.ink2} /> : null)}
    </Pressable>
  );
}
function Stepper({ value, label, onChange }: { value: string; label: string; onChange: (d: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T style={{ flex: 1 }}>{label}</T>
      <RoundBtn icon="left" size={38} label={L(`${label}, azalt`, `${label}, less`)} onPress={() => onChange(-1)} />
      <T kind="bold" style={{ minWidth: 58, textAlign: 'center' }}>{value}</T>
      <RoundBtn icon="chev" size={38} label={L(`${label}, artır`, `${label}, more`)} onPress={() => onChange(1)} />
    </View>
  );
}

export function SettingsTab({ premium, onNeedPro }: { premium: boolean; onNeedPro: () => void }) {
  const notif = useStore((s) => s.notif);
  const effect = useStore((s) => s.developEffect);
  const until = useStore((s) => s.rewardUntil);
  const bought = usePurchased();
  const [help, setHelp] = useState(false);
  const setN = (p: Partial<typeof notif>) => { setState({ notif: { ...notif, ...p } }); reschedule(); };
  const toggle = async (on: boolean) => {
    if (on && !(await askPermission())) {
      return Alert.alert(L('Bildirim izni kapalı', 'Notifications are off'), L('Hatırlatma göndermem için telefonun ayarlarından Olsun’a izin ver.', 'Allow Olsun in your phone’s settings to get reminders.'), [
        { text: L('Vazgeç', 'Cancel'), style: 'cancel' }, { text: L('Ayarları aç', 'Open Settings'), onPress: () => Linking.openSettings() },
      ]);
    }
    setN({ on });
  };
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
  const track = { true: C.ink, false: C.feltDeep };
  const backup = () => (premium ? exportBackup().catch(() => Alert.alert(L('Yedek hazırlanamadı', 'Couldn’t make the backup'), L('Telefonda boş yer olduğundan emin ol.', 'Make sure there is free space.'))) : onNeedPro());
  const restore = async () => {
    try {
      const n = await importBackup();
      if (n !== null) Alert.alert(L('Geri yüklendi', 'Restored'), L(`${n} pano geri geldi.`, `${n} ${n === 1 ? 'board is' : 'boards are'} back.`));
    } catch {
      Alert.alert(L('Bu dosya açılamadı', 'Couldn’t open this file'), L('Olsun-yedek ile başlayan dosyayı seç.', 'Choose the file whose name starts with Olsun-yedek.'));
    }
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <T kind="hand" style={{ fontSize: 40, lineHeight: 44, marginBottom: 6 }}>{L('Ayarlar', 'Settings')}</T>
      {bought ? (
        <Row icon="check" title={L('Olsun Pro açık', 'Olsun Pro is on')} sub={L('Aboneliğini mağazadan yönet', 'Manage it in the store')} onPress={() => Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions')} />
      ) : (
        <Row icon="lock" title="Olsun Pro" sub={premium ? L(`${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} saatine kadar açık`, `On until ${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`) : L('Sınırsız pano, video, özel yazılar', 'Unlimited boards, video, special fonts')} onPress={onNeedPro} />
      )}
      <Row icon="bell" title={L('Hatırlatmalar', 'Reminders')} sub={L('Hayallerinden biri, rastgele bir saatte', 'One of your dreams, at a random hour')} right={<Switch value={notif.on} onValueChange={toggle} trackColor={track} thumbColor="#fff" accessibilityLabel={L('Hatırlatmalar', 'Reminders')} />} />
      {notif.on && (
        <View style={{ gap: 8, paddingVertical: 12, paddingLeft: 37 }}>
          <Stepper label={L('Günde', 'Per day')} value={L(`${notif.perDay} kez`, `${notif.perDay}×`)} onChange={(d) => setN({ perDay: clamp(notif.perDay + d, 1, 3) })} />
          <Stepper label={L('En erken', 'Earliest')} value={hh(notif.from)} onChange={(d) => setN({ from: clamp(notif.from + d, 6, notif.to - 1) })} />
          <Stepper label={L('En geç', 'Latest')} value={hh(notif.to)} onChange={(d) => setN({ to: clamp(notif.to + d, notif.from + 1, 23) })} />
        </View>
      )}
      <Row icon="photo" title={L('Fotoğraflar adım attıkça renklensin', 'Photos gain colour with steps')} right={<Switch value={effect} onValueChange={(v) => setState({ developEffect: v })} trackColor={track} thumbColor="#fff" accessibilityLabel={L('Renklenme', 'Colour effect')} />} />
      <Row icon="widget" title={L('Ana ekrana ekle', 'Add to Home Screen')} sub={L('Hayalin her gün gözünün önünde', 'See your dream every day')} onPress={() => setHelp(true)} />
      <Row icon="cloud" title={L('Panolarımı yedekle', 'Back up my boards')} sub={L('Tek dosya: iCloud, Drive ya da istediğin yer', 'One file: iCloud, Drive or anywhere')} onPress={backup} right={!premium ? <Icon name="lock" size={18} color={C.ink2} /> : undefined} />
      <Row icon="undo" title={L('Yedekten geri yükle', 'Restore from a backup')} onPress={restore} />
      <Row icon="info" title={L('Bize yaz', 'Contact us')} sub={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Olsun`)} />
      <Row icon="lock" title={L('Gizlilik', 'Privacy')} sub={L('Panoların yalnızca telefonunda durur', 'Your boards stay on your phone')} onPress={() => Linking.openURL(PRIVACY_URL)} />
      <T kind="small" style={{ textAlign: 'center', marginTop: 20 }}>Olsun {Constants.expoConfig?.version}</T>

      <Page visible={help} onClose={() => setHelp(false)} title={L('Ana ekrana ekle', 'Add to Home Screen')}>
        <View style={{ gap: 14, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
          {(Platform.OS === 'android'
            ? [L('Ana ekranda boş bir yere basılı tut.', 'Press and hold an empty spot on your Home Screen.'), L('“Widget’lar”a dokun ve Olsun’u bul.', 'Tap Widgets and find Olsun.'), L('“Günün hayali” ya da “Panom”u ana ekrana sürükle.', 'Drag “Dream of the day” or “My board” to your Home Screen.')]
            : [L('Ana ekranda boş bir yere basılı tut.', 'Press and hold an empty spot on your Home Screen.'), L('Sol üstteki “Düzenle”ye, sonra “Araç Takımı Ekle”ye dokun.', 'Tap Edit at the top left, then Add Widget.'), L('Olsun’u ara, “Günün hayali” ya da “Panom”u seç.', 'Search for Olsun and choose “Dream of the day” or “My board”.')]
          ).map((x, i) => (
            <View key={x} style={{ flexDirection: 'row', gap: 14, backgroundColor: '#fff', padding: 16, borderRadius: 14, alignItems: 'center' }}><T kind="hand" style={{ fontSize: 34, lineHeight: 36, color: C.coralInk }}>{i + 1}</T><T style={{ flex: 1 }}>{x}</T></View>
          ))}
          <T kind="small">{L('Bugün sekmesinde seçtiğin hayal widget’ta görünür.', 'The dream you pick on the Today tab appears in the widget.')}</T>
          <Btn label={L('Anladım', 'Got it')} onPress={() => setHelp(false)} />
        </View>
      </Page>
    </ScrollView>
  );
}
