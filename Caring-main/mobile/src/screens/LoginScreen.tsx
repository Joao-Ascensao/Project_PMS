import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AppText } from '../components/AppText';
import { AppButton, LinkRow } from '../components/Buttons';
import { IconCircle, Notice } from '../components/Cards';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import type { AuthScreenProps } from '../navigation/types';
import { colors } from '../theme';

export function LoginScreen({ navigation }: AuthScreenProps<'Login'>) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Escreve o teu email e a tua palavra-passe.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível iniciar sessão. Tenta outra vez.');
      setLoading(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.brand}>
        <IconCircle icon="heart" size={96} iconSize={46} />
        <View style={styles.brandText}>
          <AppText variant="titleLg" align="center" accessibilityRole="header">
            Cuidar de Quem Cuida
          </AppText>
          <AppText align="center" color={colors.textSecondary}>
            Um espaço para ti, que cuidas dos outros.
          </AppText>
        </View>
      </View>

      <View style={styles.form}>
        <TextField
          icon="mail"
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
        />
        <TextField
          icon="lock"
          placeholder="Palavra-passe"
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {error ? <Notice>{error}</Notice> : null}
      </View>

      <View style={styles.actions}>
        <AppButton label="Iniciar sessão" arrow loading={loading} onPress={submit} />
        <LinkRow question="Não tens conta?" action="Criar conta" onPress={() => navigation.navigate('Register')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 64, gap: 40 },
  brand: { alignItems: 'center', gap: 20 },
  brandText: { gap: 6, alignItems: 'center' },
  form: { gap: 12 },
  actions: { gap: 20, alignItems: 'center' },
});
