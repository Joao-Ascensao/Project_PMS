import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthContext';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/Buttons';
import { IconCircle } from '../components/Cards';
import { ChatScreen } from '../screens/ChatScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { ExerciseScreen } from '../screens/ExerciseScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RecordSavedScreen } from '../screens/RecordSavedScreen';
import { RecordScreen } from '../screens/RecordScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { colors } from '../theme';
import type { AppStackParamList, AuthStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

const screenOptions = { headerShown: false, contentStyle: { backgroundColor: colors.bg } } as const;

/** Sem sessão: Login e Criar conta. Com sessão: o resto da app. */
export function RootNavigator() {
  const { status, offlineMessage, retry } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <IconCircle icon="heart" size={72} iconSize={34} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'offline') {
    return (
      <View style={[styles.center, styles.padded]}>
        <IconCircle icon="wifi-off" size={72} iconSize={32} />
        <AppText variant="titleMd" align="center">
          Sem ligação
        </AppText>
        <AppText align="center" color={colors.textSecondary}>
          {offlineMessage}
        </AppText>
        <AppButton label="Tentar outra vez" onPress={retry} />
      </View>
    );
  }

  if (status === 'signedOut') {
    return (
      <AuthStack.Navigator screenOptions={screenOptions}>
        <AuthStack.Screen name="Login" component={LoginScreen} />
        <AuthStack.Screen name="Register" component={RegisterScreen} />
      </AuthStack.Navigator>
    );
  }

  return (
    <AppStack.Navigator screenOptions={screenOptions}>
      <AppStack.Screen name="Home" component={HomeScreen} />
      <AppStack.Screen name="Record" component={RecordScreen} />
      <AppStack.Screen name="RecordSaved" component={RecordSavedScreen} options={{ gestureEnabled: false }} />
      <AppStack.Screen name="Chat" component={ChatScreen} />
      <AppStack.Screen name="Exercise" component={ExerciseScreen} />
      <AppStack.Screen name="Dashboard" component={DashboardScreen} />
    </AppStack.Navigator>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: colors.bg },
  padded: { paddingHorizontal: 32 },
});
