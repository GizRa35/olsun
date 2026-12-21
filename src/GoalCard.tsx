import { requestRecordingPermissionsAsync, RecordingPresets, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Developing, Stamp, TapeStrip } from './BoardView';
import { Confetti } from './Confetti';
import { GOALS } from './goals';
import { L, pick } from './i18n';
import { Icon } from './icons';
import { importVoice, mediaUri, removeMedia } from './media';
import { maybeAskReview } from './review';
import { playbackMode, playVoice, recordMode, stopVoice } from './sound';
import { achieve, markToday, patchGoal, progressOf, uid, unachieve, useStore } from './store';
import { C, F, shadow } from './theme';
import type { Goal } from './types';
import { Btn, cheer, RoundBtn, T, tap } from './ui';

const EMPTY: Goal = { title: '', why: '', steps: [], affirmation: '' };

/** Fotoğrafa dokununca açılan kart: önü polaroid, arkası defter sayfası */
export function GoalCard({ boardId, itemId, onClose, onShare }: { boardId: string; itemId: string; onClose: () => void; onShare?: () => void }) {
  const win = useWindowDimensions();
  const board = useStore((s) => s.boards.find((b) => b.id === boardId));
  const item = board?.items.find((i) => i.id === itemId);
  const photo = item?.type === 'photo' ? item : null;
  const goal = photo?.goal ?? EMPTY;
  const [back, setBack] = useState(false);
  const [party, setParty] = useState(false);
  const [draft, setDraft] = useState('');
  const [playing, setPlaying] = useState(false);
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  const stamp = useSharedValue(1);
  const turning = useRef(false);

  const flip = (to: boolean, delay = 0) => {
    if (turning.current) return;
    if (still) return setBack(to);
    turning.current = true;
    const mid = () => setBack(to);
    const end = () => { turning.current = false; };
    turn.value = withDelay(delay, withSequence(
      withTiming(90, { duration: 230, easing: Easing.in(Easing.quad) }, () => scheduleOnRN(mid)),
      withTiming(-90, { duration: 0 }),
      withDelay(40, withTiming(0, { duration: 260, easing: Easing.out(Easing.quad) }, () => scheduleOnRN(end))),
    ));
  };
  useEffect(() => {
    if (!goal.achievedAt) flip(true, 650);
    playbackMode();
    return stopVoice;
    // yalnızca açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${turn.value}deg` }] }));
  const stampStyle = useAnimatedStyle(() => ({ transform: [{ scale: stamp.value }], opacity: stamp.value > 2.4 ? 0 : 1 }));

  if (!board || !photo) return null;
  const set = (p: Partial<Goal>) => patchGoal(boardId, itemId, { ...(goal.title ? {} : { title: photo.caption }), ...p });
  const cw = Math.min(win.width - 32, 420);
  const ch = Math.min(win.height * 0.76, 660);
  const done = goal.steps.filter((s) => s.done).length;

  const addStep = () => {
    const text = draft.trim();
    if (!text) return;
    set({ steps: [...goal.steps, { id: uid(), text, done: false }] });
    setDraft('');
  };
  const toggle = (id: string) => {
    const steps = goal.steps.map((s) => (s.id === id ? { ...s, done: !s.done, doneAt: s.done ? undefined : Date.now() } : s));
    set({ steps });
    if (steps.find((s) => s.id === id)?.done) {
      cheer();
      markToday();
      maybeAskReview();
    } else tap();
  };
  const finish = () => {
    const go = () => {
      achieve({ board, item: photo, goal: { ...goal, title: goal.title || photo.caption || L('Hayalim', 'My dream') } });
      if (!goal.title) set({ title: photo.caption || L('Hayalim', 'My dream') });
      flip(false);
      setParty(true);
      if (!still) {
        stamp.value = 3;
        stamp.value = withDelay(620, withSpring(1, { damping: 11, stiffness: 190 }));
      }
      setTimeout(cheer, 700);
      maybeAskReview(4500);
    };
    go();
  };
  const suggest = () => {
    const pool = GOALS.map((g) => pick(g.aff));
    const n = pool.indexOf(goal.affirmation);
    set({ affirmation: pool[(n + 7) % pool.length] });
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: 'rgba(36,56,43,.82)' }}>
          <SafeAreaView style={{ flex: 1 }}>
            <View style={st.top}>
              <RoundBtn icon="close" label={L('Kapat', 'Close')} onPress={onClose} />
              <RoundBtn icon="flip" label={L('Kartı çevir', 'Flip the card')} onPress={() => flip(!back)} />
            </View>
            <KeyboardAvoidingView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <Animated.View style={[{ width: cw, height: ch, flexShrink: 1 }, cardStyle]}>
                {!back ? (
                  <Pressable onPress={() => flip(true)} accessibilityRole="button" accessibilityLabel={L('Hedefin ayrıntılarını aç', 'Open goal details')} style={[st.front, shadow(3)]}>
                    <Developing src={photo.src} progress={progressOf(photo)} style={{ flex: 1 }} />
                    <View style={{ paddingVertical: 14, alignItems: 'center', gap: 4 }}>
                      <T kind="hand" style={{ fontSize: 36, textAlign: 'center' }} numberOfLines={2}>{goal.title || photo.caption || L('Bu hayalin adı ne?', 'Name this dream')}</T>
                      {goal.affirmation ? <T style={{ textAlign: 'center', color: C.ink2 }}>{goal.affirmation}</T> : null}
                      {photo.credit ? (
                        <Pressable onPress={() => Linking.openURL(photo.credit!.url)} accessibilityRole="link"><T kind="small" style={{ fontSize: 12 }}>{L(`Fotoğraf: ${photo.credit.name}, Pixabay`, `Photo: ${photo.credit.name}, Pixabay`)}</T></Pressable>
                      ) : null}
                    </View>
                    {goal.achievedAt ? <Animated.View style={[st.stamp, stampStyle]}><Stamp size={cw * 0.72} at={goal.achievedAt} /></Animated.View> : null}
                  </Pressable>
                ) : (
                  <View style={[st.back, shadow(3)]}>
                    <View style={{ position: 'absolute', top: -14, alignSelf: 'center', zIndex: 2 }}><TapeStrip id="hardal" w={120} h={30} /></View>
                    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 26, gap: 18 }} showsVerticalScrollIndicator={false}>
                      <TextInput value={goal.title} onChangeText={(title) => patchGoal(boardId, itemId, { title })} placeholder={L('Hayalinin adı', 'Name your dream')} placeholderTextColor={C.ink2} maxLength={60} style={st.title} accessibilityLabel={L('Hedef adı', 'Goal name')} />

                      <View style={{ gap: 4 }}>
                        <T kind="bold">{L('Bunu neden istiyorum?', 'Why do I want this?')}</T>
                        <TextInput value={goal.why} onChangeText={(why) => set({ why })} multiline maxLength={400} placeholder={L('Gerçekleşince ne değişecek?', 'What will change when it happens?')} placeholderTextColor={C.ink2} style={st.why} />
                      </View>

                      <View style={{ gap: 2 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <T kind="bold">{L('Küçük adımlar', 'Small steps')}</T>
                          {goal.steps.length > 0 && <T kind="small">{L(`${done} / ${goal.steps.length} tamam`, `${done} of ${goal.steps.length} done`)}</T>}
                        </View>
                        {!goal.steps.length && <T kind="small">{L('Adım ekle. Sen ilerledikçe fotoğrafın renklenir.', 'Add steps. Your photo gains color as you go.')}</T>}
                        {goal.steps.map((s) => (
                          <View key={s.id} style={st.step}>
                            <Pressable onPress={() => toggle(s.id)} style={st.stepMain} accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} accessibilityLabel={s.text}>
                              <View style={[st.box, s.done && { backgroundColor: C.ink }]}>{s.done && <Icon name="check" size={16} color="#fff" stroke={3} />}</View>
                              <Text style={[st.stepTxt, s.done && { textDecorationLine: 'line-through', color: C.ink2 }]} maxFontSizeMultiplier={1.4}>{s.text}</Text>
                            </Pressable>
                            <RoundBtn icon="close" size={32} bg="transparent" color={C.ink2} label={L('Adımı sil', 'Delete step')} onPress={() => set({ steps: goal.steps.filter((x) => x.id !== s.id) })} />
                          </View>
                        ))}
                        <View style={[st.step, { borderBottomWidth: 0 }]}>
                          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={addStep} submitBehavior="submit" returnKeyType="done" maxLength={90} placeholder={L('Yeni adım yaz', 'Write a new step')} placeholderTextColor={C.ink2} style={[st.stepTxt, { flex: 1, paddingVertical: 10 }]} />
                          <RoundBtn icon="plus" size={38} bg={C.mustard} label={L('Adım ekle', 'Add step')} onPress={addStep} />
                        </View>
                      </View>

                      <View style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <T kind="bold">{L('Olumlama', 'Affirmation')}</T>
                          <Pressable onPress={() => { tap(); suggest(); }} hitSlop={10} accessibilityRole="button"><T kind="small" style={{ fontFamily: F.bold, textDecorationLine: 'underline' }}>{L('Başka öner', 'Suggest another')}</T></Pressable>
                        </View>
                        <TextInput value={goal.affirmation} onChangeText={(affirmation) => set({ affirmation })} multiline maxLength={140} placeholder={L('Kendine söylemek istediğin cümle', 'A sentence to tell yourself')} placeholderTextColor={C.ink2} style={[st.why, { fontFamily: F.hand, fontSize: 24, lineHeight: 29 }]} />
                        <Voice
                          file={goal.voice}
                          playing={playing}
                          onSave={(voice) => { removeMedia(goal.voice); set({ voice }); }}
                          onDelete={() => { stopVoice(); setPlaying(false); removeMedia(goal.voice); set({ voice: undefined }); }}
                          onPlay={() => {
                            if (playing) { stopVoice(); setPlaying(false); return; }
                            setPlaying(true);
                            playVoice(mediaUri(goal.voice!), () => setPlaying(false));
                          }}
                        />
                      </View>

                      {goal.achievedAt ? (
                        <Btn kind="line" label={L('Damgayı kaldır', 'Remove the stamp')} onPress={() => { unachieve(boardId, itemId); setParty(false); }} />
                      ) : (
                        <Btn label={L('Gerçekleşti', 'It happened')} icon="medal" onPress={finish} />
                      )}
                    </ScrollView>
                  </View>
                )}
              </Animated.View>
            </KeyboardAvoidingView>
            <View style={{ minHeight: 70, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' }}>
              {party && !back ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {onShare && <Btn kind="light" icon="share" label={L('Panoyu paylaş', 'Share the board')} onPress={onShare} />}
                </View>
              ) : null}
            </View>
          </SafeAreaView>
          {party && !back && <Confetti />}
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

function Voice({ file, playing, onSave, onDelete, onPlay }: { file?: string; playing: boolean; onSave: (name: string) => void; onDelete: () => void; onPlay: () => void }) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rs = useAudioRecorderState(rec, 300);
  const start = async () => {
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) {
        return Alert.alert(L('Mikrofon izni gerekiyor', 'Microphone access needed'), L('Kendi sesini kaydetmek için ayarlardan mikrofona izin ver.', 'Allow the microphone in Settings to record your voice.'), [
          { text: L('Vazgeç', 'Cancel'), style: 'cancel' },
          { text: L('Ayarları aç', 'Open Settings'), onPress: () => Linking.openSettings() },
        ]);
      }
      stopVoice();
      await recordMode();
      await rec.prepareToRecordAsync();
      rec.record();
    } catch {
      Alert.alert(L('Kayıt başlatılamadı', 'Couldn’t start recording'), L('Başka bir uygulama mikrofonu kullanıyor olabilir.', 'Another app may be using the microphone.'));
    }
  };
  const stop = async () => {
    await rec.stop();
    await playbackMode();
    if (rec.uri) onSave(await importVoice(rec.uri));
  };
  // 30 saniyede kendiliğinden biter
  const over = rs.isRecording && rs.durationMillis >= 30000;
  useEffect(() => {
    if (over) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  if (rs.isRecording) return <Btn kind="danger" icon="stop" label={L(`Bitir (${Math.floor(rs.durationMillis / 1000)} sn)`, `Stop (${Math.floor(rs.durationMillis / 1000)}s)`)} onPress={stop} />;
  if (!file) return <Btn kind="line" icon="mic" label={L('Kendi sesinle kaydet', 'Record in your voice')} onPress={start} />;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn kind="line" icon={playing ? 'pause' : 'play'} label={playing ? L('Durdur', 'Stop') : L('Kendini dinle', 'Listen')} onPress={onPlay} style={{ flex: 1 }} />
      <RoundBtn icon="trash" label={L('Kaydı sil', 'Delete recording')} onPress={onDelete} size={50} bg={C.feltLight} color={C.danger} />
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  front: { flex: 1, backgroundColor: '#fff', padding: 16, paddingBottom: 0 },
  back: { flex: 1, backgroundColor: '#fff' },
  stamp: { position: 'absolute', left: 0, right: 0, top: '30%', alignItems: 'center' },
  title: { fontFamily: F.hand, fontSize: 34, color: C.ink, borderBottomWidth: 2, borderColor: C.coral, paddingVertical: 2 },
  why: { fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.ink, minHeight: 50, textAlignVertical: 'top', borderBottomWidth: 1.5, borderColor: C.paperLine, paddingVertical: 6 },
  step: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1.5, borderColor: C.paperLine, minHeight: 48 },
  stepMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { flexShrink: 1, fontFamily: F.body, fontSize: 16, lineHeight: 21, color: C.ink },
});
