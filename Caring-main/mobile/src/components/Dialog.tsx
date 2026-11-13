import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';
import { AppText } from './AppText';
import type { IconName } from './Buttons';
import { IconCircle } from './Cards';

type Props = {
  visible: boolean;
  icon: IconName;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  onDismiss: () => void;
};

/** Janela por cima do ecrã (ex.: "Terminar sessão?"). */
export function Dialog({ visible, icon, title, children, actions, onDismiss }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Fechar" />
        <View style={styles.dialog} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <IconCircle icon={icon} />
            <AppText variant="titleMd" accessibilityRole="header">
              {title}
            </AppText>
            {typeof children === 'string' ? <AppText color={colors.textSecondary}>{children}</AppText> : children}
            <View style={styles.actions}>{actions}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: colors.surface, borderRadius: radius.xl, maxHeight: '90%', maxWidth: 480, width: '100%', alignSelf: 'center' },
  content: { padding: 24, gap: 16 },
  actions: { gap: 4, marginTop: 4 },
});
