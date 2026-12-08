import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../theme';
import { AppText } from './AppText';

/** Carinhas do Figma, de 1 (muito triste) a 5 (muito contente). */
export function Face({ level, size = 38, color }: { level: number; size?: number; color: string }) {
  const line = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const eyes =
    level === 5 ? (
      <>
        <Path d="M7.8 11.8c.8-1.4 2.6-1.4 3.4 0" {...line} />
        <Path d="M16.8 11.8c.8-1.4 2.6-1.4 3.4 0" {...line} />
      </>
    ) : (
      <>
        <Circle cx={10} cy={11} r={1.7} fill={color} />
        <Circle cx={18} cy={11} r={1.7} fill={color} />
      </>
    );
  const mouth: Record<number, string> = {
    1: 'M8.5 21c1.4-2.6 3.3-3.8 5.5-3.8s4.1 1.2 5.5 3.8',
    2: 'M9.5 20c1.2-1.5 2.7-2.2 4.5-2.2s3.3.7 4.5 2.2',
    3: 'M9.5 18.5h9',
    4: 'M9.5 17c1.2 1.6 2.7 2.4 4.5 2.4s3.3-.8 4.5-2.4',
    5: 'M8.5 16c1.3 2.8 3.2 4.2 5.5 4.2s4.2-1.4 5.5-4.2',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      {level === 1 ? (
        <>
          <Path d="M7 9l4-1.8" {...line} />
          <Path d="M21 9l-4-1.8" {...line} />
        </>
      ) : null}
      {eyes}
      <Path d={mouth[level] ?? mouth[3]} {...line} />
    </Svg>
  );
}

const LABELS = {
  mood: { name: 'Humor', min: 'Muito mau', max: 'Muito bom' },
  stress: { name: 'Stress', min: 'Nenhum', max: 'Muito' },
};

const FACE_COLORS = [
  { ink: '#B4232D', fill: '#FBE2E5' },
  { ink: '#B64B17', fill: '#FCE6D8' },
  { ink: '#855B00', fill: '#FBEDC5' },
  { ink: '#547026', fill: '#E8F0D8' },
  { ink: '#23734B', fill: '#DDF0E4' },
];

type Props = {
  kind: 'mood' | 'stress';
  value: number | null;
  onChange: (value: number) => void;
};

/**
 * Escala de 1 a 5 com carinhas (RF3).
 * No stress a escala está invertida em relação ao humor: 1 = nenhum (carinha calma), 5 = muito (carinha tensa).
 */
export function EmotionScale({ kind, value, onChange }: Props) {
  const labels = LABELS[kind];
  return (
    <View style={styles.wrapper} accessibilityRole="radiogroup" accessibilityLabel={labels.name}>
      <View style={styles.row}>
        {[1, 2, 3, 4, 5].map((level) => {
          const selected = value === level;
          const face = kind === 'mood' ? level : 6 - level;
          const { ink, fill } = FACE_COLORS[face - 1];
          const tint = selected ? colors.primary : colors.textSecondary;
          return (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${labels.name} ${level} de 5`}
              onPress={() => onChange(level)}
              style={styles.option}
            >
              <View style={[styles.circle, { backgroundColor: fill, borderColor: ink }, selected && styles.circleSelected]}>
                <Face level={face} color={ink} />
              </View>
              <AppText variant="captionStrong" color={tint}>
                {level}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.legend}>
        <AppText variant="small" color={colors.textSecondary}>
          {labels.min}
        </AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {labels.max}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  option: { alignItems: 'center', gap: 6 },
  circle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  circleSelected: { borderWidth: 3, borderColor: colors.text },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
});
