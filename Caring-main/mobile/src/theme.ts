import type { TextStyle } from 'react-native';

/** Cores do protótipo no Figma (variáveis da coleção "Cores"). */
export const colors = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  primary: '#2E6F6A',
  primarySoft: '#E2EFEC',
  text: '#1E2B2F',
  textSecondary: '#5B6B6E',
  onPrimary: '#FFFFFF',
  border: '#D7DDDA',
  stress: '#C2593A',
  stressSoft: '#FBEAE3',
  scrim: 'rgba(30, 43, 47, 0.5)',
} as const;

export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
} as const;

/** Estilos de texto do Figma (Nunito). */
export const type = {
  titleLg: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36 },
  titleMd: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  titleSm: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  button: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 20 },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export const radius = { sm: 12, md: 14, lg: 16, xl: 20, pill: 999 } as const;
