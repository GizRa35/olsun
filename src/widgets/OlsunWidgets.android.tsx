import { Box, Image, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

export type WProps = { small?: string; wide?: string; label?: string; url?: string; empty: string };

const Hedef = (props: WProps) => {
  'widget';
  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background('#BFD0B4')]}>
      {props.small ? (
        <Image source={{ uri: props.small }} contentScale="fit" contentDescription={props.label || 'Olsun'} modifiers={[fillMaxSize()]} />
      ) : (
        <Text color="#24382B" style={{ fontSize: 15, fontWeight: 'bold' }} modifiers={[paddingAll(14)]}>{props.empty}</Text>
      )}
    </Box>
  );
};
const Pano = (props: WProps) => {
  'widget';
  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background('#BFD0B4')]}>
      {props.small ? (
        <Image source={{ uri: props.small }} contentScale="fit" contentDescription={props.label || 'Olsun'} modifiers={[fillMaxSize()]} />
      ) : (
        <Text color="#24382B" style={{ fontSize: 15, fontWeight: 'bold' }} modifiers={[paddingAll(14)]}>{props.empty}</Text>
      )}
    </Box>
  );
};
export const HedefWidget = createWidget<WProps>('OlsunHedef', Hedef, { empty: 'Olsun' });
export const PanoWidget = createWidget<WProps>('OlsunPano', Pano, { empty: 'Olsun' });
