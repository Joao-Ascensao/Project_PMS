import { StyleSheet, View } from 'react-native';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { IconCircle } from '../components/Cards';
import { Screen } from '../components/Screen';
import type { AppScreenProps } from '../navigation/types';
import { colors } from '../theme';

export function RecordSavedScreen({ navigation, route }: AppScreenProps<'RecordSaved'>) {
  const { recordId, edited } = route.params;

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.center}>
        <IconCircle icon="check" size={104} iconSize={48} />
        <View style={styles.texts}>
          <AppText variant="titleMd" align="center" accessibilityRole="header">
            {edited ? 'Registo atualizado' : 'Registo guardado'}
          </AppText>
          <AppText align="center" color={colors.textSecondary}>
            {edited
              ? 'As alterações ao registo de hoje foram guardadas.'
              : 'Obrigado por tirares um momento para ti. Cada registo ajuda-te a perceber melhor como tens estado.'}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton label="Conversar com o assistente" onPress={() => navigation.replace('Chat')} />
        <AppButton label="Ver a minha evolução" variant="secondary" onPress={() => navigation.replace('Dashboard')} />
        <AppButton label="Alterar registo de hoje" variant="secondary"
          onPress={() => navigation.replace('Record', { editRecordId: recordId })} />
        <AppButton label="Voltar ao início" variant="text" onPress={() => navigation.popToTop()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, gap: 16 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  texts: { gap: 8, alignItems: 'center' },
  actions: { gap: 8 },
});
