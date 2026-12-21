import { Image, Text, ZStack } from '@expo/ui/swift-ui';
import { aspectRatio, containerBackground, font, foregroundStyle, padding, resizable, widgetAccentedRenderingMode, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type WProps = { small?: string; wide?: string; label?: string; url?: string; empty: string };

const Hedef = (props: WProps, env: WidgetEnvironment) => {
  'widget';
  const img = env.widgetFamily === 'systemMedium' ? props.wide : props.small;
  return (
    <ZStack modifiers={[containerBackground('#BFD0B4', 'widget'), widgetURL(props.url || 'olsun://')]}>
      {img ? (
        <Image uiImage={img} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), aspectRatio({ contentMode: 'fill' })]} />
      ) : (
        <Text modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle('#24382B'), padding({ all: 14 })]}>{props.empty}</Text>
      )}
    </ZStack>
  );
};
const Pano = (props: WProps) => {
  'widget';
  return (
    <ZStack modifiers={[containerBackground('#BFD0B4', 'widget'), widgetURL(props.url || 'olsun://')]}>
      {props.small ? (
        <Image uiImage={props.small} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), aspectRatio({ contentMode: 'fill' })]} />
      ) : (
        <Text modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle('#24382B'), padding({ all: 14 })]}>{props.empty}</Text>
      )}
    </ZStack>
  );
};
export const HedefWidget = createWidget<WProps>('OlsunHedef', Hedef, { empty: 'Olsun' });
export const PanoWidget = createWidget<WProps>('OlsunPano', Pano, { empty: 'Olsun' });
