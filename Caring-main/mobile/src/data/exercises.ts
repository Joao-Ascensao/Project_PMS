import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';

/**
 * Pausas de descompressão (RF5). Os ids coincidem com
 * backend/CuidarDeQuemCuida.Api/Assistant/SuggestionCatalog.cs, de onde vêm as sugestões do assistente.
 */
export type ExerciseId = 'respiracao' | 'grounding' | 'alongamento' | 'escrita';

export type Exercise = {
  id: ExerciseId;
  screenTitle: string;
  title: string;
  minutes: number;
  icon: ComponentProps<typeof Feather>['name'];
  intro: string;
  steps: string[];
};

export const EXERCISES: Record<ExerciseId, Exercise> = {
  respiracao: {
    id: 'respiracao',
    screenTitle: 'Pausa para respirar',
    title: 'Respiração calma',
    minutes: 2,
    icon: 'wind',
    intro: 'Vamos abrandar juntos. Segue o círculo ao teu ritmo.',
    steps: [
      'Inspira pelo nariz durante 4 segundos.',
      'Sustém o ar durante 4 segundos.',
      'Expira devagar pela boca durante 4 segundos.',
    ],
  },
  grounding: {
    id: 'grounding',
    screenTitle: 'Voltar ao presente',
    title: 'Exercício 5-4-3-2-1',
    minutes: 3,
    icon: 'eye',
    intro: 'Usa os sentidos para trazer a atenção para o que está à tua volta. Vai ao teu ritmo.',
    steps: [
      'Repara em 5 coisas que consegues ver.',
      'Toca em 4 coisas e sente a textura de cada uma.',
      'Ouve com atenção 3 sons à tua volta.',
      'Identifica 2 cheiros, mesmo que sejam ténues.',
      'Nota 1 sabor, ou bebe um gole de água devagar.',
    ],
  },
  alongamento: {
    id: 'alongamento',
    screenTitle: 'Pausa para o corpo',
    title: 'Soltar os ombros',
    minutes: 3,
    icon: 'activity',
    intro: 'Podes fazer isto na cadeira ou de pé. Move-te devagar e para se sentires dor.',
    steps: [
      'Sobe os ombros até às orelhas, segura 3 segundos e deixa-os cair.',
      'Roda os ombros para trás, devagar, 5 vezes.',
      'Inclina a cabeça para um lado e depois para o outro, 15 segundos de cada lado.',
      'Entrelaça as mãos e estica os braços à tua frente, a respirar fundo.',
    ],
  },
  escrita: {
    id: 'escrita',
    screenTitle: 'Tirar da cabeça',
    title: 'Escrever o que pesa',
    minutes: 5,
    icon: 'edit-3',
    intro: 'Escreve o que te preocupa, sem pensar na forma. O texto não é guardado nem enviado: desaparece quando saíres.',
    steps: [
      'O que te está a pesar mais neste momento?',
      'Há alguma parte disso que dependa de ti hoje?',
      'O que dirias a um amigo na mesma situação?',
    ],
  },
};

export function getExercise(id: string): Exercise | undefined {
  return id in EXERCISES ? EXERCISES[id as ExerciseId] : undefined;
}
