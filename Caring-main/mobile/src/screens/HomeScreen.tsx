import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { firstName, useAuth } from '../auth/AuthContext';
import { AppText } from '../components/AppText';
import { AppButton, IconButton } from '../components/Buttons';
import { ActionCard, IconCircle, Notice } from '../components/Cards';
import { Dialog } from '../components/Dialog';
import { Screen } from '../components/Screen';
import { EXERCISES } from '../data/exercises';
import type { AppScreenProps } from '../navigation/types';
import { colors } from '../theme';

export function HomeScreen({ navigation }: AppScreenProps<'Home'>) {
  const { user, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [exercisesOpen, setExercisesOpen] = useState(false);

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.top}>
        <View style={styles.brand}>
          <IconCircle icon="heart" size={32} iconSize={16} />
          <AppText variant="captionStrong" color={colors.primary}>
            Cuidar de Quem Cuida
          </AppText>
        </View>
        <IconButton icon="log-out" label="Terminar sessão" onPress={() => setConfirmLogout(true)} />
      </View>

      <View style={styles.greeting}>
        <AppText variant="titleLg" accessibilityRole="header">
          Olá, {firstName(user?.name)}!
        </AppText>
        <AppText color={colors.textSecondary}>Como podemos ajudar hoje?</AppText>
      </View>

      <View style={styles.cards}>
        <ActionCard icon="heart" title="Registar estado emocional" description="Leva menos de 1 minuto"
          onPress={() => navigation.navigate('Record')} />
        <ActionCard icon="message-circle" title="Conversar com o assistente" description="Por texto ou por voz"
          onPress={() => navigation.navigate('Chat')} />
        <ActionCard icon="trending-up" title="Consultar evolução" description="Vê como tens estado"
          onPress={() => navigation.navigate('Dashboard')} />
        <ActionCard icon="wind" title="Atividades de descompressão" description="Escolhe uma pausa curta"
          onPress={() => setExercisesOpen(true)} />
      </View>

      <View style={styles.spacer} />

      <Notice>
        O assistente não substitui um profissional de saúde. Em caso de urgência, liga 112 ou SNS 24 (808 24 24 24).
      </Notice>

      <Dialog
        visible={exercisesOpen}
        icon="wind"
        title="Atividades de descompressão"
        onDismiss={() => setExercisesOpen(false)}
        actions={<AppButton label="Voltar" variant="text" onPress={() => setExercisesOpen(false)} />}
      >
        <View style={styles.cards}>
          {Object.values(EXERCISES).map((exercise) => (
            <ActionCard
              key={exercise.id}
              icon={exercise.icon}
              title={exercise.title}
              description={`${exercise.minutes} min`}
              onPress={() => {
                setExercisesOpen(false);
                navigation.navigate('Exercise', { id: exercise.id });
              }}
            />
          ))}
        </View>
      </Dialog>

      <Dialog
        visible={confirmLogout}
        icon="log-out"
        title="Terminar sessão?"
        onDismiss={() => setConfirmLogout(false)}
        actions={
          <>
            <AppButton label="Terminar sessão" onPress={() => void logout()} />
            <AppButton label="Cancelar" variant="text" onPress={() => setConfirmLogout(false)} />
          </>
        }
      >
        Os teus registos ficam guardados. Para voltar, basta iniciares sessão.
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, gap: 28 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { gap: 4 },
  cards: { gap: 12 },
  spacer: { flexGrow: 1 },
});
