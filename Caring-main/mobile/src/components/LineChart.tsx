import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { colors } from '../theme';
import { AppText } from './AppText';

type Props = {
  /** Um valor (1 a 5) por dia; null nos dias sem registo. */
  values: (number | null)[];
  /** Rótulos do eixo X: posição no array e texto. */
  labels: { index: number; text: string }[];
  color: string;
  showDots: boolean;
  height?: number;
};

const LEFT = 20;
const RIGHT = 10;
const TOP = 8;
const BOTTOM = 22;

/** Gráfico de linha de 1 a 5, desenhado com react-native-svg. Os dias sem registo deixam um intervalo na linha. */
export function LineChart({ values, labels, color, showDots, height = 136 }: Props) {
  const [width, setWidth] = useState(0);
  const plotW = Math.max(0, width - LEFT - RIGHT);
  const plotH = height - TOP - BOTTOM;
  const n = values.length;
  const x = (i: number) => LEFT + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => TOP + ((5 - v) * plotH) / 4;

  // Troços seguidos com valores (quebram nos dias sem registo).
  const runs: number[][] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1] === i - 1) last.push(i);
    else runs.push([i]);
  });

  const lastIndex = values.reduce<number>((acc, v, i) => (v === null ? acc : i), -1);
  // Na vista do mês só há pontos nos dias isolados e no último dia com registo.
  // Se o último dia também for isolado, aparecia duas vezes: o Set tira o repetido.
  const dotIndexes = showDots
    ? values.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0)
    : [...new Set([...runs.filter((r) => r.length === 1).map((r) => r[0]), ...(lastIndex >= 0 ? [lastIndex] : [])])];

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height}>
            {[1, 2, 3, 4, 5].map((v) => (
              <Line
                key={v}
                x1={LEFT}
                x2={width - RIGHT + 4}
                y1={y(v)}
                y2={y(v)}
                stroke={colors.border}
                strokeWidth={1}
                strokeDasharray={v === 1 ? undefined : '3 4'}
              />
            ))}
            {runs
              .filter((run) => run.length > 1)
              .map((run) => {
                const line = run.map((i, k) => `${k === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(values[i]!).toFixed(1)}`).join(' ');
                const area = `${line} L${x(run[run.length - 1]).toFixed(1)} ${y(1)} L${x(run[0]).toFixed(1)} ${y(1)} Z`;
                return (
                  <Path key={`a${run[0]}`} d={area} fill={color} fillOpacity={0.1} stroke="none" />
                );
              })}
            {runs
              .filter((run) => run.length > 1)
              .map((run) => (
                <Path
                  key={`l${run[0]}`}
                  d={run.map((i, k) => `${k === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(values[i]!).toFixed(1)}`).join(' ')}
                  stroke={color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
            {dotIndexes.map((i) => (
              <Circle key={`d${i}`} cx={x(i)} cy={y(values[i]!)} r={4} fill={color} stroke={colors.surface} strokeWidth={2} />
            ))}
          </Svg>
          {[1, 2, 3, 4, 5].map((v) => (
            <AppText key={`y${v}`} variant="small" color={colors.textSecondary} style={[styles.yLabel, { top: y(v) - 8 }]}>
              {v}
            </AppText>
          ))}
          {labels.map((label) => (
            <AppText
              key={`x${label.index}`}
              variant="small"
              color={colors.textSecondary}
              style={[styles.xLabel, { left: x(label.index) - 22, top: height - 16 }]}
            >
              {label.text}
            </AppText>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  yLabel: { position: 'absolute', left: 0, width: 12 },
  xLabel: { position: 'absolute', width: 44, textAlign: 'center' },
});
