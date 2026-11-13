import { Text, type TextProps } from 'react-native';
import { colors, type TypeVariant, type } from '../theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
};

export function AppText({ variant = 'body', color = colors.text, align, style, ...rest }: Props) {
  return <Text {...rest} style={[type[variant], { color }, align ? { textAlign: align } : null, style]} />;
}
