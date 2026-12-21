import { useState } from 'react';
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { BoardView } from './BoardView';
import { FREE_BOARDS } from './config';
import { L, pick } from './i18n';
import { Icon } from './icons';
import { deleteBoard, openGoals, progressOf, saveBoard, setState, useStore } from './store';
import { buildBoard, emptyBoard, TEMPLATES } from './templates';
import { C, F, shadow } from './theme';
import type { Board, Item } from './types';
import { Btn, Chip, Page, RoundBtn, T, tap } from './ui';

export function BoardTab({ premium, onNeedPro, onEdit, onFocus, onShare, onOpen }: { premium: boolean; onNeedPro: () => void; onEdit: (b: Board) => void; onFocus: (b: Board) => void; onShare: (b: Board) => void; onOpen: (boardId: string, itemId: string) => void }) {
  const win = useWindowDimensions();
  const boards = useStore((s) => s.boards);
  const active = useStore((s) => s.activeBoard);
  const board = boards.find((b) => b.id === active) ?? boards[0];
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const W = Math.min(win.width - 32, 520);
  const add = () => (!premium && boards.length >= FREE_BOARDS ? onNeedPro() : setPicker(true));
  const create = (b: Board) => {
    saveBoard(b);
    setPicker(false);
    setTimeout(() => onEdit(b), 350);
  };
  const goals = board ? openGoals([board]) : [];
  const steps = goals.reduce((n, g) => n + g.goal.steps.length, 0);
  const done = goals.reduce((n, g) => n + g.goal.steps.filter((s) => s.done).length, 0);

  const node = (it: Item, n: React.ReactNode) =>
    it.type !== 'photo' ? (
      <View pointerEvents="none">{n}</View>
    ) : (
      <Pressable onPress={() => { tap(); onOpen(board!.id, it.id); }} accessibilityRole="button" accessibilityLabel={`${it.goal?.title || it.caption || L('Fotoğraf', 'Photo')}, %${Math.round(progressOf(it) * 100)}`} style={({ pressed }) => pressed && { transform: [{ scale: 0.97 }] }}>
        {n}
      </Pressable>
    );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24, alignItems: 'center' }}>
        <View style={{ width: W, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, paddingBottom: 10 }}>
          <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => boards.length && setMenu(true)} accessibilityRole="button" accessibilityLabel={L('Panolarım', 'My boards')}>
            <T kind="hand" style={{ fontSize: 34, lineHeight: 40, flexShrink: 1 }} numberOfLines={1}>{board?.name ?? 'Olsun'}</T>
            {boards.length > 0 && <Icon name="down" size={20} />}
          </Pressable>
          <RoundBtn icon="plus" label={L('Yeni pano', 'New board')} onPress={add} />
        </View>
        {board ? (
          <>
            <View style={[{ backgroundColor: '#fff', padding: 6 }, shadow(2)]}>
              <BoardView board={board} width={W - 12} renderItem={node} />
              {!board.items.length && (
                <Pressable onPress={() => onEdit(board)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 30 }} accessibilityRole="button">
                  <T kind="hand" style={{ textAlign: 'center' }}>{L('İlk hayalini as', 'Pin your first dream')}</T>
                </Pressable>
              )}
            </View>
            {steps > 0 && <T style={{ marginTop: 12, width: W, textAlign: 'center' }}>{done ? L(`${steps} küçük adımdan ${done} tanesi tamam`, `${done} of ${steps} small steps done`) : L('Bir fotoğrafa dokun, ilk küçük adımını seç', 'Tap a photo and pick your first small step')}</T>}
          </>
        ) : (
          <View style={{ width: W, paddingVertical: 60, gap: 16 }}>
            <T kind="hand" style={{ textAlign: 'center' }}>{L('Boş bir duvar, yeni bir başlangıç', 'An empty wall, a fresh start')}</T>
            <Btn label={L('Pano oluştur', 'Create a board')} icon="plus" onPress={() => setPicker(true)} />
          </View>
        )}
      </ScrollView>
      {board && (
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10, maxWidth: 552, width: '100%', alignSelf: 'center' }}>
          <Btn kind="light" icon="pen" label={L('Düzenle', 'Edit')} onPress={() => onEdit(board)} style={{ flex: 1, paddingHorizontal: 8 }} />
          <Btn icon="play" label={L('Odaklan', 'Focus')} onPress={() => (board.items.some((i) => i.type === 'photo') ? onFocus(board) : onEdit(board))} style={{ flex: 1, paddingHorizontal: 8 }} />
          <Btn kind="light" icon="share" label={L('Paylaş', 'Share')} onPress={() => onShare(board)} style={{ flex: 1, paddingHorizontal: 8 }} />
        </View>
      )}

      <Page visible={menu} onClose={() => setMenu(false)} title={L('Panolarım', 'My boards')} right={<RoundBtn icon="plus" size={40} label={L('Yeni pano', 'New board')} onPress={() => { setMenu(false); setTimeout(add, 400); }} />}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
          {boards.map((b) => {
            const w = Math.floor(Math.min((win.width - 52) / 2, 230));
            return (
              <View key={b.id} style={{ width: w, gap: 6 }}>
                <Pressable onPress={() => { tap(); setState({ activeBoard: b.id }); setMenu(false); }} accessibilityRole="button" accessibilityLabel={b.name} style={[{ borderWidth: 3, borderColor: b.id === board?.id ? C.ink : '#fff' }, shadow(1)]}>
                  <View pointerEvents="none"><BoardView board={b} width={w - 6} /></View>
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <T kind="bold" style={{ flex: 1 }} numberOfLines={1}>{b.name}</T>
                  <RoundBtn icon="trash" size={36} bg="transparent" color={C.danger} label={L(`${b.name} panosunu sil`, `Delete ${b.name}`)} onPress={() =>
                    Alert.alert(L('Pano silinsin mi?', 'Delete this board?'), L('Hedefleri ve notlarıyla birlikte silinir. Başarıların kalır.', 'Its goals and notes go with it. Your achievements stay.'), [
                      { text: L('Vazgeç', 'Cancel'), style: 'cancel' },
                      { text: L('Sil', 'Delete'), style: 'destructive', onPress: () => deleteBoard(b.id) },
                    ])} />
                </View>
              </View>
            );
          })}
        </View>
      </Page>
      <TemplatePicker visible={picker} premium={premium} onNeedPro={() => { setPicker(false); setTimeout(onNeedPro, 400); }} onClose={() => setPicker(false)} onPick={create} />
    </View>
  );
}

function TemplatePicker({ visible, onClose, onPick, premium, onNeedPro }: { visible: boolean; onClose: () => void; onPick: (b: Board) => void; premium: boolean; onNeedPro: () => void }) {
  const win = useWindowDimensions();
  const [kind, setKind] = useState<'all' | 'free' | 'grid'>('all');
  const w = Math.floor(Math.min((win.width - 52) / 2, 230));
  const [previews] = useState(() => TEMPLATES.map((t) => ({ t, b: buildBoard(t) })));
  return (
    <Page visible={visible} onClose={onClose} title={L('Şablon seç', 'Pick a template')}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        <Chip label={L('Hepsi', 'All')} on={kind === 'all'} onPress={() => setKind('all')} />
        <Chip label={L('Serbest', 'Freeform')} on={kind === 'free'} onPress={() => setKind('free')} />
        <Chip label={L('Izgara', 'Grid')} on={kind === 'grid'} onPress={() => setKind('grid')} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
        <Pressable onPress={() => { tap(); onPick(emptyBoard()); }} accessibilityRole="button" style={{ width: w }}>
          <View style={{ width: w, height: w * 1.5, borderWidth: 2, borderStyle: 'dashed', borderColor: C.ink2, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={34} /></View>
          <T kind="bold" style={{ marginTop: 6 }}>{L('Boş pano', 'Empty board')}</T>
        </Pressable>
        {previews.filter(({ t }) => kind === 'all' || (kind === 'free') === (t.layout === 'serbest')).map(({ t, b }) => (
          <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={pick(t.name)} onPress={() => { tap(); if (t.pro && !premium) onNeedPro(); else onPick(buildBoard(t)); }} style={{ width: w }}>
            <View style={shadow(1)} pointerEvents="none"><BoardView board={b} width={w} full /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
              <T kind="bold" style={{ flexShrink: 1, fontFamily: F.bold }} numberOfLines={1}>{pick(t.name)}</T>
              {t.pro && !premium && <Icon name="lock" size={14} color={C.ink2} />}
            </View>
          </Pressable>
        ))}
      </View>
    </Page>
  );
}
