import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';
import { AppText } from './AppText';

type Props = {
  role: 'user' | 'assistant';
  text: string;
  viaVoice?: boolean;
  pending?: boolean;
};

/** Balão de mensagem: assistente à esquerda (branco), utilizador à direita (verde). */
export function ChatBubble({ role, text, viaVoice, pending }: Props) {
  const mine = role === 'user';
  return (
    <View style={[styles.row, mine ? styles.right : styles.left]}>
      <View
        style={[styles.bubble, mine ? styles.user : styles.assistant]}
        accessibilityLabel={`${mine ? 'Tu' : 'Assistente'}: ${text}`}
      >
        <AppText color={mine ? colors.onPrimary : pending ? colors.textSecondary : colors.text} selectable={!pending}>
          {text}
        </AppText>
        {viaVoice ? (
          <View style={styles.voice}>
            <Feather name="mic" size={12} color={colors.onPrimary} />
            <AppText variant="small" color={colors.onPrimary}>
              por voz
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, gap: 4 },
  assistant: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderTopLeftRadius: 6 },
  user: { backgroundColor: colors.primary, borderTopRightRadius: 6 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 4, opacity: 0.85 },
});
