import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../api/client';
import { recordsApi } from '../api/endpoints';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { Notice } from '../components/Cards';
import { EmotionScale } from '../components/EmotionScale';
import { Header, Screen } from '../components/Screen';
import type { AppScreenProps } from '../navigation/types';
import { colors } from '../theme';
import { todayLabel } from '../utils/dates';

export function RecordScreen({ navigation }: AppScreenProps<'Record'>) {
  const [mood, setMood] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (mood === null || stress === null) return;
    setSaving(true);
    setError('');
    try {
      await recordsApi.create(mood, stress);
      navigation.replace('RecordSaved');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível guardar. Tenta outra vez.');
      setSaving(false);
    }
  }

  return (
    <Screen
      header={<Header title="Registo emocional" onBack={() => navigation.goBack()} />}
      contentStyle={styles.content}
    >
      <View style={styles.title}>
        <AppText variant="captionStrong" color={colors.primary}>
          {todayLabel()}
        </AppText>
        <AppText variant="titleLg" accessibilityRole="header">
          Como te sentes hoje?
        </AppText>
        <AppText color={colors.textSecondary}>Escolhe uma opção em cada escala. Não há respostas certas.</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="titleSm">Humor</AppText>
        <EmotionScale kind="mood" value={mood} onChange={setMood} />
      </View>

      <View style={styles.section}>
        <AppText variant="titleSm">Stress</AppText>
        <EmotionScale kind="stress" value={stress} onChange={setStress} />
      </View>

      <View style={styles.spacer} />

      {error ? <Notice>{error}</Notice> : null}
      <AppButton
        label={mood === null || stress === null ? 'Escolhe o humor e o stress' : 'Guardar registo'}
        disabled={mood === null || stress === null}
        loading={saving}
        onPress={save}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, gap: 28 },
  title: { gap: 6 },
  section: { gap: 12 },
  spacer: { flexGrow: 1 },
});
