import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ApiError } from '../api/client';
import { recordsApi } from '../api/endpoints';
import type { TodayRecord } from '../api/types';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { Notice } from '../components/Cards';
import { Dialog } from '../components/Dialog';
import { EmotionScale } from '../components/EmotionScale';
import { Header, Screen } from '../components/Screen';
import type { AppScreenProps } from '../navigation/types';
import { colors } from '../theme';
import { todayLabel } from '../utils/dates';

export function RecordScreen({ navigation, route }: AppScreenProps<'Record'>) {
  const editRecordId = route.params?.editRecordId;
  const [day, setDay] = useState<TodayRecord | null>(null);
  const [editing, setEditing] = useState(false);
  const [mood, setMood] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const showDailyLimit = !!day?.record && !editing;

  const loadToday = useCallback(async (notice = '') => {
    setDay(null);
    setError('');
    try {
      const today = await recordsApi.today();
      const canEditRequestedRecord = editRecordId !== undefined && today.record?.id === editRecordId;
      setEditing(canEditRequestedRecord);
      setMood(today.record?.mood ?? null);
      setStress(today.record?.stress ?? null);
      const expiredEdit = editRecordId !== undefined && !canEditRequestedRecord;
      setError(notice || (expiredEdit ? 'Já não podes alterar o registo anterior.' : ''));
      setDay(today);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível carregar o registo de hoje.');
    }
  }, [editRecordId]);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  async function save() {
    if (!day || showDailyLimit || saving || mood === null || stress === null) return;
    setSaving(true);
    setError('');
    try {
      const record = day.record
        ? await recordsApi.update(day.record.id, mood, stress)
        : await recordsApi.create(mood, stress);
      if (navigation.isFocused()) navigation.replace('RecordSaved', { recordId: record.id, edited: editing });
    } catch (e) {
      if (!navigation.isFocused()) return;
      if (e instanceof ApiError && e.code === 'daily_record_exists') {
        await loadToday();
      } else if (e instanceof ApiError && e.code === 'record_not_today') {
        await loadToday(e.message);
      } else {
        setError(e instanceof ApiError ? e.message : 'Não foi possível guardar. Tenta outra vez.');
      }
    } finally {
      setSaving(false);
    }
  }

  const goBack = () => navigation.goBack();
  const hasScores = mood !== null && stress !== null;
  const saveLabel = editing ? 'Guardar alterações' : 'Guardar registo';

  return (
    <Screen
      header={<Header title="Registo emocional" onBack={goBack} />}
      contentStyle={styles.content}
    >
      {day && !showDailyLimit ? (
        <>
          <View style={styles.title}>
            <AppText variant="captionStrong" color={colors.primary}>
              {todayLabel(day.date)}
            </AppText>
            <AppText variant="titleLg" accessibilityRole="header">
              {editing ? 'Alterar o registo de hoje' : 'Como te sentes hoje?'}
            </AppText>
            <AppText color={colors.textSecondary}>
              {editing ? 'Corrige o teu humor ou nível de stress.' : 'Escolhe uma opção em cada escala. Não há respostas certas.'}
            </AppText>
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
            label={hasScores ? saveLabel : 'Escolhe o humor e o stress'}
            disabled={!hasScores}
            loading={saving}
            onPress={save}
          />
        </>
      ) : null}

      {!day && (error ? (
        <>
          <Notice>{error}</Notice>
          <AppButton label="Tentar outra vez" onPress={() => void loadToday()} />
        </>
      ) : (
        <ActivityIndicator color={colors.primary} accessibilityLabel="A carregar o registo de hoje" />
      ))}

      {showDailyLimit ? (
        <Dialog
          visible
          icon="check"
          title="Já fizeste o teu registo de hoje"
          onDismiss={goBack}
          actions={
            <>
              <AppButton label="Alterar registo" onPress={() => {
                setError('');
                setEditing(true);
              }} />
              <AppButton label="Voltar" variant="text" onPress={goBack} />
            </>
          }
        >
          Podes guardar um registo por dia. Se te enganaste, podes corrigir o de hoje.
        </Dialog>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, gap: 28 },
  title: { gap: 6 },
  section: { gap: 12 },
  spacer: { flexGrow: 1 },
});
