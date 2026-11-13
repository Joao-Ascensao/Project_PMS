import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { AppText } from './AppText';

export type IconName = ComponentProps<typeof Feather>['name'];

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  arrow?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Botão do Figma: Primário, Secundário ou Texto, 52 px de altura. */
export function AppButton({ label, onPress, variant = 'primary', arrow, loading, disabled, style }: ButtonProps) {
  const fg = variant === 'primary' ? colors.onPrimary : colors.primary;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: colors.primary },
        variant === 'secondary' && { backgroundColor: colors.primarySoft },
        disabled && !loading && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          <AppText variant="button" color={fg}>
            {label}
          </AppText>
          {arrow ? <Feather name="chevron-right" size={20} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  onPress: () => void;
  label: string;
  variant?: 'neutral' | 'soft' | 'primary';
  size?: number;
  disabled?: boolean;
};

/** Botão redondo só com ícone (voltar, sair, microfone, enviar…). */
export function IconButton({ icon, onPress, label, variant = 'neutral', size = 44, disabled }: IconButtonProps) {
  const fg = variant === 'neutral' ? colors.text : variant === 'soft' ? colors.primary : colors.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={6}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'neutral' && styles.neutral,
        variant === 'soft' && { backgroundColor: colors.primarySoft },
        variant === 'primary' && { backgroundColor: colors.primary },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Feather name={icon} size={Math.round(size / 2)} color={fg} />
    </Pressable>
  );
}

/** "Não tens conta? Criar conta" */
export function LinkRow({ question, action, onPress }: { question: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.linkRow}>
      <AppText color={colors.textSecondary}>{question}</AppText>
      <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
        <AppText variant="bodyStrong" color={colors.primary}>
          {action}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: radius.md,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
  },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  neutral: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4 },
});
