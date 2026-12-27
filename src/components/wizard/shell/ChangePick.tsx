/** Sheet of the first step: another Explore picture (same creation) or another tool. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { GridSelector } from '@/components/ui/GridSelector';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { useL, useT } from '@/i18n';
import { sorted, useStore } from '@/store/useStore';

export function ChangePick({ visible, onClose, toolId, inspirationId, onInspiration, onTool }: {
  visible: boolean; onClose: () => void; toolId: string; inspirationId?: string;
  onInspiration: (id?: string) => void; onTool: (id: string) => void;
}) {
  const { t } = useT();
  const L = useL();
  const inspirations = useStore((s) => s.inspirations);
  const categories = useStore((s) => s.categories);
  const sections = useStore((s) => s.sections);
  const tools = useStore((s) => s.tools);
  const byPicture = !!inspirationId;
  const mine = new Set(sections.filter((s) => s.toolId === toolId).map((s) => s.id));
  const cats = new Set(categories.filter((c) => mine.has(c.sectionId)).map((c) => c.id));
  const items = byPicture
    ? inspirations.filter((x) => cats.has(x.categoryId)).map((x) => ({ id: x.id, image: x.image as string | undefined, title: L(categories.find((c) => c.id === x.categoryId)?.title) }))
    : sorted(tools).filter((x) => x.visible).map((x) => ({ id: x.id, image: x.media?.images?.[0], title: L(x.title) }));
  const current = byPicture ? inspirationId : toolId;
  return (
    <Sheet visible={visible} onClose={onClose} wide title={t(byPicture ? 'wz.changeInsp' : 'wz.changeTool')}>
      {byPicture ? <Txt className="text-muted text-[12.5px] leading-[19px] mb-3">{t('wizard.inspirationNote')}</Txt> : null}
      {visible ? (
        <GridSelector items={items} cols={{ m: byPicture ? 3 : 2, t: 4, d: 5 }} gap={8} renderItem={(x) => (
          <Pressable testID={`pick-item-${x.id}`} onPress={() => (byPicture ? onInspiration(x.id) : onTool(x.id))} className={`rounded-2xl overflow-hidden border-[3px] bg-surface2 active:opacity-80 ${current === x.id ? 'border-primary' : 'border-transparent'}`} style={{ aspectRatio: 1 }}>
            {x.image ? <Image source={{ uri: x.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <View className="flex-1 items-center justify-center"><Icon name="creation" size={30} /></View>}
            <View className="absolute start-0 end-0 bottom-0 bg-black/55 px-2 py-1"><Txt className="text-white text-[11px] font-bold" numberOfLines={1}>{x.title}</Txt></View>
          </Pressable>
        )} />
      ) : null}
      {byPicture ? (
        <Pressable testID="inspiration-remove" onPress={() => onInspiration(undefined)} className="flex-row items-center gap-2 self-center mt-3 py-2 active:opacity-70">
          <Icon name="close" size={16} tone="muted" /><Txt className="text-[13px] font-bold underline">{t('wz.noInsp')}</Txt>
        </Pressable>
      ) : null}
    </Sheet>
  );
}
