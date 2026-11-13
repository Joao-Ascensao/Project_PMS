import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { Suggestion } from '../api/types';
import { getExercise } from '../data/exercises';
import { colors, radius } from '../theme';
import { AppText } from './AppText';
import type { IconName } from './Buttons';

export function IconCircle({
  icon,
  size = 48,
  iconSize,
  background = colors.primarySoft,
  color = colors.primary,
  style,
}: {
  icon: IconName;
  size?: number;
  iconSize?: number;
  background?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: background }, style]}>
      <Feather name={icon} size={iconSize ?? Math.round(size / 2)} color={color} />
    </View>
  );
}

/** Cartões da Home ("Registar estado emocional", …). */
export function ActionCard({ icon, title, description, onPress }: { icon: IconName; title: string; description: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.actionCard, pressed && { opacity: 0.85 }]}
    >
      <IconCircle icon={icon} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {description}
        </AppText>
      </View>
      <Feather name="chevron-right" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

/** Caixa de aviso (fundo salmão, ícone de informação). */
export function Notice({ title, children, tone = 'warm', action }: { title?: string; children: ReactNode; tone?: 'warm' | 'calm'; action?: ReactNode }) {
  const warm = tone === 'warm';
  return (
    <View style={[styles.notice, { backgroundColor: warm ? colors.stressSoft : colors.primarySoft }]}>
      <Feather name={warm ? 'info' : 'check-circle'} size={20} color={warm ? colors.stress : colors.primary} />
      <View style={styles.texts}>
        {title ? <AppText variant="bodyStrong">{title}</AppText> : null}
        {typeof children === 'string' ? <AppText variant="caption">{children}</AppText> : children}
        {action}
      </View>
    </View>
  );
}

/** Sugestão de descompressão proposta pelo assistente (RF5). */
export function SuggestionCard({ suggestion, onPress }: { suggestion: Suggestion; onPress: () => void }) {
  const icon = getExercise(suggestion.id)?.icon ?? 'wind';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Começar: ${suggestion.title}. ${suggestion.description}`}
      onPress={onPress}
      style={({ pressed }) => [styles.suggestion, pressed && { opacity: 0.85 }]}
    >
      <IconCircle icon={icon} size={44} iconSize={22} background={colors.surface} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{suggestion.title}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {suggestion.description}
        </AppText>
      </View>
      <View style={styles.pill}>
        <AppText variant="captionStrong" color={colors.onPrimary}>
          Começar
        </AppText>
      </View>
    </Pressable>
  );
}

/** Contactos de ajuda, mostrados quando a mensagem tem sinais de crise. */
export function CrisisCard() {
  return (
    <View style={[styles.notice, styles.crisis]} accessibilityRole="alert">
      <Feather name="alert-circle" size={20} color={colors.stress} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong">Há quem te possa ajudar agora</AppText>
        <AppText variant="caption">
          Se estás em perigo ou a pensar fazer-te mal, liga já para o 112. Para falar com alguém, liga para o SNS 24.
        </AppText>
        <View style={styles.callRow}>
          <CallButton label="Ligar 112" number="112" />
          <CallButton label="SNS 24 · 808 24 24 24" number="808242424" />
        </View>
      </View>
    </View>
  );
}

function CallButton({ label, number }: { label: string; number: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ligar para ${label}`}
      onPress={() => void Linking.openURL(`tel:${number}`).catch(() => undefined)}
      style={({ pressed }) => [styles.callButton, pressed && { opacity: 0.85 }]}
    >
      <Feather name="phone" size={14} color={colors.onPrimary} />
      <AppText variant="captionStrong" color={colors.onPrimary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  actionCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  texts: { flex: 1, gap: 2 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: radius.md, padding: 14 },
  crisis: { backgroundColor: colors.stressSoft, maxWidth: 340 },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    maxWidth: 320,
  },
  pill: { backgroundColor: colors.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  callRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.stress,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
