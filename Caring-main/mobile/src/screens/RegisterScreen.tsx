import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AppText } from '../components/AppText';
import { AppButton, LinkRow } from '../components/Buttons';
import { Notice } from '../components/Cards';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import type { AuthScreenProps } from '../navigation/types';
import { colors } from '../theme';

type Field = 'name' | 'email' | 'password' | 'confirmPassword';

export function RegisterScreen({ navigation }: AuthScreenProps<'Register'>) {
  const { register } = useAuth();
  const [form, setForm] = useState<Record<Field, string>>({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field: Field) => (value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  function validate() {
    const next: Partial<Record<Field, string>> = {};
    if (form.name.trim().length < 2) next.name = 'Escreve o teu nome.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) next.email = 'Escreve um email válido.';
    if (form.password.length < 8) next.password = 'A palavra-passe precisa de ter pelo menos 8 caracteres.';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'As palavras-passe não coincidem.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    setGeneralError('');
    if (!validate()) return;
    setLoading(true);
    try {
      await register({ ...form, name: form.name.trim(), email: form.email.trim() });
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length > 0) setErrors(e.fieldErrors);
      else setGeneralError(e instanceof ApiError ? e.message : 'Não foi possível criar a conta. Tenta outra vez.');
      setLoading(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.title}>
        <AppText variant="titleLg" accessibilityRole="header">
          Criar conta
        </AppText>
        <AppText color={colors.textSecondary}>Leva menos de um minuto.</AppText>
      </View>

      <View style={styles.form}>
        <TextField icon="user" placeholder="Nome" value={form.name} onChangeText={set('name')} error={errors.name}
          autoCapitalize="words" autoComplete="name" textContentType="name" />
        <TextField icon="mail" placeholder="Email" value={form.email} onChangeText={set('email')} error={errors.email}
          keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" />
        <TextField icon="lock" placeholder="Palavra-passe" value={form.password} onChangeText={set('password')}
          error={errors.password} secure autoComplete="new-password" textContentType="newPassword" />
        <TextField icon="lock" placeholder="Confirmar palavra-passe" value={form.confirmPassword}
          onChangeText={set('confirmPassword')} error={errors.confirmPassword} secure autoComplete="new-password"
          textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
        <View style={styles.note}>
          <Feather name="lock" size={16} color={colors.primary} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.noteText}>
            Só tu tens acesso aos teus registos emocionais.
          </AppText>
        </View>
        {generalError ? <Notice>{generalError}</Notice> : null}
      </View>

      <View style={styles.actions}>
        <AppButton label="Criar conta" arrow loading={loading} onPress={submit} />
        <LinkRow question="Já tens conta?" action="Iniciar sessão" onPress={() => navigation.navigate('Login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 48, gap: 28 },
  title: { gap: 6 },
  form: { gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { flex: 1 },
  actions: { gap: 20, alignItems: 'center' },
});
