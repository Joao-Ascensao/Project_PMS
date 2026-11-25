import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ExerciseId } from '../data/exercises';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type AppStackParamList = {
  Home: undefined;
  Record: { editRecordId: number } | undefined;
  RecordSaved: { recordId: number; edited: boolean };
  Chat: undefined;
  Exercise: { id: ExerciseId };
  Dashboard: undefined;
};

export type AuthScreenProps<T extends keyof AuthStackParamList> = NativeStackScreenProps<AuthStackParamList, T>;
export type AppScreenProps<T extends keyof AppStackParamList> = NativeStackScreenProps<AppStackParamList, T>;
