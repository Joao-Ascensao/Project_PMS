import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme';
import { AppText } from './AppText';
import type { IconName } from './Buttons';

type Props = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  icon: IconName;
  placeholder: string;
  error?: string;
  secure?: boolean;
};

/** Campo de texto do Figma: ícone à esquerda, 52 px, cantos de 12 px. */
export function TextField({ icon, placeholder, error, secure, ...rest }: Props) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.field,
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.stress },
        ]}
      >
        <Feather name={icon} size={20} color={colors.textSecondary} />
        <TextInput
          {...rest}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={secure && hidden}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={styles.input}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar palavra-passe' : 'Esconder palavra-passe'}
            hitSlop={10}
            onPress={() => setHidden((h) => !h)}
          >
            <Feather name={hidden ? 'eye' : 'eye-off'} size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.stress}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6, alignSelf: 'stretch' },
  field: {
    minHeight: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  input: {
    flex: 1,
    minHeight: 50,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 0,
  },
});
