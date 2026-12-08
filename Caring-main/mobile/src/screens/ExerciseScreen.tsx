import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { Header, Screen } from '../components/Screen';
import { getExercise, type Exercise } from '../data/exercises';
import type { AppScreenProps } from '../navigation/types';
import { colors, fonts, radius } from '../theme';
import { formatClock } from '../utils/dates';

/** RF5: pausas de descompressão curtas, disponíveis no início e nas sugestões do assistente. */
export function ExerciseScreen({ navigation, route }: AppScreenProps<'Exercise'>) {
  const exercise = getExercise(route.params.id);
  const total = (exercise?.minutes ?? 1) * 60;
  const [remaining, setRemaining] = useState(total);
  const [running, setRunning] = useState(false);
  const [notes, setNotes] = useState('');
  const finished = remaining === 0;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  if (!exercise) {
    return (
      <Screen header={<Header title="Pausa" onBack={() => navigation.goBack()} />}>
        <AppText>Este exercício não existe.</AppText>
      </Screen>
    );
  }

  const started = remaining < total;
  const primaryLabel = finished ? 'Concluir' : running ? 'Pausar' : started ? 'Continuar' : 'Começar';

  return (
    <Screen
      header={<Header title={exercise.screenTitle} onBack={() => navigation.goBack()} />}
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <AppButton label={primaryLabel} onPress={() => (finished ? navigation.goBack() : setRunning((r) => !r))} />
          {!finished ? <AppButton label={started ? 'Terminar' : 'Agora não'} variant="text" onPress={() => navigation.goBack()} /> : null}
        </View>
      }
    >
      <View style={styles.title}>
        <View style={styles.chip}>
          <Feather name={exercise.icon} size={16} color={colors.primary} />
          <AppText variant="captionStrong" color={colors.primary}>
            {exercise.minutes} minutos
          </AppText>
        </View>
        <AppText variant="titleLg" accessibilityRole="header">
          {exercise.title}
        </AppText>
        <AppText color={colors.textSecondary}>{exercise.intro}</AppText>
      </View>

      {exercise.id === 'respiracao' ? (
        <Breathing elapsed={total - remaining} running={running} finished={finished} remaining={remaining} />
      ) : (
        <Timer remaining={remaining} total={total} finished={finished} />
      )}

      {exercise.id === 'escrita' ? (
        <TextInput
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Escreve aqui…"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Texto livre, não é guardado"
          style={styles.notes}
          textAlignVertical="top"
        />
      ) : null}

      <Steps exercise={exercise} />
    </Screen>
  );
}

function Steps({ exercise }: { exercise: Exercise }) {
  return (
    <View style={styles.steps}>
      {exercise.id === 'escrita' ? (
        <AppText variant="captionStrong" color={colors.textSecondary}>
          Se precisares de ajuda para começar:
        </AppText>
      ) : null}
      {exercise.steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <View style={styles.badge}>
            <AppText variant="captionStrong" color={colors.primary}>
              {i + 1}
            </AppText>
          </View>
          <AppText style={styles.stepText}>{step}</AppText>
        </View>
      ))}
    </View>
  );
}

function Timer({ remaining, total, finished }: { remaining: number; total: number; finished: boolean }) {
  const progress = 1 - remaining / total;
  return (
    <View style={styles.timer} accessibilityLabel={finished ? 'Pausa terminada' : `Faltam ${formatClock(remaining)}`}>
      <AppText style={styles.clock}>{finished ? 'Muito bem' : formatClock(remaining)}</AppText>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
      </View>
    </View>
  );
}

const PHASES = [
  { label: 'Inspira', scale: 1 },
  { label: 'Sustém', scale: 1 },
  { label: 'Expira', scale: 0.62 },
] as const;

/** Círculo que cresce ao inspirar e encolhe ao expirar (4 s cada fase). */
function Breathing({ elapsed, running, finished, remaining }: { elapsed: number; running: boolean; finished: boolean; remaining: number }) {
  const scale = useRef(new Animated.Value(0.62)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const phaseIndex = Math.floor(elapsed / 4) % 3;
  const count = 4 - (elapsed % 4);
  const phase = PHASES[phaseIndex];

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const target = running ? phase.scale : finished ? 0.62 : 0.62;
    if (reduceMotion) {
      scale.setValue(target);
      return;
    }
    const animation = Animated.timing(scale, {
      toValue: target,
      duration: running ? 4000 : 600,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [phaseIndex, running, finished, phase.scale, reduceMotion, scale]);

  const label = finished ? 'Muito bem' : running ? phase.label : elapsed > 0 ? 'Em pausa' : 'Pronto?';

  return (
    <View style={styles.breathing}>
      <View style={styles.ringOuter}>
        <View style={styles.ringMiddle} />
        <Animated.View style={[styles.core, { transform: [{ scale }] }]} />
        <View style={styles.coreText} accessibilityLiveRegion="polite">
          <AppText variant="bodyStrong" color={colors.onPrimary}>
            {label}
          </AppText>
          {running ? (
            <AppText variant="titleLg" color={colors.onPrimary}>
              {count}
            </AppText>
          ) : null}
        </View>
      </View>
      <AppText variant="caption" color={colors.textSecondary}>
        {finished ? 'Terminaste a pausa.' : `Faltam ${formatClock(remaining)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, gap: 24 },
  title: { gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8, gap: 4 },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },
  stepText: { flex: 1 },
  timer: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 14,
    alignItems: 'center',
  },
  clock: { fontFamily: fonts.bold, fontSize: 44, lineHeight: 52, color: colors.text, fontVariant: ['tabular-nums'] },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary },
  notes: {
    minHeight: 140,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  breathing: { alignItems: 'center', gap: 12 },
  ringOuter: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(46, 111, 106, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringMiddle: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: 'rgba(46, 111, 106, 0.18)',
  },
  core: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: colors.primary },
  coreText: { alignItems: 'center' },
});
