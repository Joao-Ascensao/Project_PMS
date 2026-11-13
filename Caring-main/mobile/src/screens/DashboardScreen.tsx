import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ApiError } from '../api/client';
import { dashboardApi } from '../api/endpoints';
import type { Dashboard, Period } from '../api/types';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { IconCircle, Notice } from '../components/Cards';
import { LineChart } from '../components/LineChart';
import { Header, Screen } from '../components/Screen';
import { Segmented } from '../components/Segmented';
import type { AppScreenProps } from '../navigation/types';
import { colors, radius } from '../theme';
import { dayMonth, formatScore, parseDay, weekdayInitial, weekdayName } from '../utils/dates';

/** RF6: evolução do humor e do stress na última semana ou no último mês. */
export function DashboardScreen({ navigation }: AppScreenProps<'Dashboard'>) {
  const [period, setPeriod] = useState<Period>('week');
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await dashboardApi.get(period));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível carregar a tua evolução.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  // Recarrega sempre que o ecrã volta a ficar visível (ex.: depois de um registo novo).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const labels = data ? axisLabels(data) : [];

  return (
    <Screen header={<Header title="A minha evolução" onBack={() => navigation.goBack()} />} contentStyle={styles.content}>
      <Segmented
        options={[
          { value: 'week', label: 'Semana' },
          { value: 'month', label: 'Mês' },
        ]}
        value={period}
        onChange={setPeriod}
      />

      {loading && !data ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
      {error ? <Notice>{error}</Notice> : null}

      {data && data.recordCount === 0 ? (
        <View style={styles.empty}>
          <IconCircle icon="calendar" />
          <AppText variant="bodyStrong" align="center">
            Ainda não há registos {period === 'week' ? 'nos últimos 7 dias' : 'nos últimos 30 dias'}
          </AppText>
          <AppText variant="caption" align="center" color={colors.textSecondary}>
            Faz um registo por dia. Ao fim de alguns dias, vês aqui como tens estado.
          </AppText>
          <AppButton label="Fazer um registo" onPress={() => navigation.navigate('Record')} />
        </View>
      ) : null}

      {data && data.recordCount > 0 ? (
        <>
          <ChartCard
            title="Evolução do humor"
            color={colors.primary}
            average={data.moodAverage}
            values={data.days.map((d) => d.mood)}
            labels={labels}
            showDots={data.period === 'week'}
            legend="1 = muito mau · 5 = muito bom"
          />
          <ChartCard
            title="Evolução do stress"
            color={colors.stress}
            average={data.stressAverage}
            values={data.days.map((d) => d.stress)}
            labels={labels}
            showDots={data.period === 'week'}
            legend="1 = nenhum · 5 = muito"
          />
          <Insight data={data} />
        </>
      ) : null}
    </Screen>
  );
}

function axisLabels(data: Dashboard) {
  if (data.period === 'week') return data.days.map((d, index) => ({ index, text: weekdayInitial(d.date) }));
  const last = data.days.length - 1;
  return [0, 7, 14, 21, last].map((index) => ({
    index,
    text: index === 0 || index === last ? dayMonth(data.days[index].date, true) : String(parseDay(data.days[index].date).getDate()),
  }));
}

function ChartCard(props: {
  title: string;
  color: string;
  average: number | null;
  values: (number | null)[];
  labels: { index: number; text: string }[];
  showDots: boolean;
  legend: string;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <AppText variant="bodyStrong">{props.title}</AppText>
        {props.average !== null ? (
          <View style={styles.average}>
            <View style={[styles.dot, { backgroundColor: props.color }]} />
            <AppText variant="caption" color={colors.textSecondary}>
              Média {formatScore(props.average)}
            </AppText>
          </View>
        ) : null}
      </View>
      <LineChart values={props.values} labels={props.labels} color={props.color} showDots={props.showDots} />
      <AppText variant="small" color={colors.textSecondary}>
        {props.legend}
      </AppText>
    </View>
  );
}

function Insight({ data }: { data: Dashboard }) {
  const hardest = data.hardestDay;
  if (!hardest) {
    return (
      <Notice tone="calm" title="Sem dias de grande exaustão neste período">
        Continua a fazer os teus registos para acompanhares como te sentes.
      </Notice>
    );
  }

  const isToday = hardest.date === data.to;
  const title = isToday
    ? 'Hoje está a ser um dia exigente'
    : data.period === 'week'
      ? `${capitalize(weekdayName(hardest.date))} foi o dia mais exigente`
      : `O dia ${dayMonth(hardest.date)} foi o mais exigente`;

  return (
    <Notice title={title}>
      {`O stress chegou a ${formatScore(hardest.stress)} e o humor ficou em ${formatScore(hardest.mood)}. ` +
        (isToday ? 'Reserva um momento para ti, mesmo que curto.' : 'Repara no que aconteceu nesse dia e tenta guardar um momento para ti em dias assim.')}
    </Notice>
  );
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, gap: 16 },
  loader: { marginTop: 40 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  average: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    gap: 12,
    alignItems: 'center',
  },
});
