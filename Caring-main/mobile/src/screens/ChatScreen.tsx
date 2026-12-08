import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { ApiError } from '../api/client';
import { chatApi, recordsApi } from '../api/endpoints';
import type { ChatMessage } from '../api/types';
import { firstName, useAuth } from '../auth/AuthContext';
import { AppText } from '../components/AppText';
import { AppButton, IconButton } from '../components/Buttons';
import { CrisisCard, IconCircle, Notice, SuggestionCard } from '../components/Cards';
import { ChatBubble } from '../components/ChatBubble';
import { Dialog } from '../components/Dialog';
import { getExercise } from '../data/exercises';
import type { AppScreenProps } from '../navigation/types';
import { colors, fonts, radius } from '../theme';
import { formatClock } from '../utils/dates';

type VoiceState = 'idle' | 'starting' | 'recording' | 'stopping' | 'transcribing';
type Failed = { text: string; viaVoice: boolean; message: string; crisis: boolean };

const MAX_RECORDING_MS = 60_000;
const VOICE_RECORDING_OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000 };
const VOICE_LABELS: Record<Exclude<VoiceState, 'idle'>, string> = {
  starting: 'A preparar o microfone…',
  recording: 'A ouvir…',
  stopping: 'A terminar a gravação…',
  transcribing: 'A passar a texto…',
};

function revokeWebRecording(uri: string | null) {
  if (Platform.OS === 'web' && uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

function restorePlayback() {
  return setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
}

/** RF4, RF5 e RF7: conversa com o assistente, sugestões e voz. */
export function ChatScreen({ navigation }: AppScreenProps<'Chat'>) {
  const { user, refreshUser } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<{ text: string; viaVoice: boolean } | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [consentOpen, setConsentOpen] = useState(!user?.chatConsent);
  const [accepting, setAccepting] = useState(false);
  const [missingTodayRecord, setMissingTodayRecord] = useState(false);
  const [provider, setProvider] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [voice, setVoiceState] = useState<VoiceState>('idle');
  const [voiceError, setVoiceError] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const voicePhase = useRef<VoiceState>('idle');
  const voiceSession = useRef(0);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 250);

  const setVoice = useCallback((phase: VoiceState) => {
    voicePhase.current = phase;
    setVoiceState(phase);
  }, []);

  const finishRecording = useCallback(async () => {
    try {
      await recorder.stop();
      return recorder.uri;
    } finally {
      await restorePlayback();
    }
  }, [recorder]);

  useFocusEffect(useCallback(() => () => {
    voiceSession.current += 1;
    if (voicePhase.current !== 'recording') return;
    setVoice('stopping');
    void finishRecording().then(revokeWebRecording).catch(() => undefined).finally(() => setVoice('idle'));
  }, [finishRecording, setVoice]));

  useFocusEffect(useCallback(() => {
    if (consentOpen) {
      setMissingTodayRecord(false);
      return;
    }

    let request = 0;
    function checkToday() {
      const current = ++request;
      setMissingTodayRecord(false);
      recordsApi.today()
        .then(({ record }) => {
          if (current === request) setMissingTodayRecord(record === null);
        })
        .catch(() => undefined);
    }

    checkToday();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkToday();
    });
    return () => {
      request += 1;
      subscription.remove();
    };
  }, [consentOpen]));

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setMessages(await chatApi.messages());
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Não foi possível carregar a conversa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMessages();
    chatApi
      .health()
      .then((h) => setProvider(h.assistantProvider))
      .catch(() => undefined);
    return () => {
      void Speech.stop().catch(() => undefined);
    };
  }, [loadMessages]);

  const speak = useCallback((text: string) => {
    void Speech.stop().catch(() => undefined);
    Speech.speak(text, { language: 'pt-PT', rate: 0.95 });
  }, []);

  const send = useCallback(
    async (text: string, viaVoice: boolean) => {
      const clean = text.trim();
      if (!clean || pending) return;
      setFailed(null);
      setPending({ text: clean, viaVoice });
      setInput('');
      try {
        const response = await chatApi.send(clean, viaVoice);
        setMessages((current) => [...current, response.userMessage, response.assistantMessage]);
        if (readAloud) speak(response.assistantMessage.content);
      } catch (e) {
        const error = e instanceof ApiError ? e : new ApiError(0, 'O assistente não conseguiu responder agora. Tenta outra vez.');
        if (error.code === 'consent_required') setConsentOpen(true);
        setFailed({ text: clean, viaVoice, message: error.message, crisis: error.crisis });
      } finally {
        setPending(null);
      }
    },
    [pending, readAloud, speak],
  );

  async function startRecording() {
    if (consentOpen || pending || voicePhase.current !== 'idle') return;
    const session = voiceSession.current;
    setVoice('starting');
    setVoiceError('');
    let prepared = false;
    let started = false;
    let changedAudioMode = false;
    try {
      if (Platform.OS === 'web') {
        if (!globalThis.isSecureContext) {
          setVoiceError('Para usar o microfone no navegador, abre a app em localhost ou através de HTTPS.');
          return;
        }
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          setVoiceError('Este navegador não permite gravar áudio. Experimenta outro navegador.');
          return;
        }
      } else {
        const permission = await requestRecordingPermissionsAsync();
        if (session !== voiceSession.current) return;
        if (!permission.granted) {
          setVoiceError('Sem acesso ao microfone. Dá permissão nas definições do telemóvel para usares a voz.');
          return;
        }
        changedAudioMode = true;
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        if (session !== voiceSession.current) return;
      }

      if (readAloud) void Speech.stop().catch(() => undefined);
      await recorder.prepareToRecordAsync();
      prepared = true;
      if (session !== voiceSession.current && Platform.OS !== 'web') return;
      // Na web, parar o MediaRecorder depois de o iniciar liberta o microfone.
      recorder.record();
      if (!recorder.isRecording) throw new Error('O microfone não começou a gravar.');
      if (session !== voiceSession.current) return;
      started = true;
      setVoice('recording');
    } catch (error) {
      if (session === voiceSession.current) {
        const name = error instanceof Error ? error.name : '';
        if (Platform.OS === 'web' && (name === 'NotAllowedError' || name === 'SecurityError')) {
          setVoiceError('Sem acesso ao microfone. Autoriza o microfone nas permissões deste site e tenta outra vez.');
        } else if (Platform.OS === 'web' && name === 'NotFoundError') {
          setVoiceError('O navegador não encontrou um microfone. Liga um microfone e tenta outra vez.');
        } else {
          setVoiceError('Não foi possível começar a gravar. Tenta outra vez.');
        }
      }
    } finally {
      if (!started) {
        if (prepared) await finishRecording().then(revokeWebRecording).catch(() => undefined);
        else if (changedAudioMode) await restorePlayback();
        setVoice('idle');
      }
    }
  }

  const stopRecording = useCallback(
    async (sendIt: boolean) => {
      if (voicePhase.current !== 'recording') return;
      const session = voiceSession.current;
      setVoice('stopping');
      let uri: string | null = null;
      let transcribing = false;
      try {
        uri = await finishRecording();
        if (!sendIt || session !== voiceSession.current) return;
        if (!uri || (Platform.OS !== 'web' && recorder.getStatus().fileSize === 0)) {
          setVoiceError('A gravação ficou vazia. Tenta outra vez.');
          return;
        }

        transcribing = true;
        setVoice('transcribing');
        const { text } = await chatApi.transcribe(uri);
        if (session !== voiceSession.current) return;
        if (text.trim()) void send(text, true);
        else setVoiceError('Não percebi o que disseste. Tenta outra vez, mais perto do microfone.');
      } catch (e) {
        if (!sendIt || session !== voiceSession.current) return;
        if (e instanceof ApiError && e.code === 'consent_required') setConsentOpen(true);
        const message = transcribing
          ? 'Não foi possível passar o áudio a texto.'
          : 'Não foi possível terminar a gravação. Tenta outra vez.';
        setVoiceError(e instanceof ApiError ? e.message : message);
      } finally {
        revokeWebRecording(uri);
        setVoice('idle');
      }
    },
    [finishRecording, recorder, send, setVoice],
  );

  // Pára sozinho ao fim de um minuto.
  useEffect(() => {
    if (voice === 'recording' && recorderState.durationMillis >= MAX_RECORDING_MS) void stopRecording(true);
  }, [voice, recorderState.durationMillis, stopRecording]);

  async function acceptConsent() {
    setAccepting(true);
    try {
      await chatApi.acceptConsent();
      await refreshUser();
      setConsentOpen(false);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Não foi possível guardar a tua resposta.');
      setConsentOpen(false);
    } finally {
      setAccepting(false);
    }
  }

  async function clearConversation() {
    setConfirmClear(false);
    try {
      await chatApi.clear();
      setMessages([]);
      setFailed(null);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Não foi possível apagar a conversa.');
    }
  }

  function toggleReadAloud() {
    if (readAloud) void Speech.stop().catch(() => undefined);
    setReadAloud((on) => !on);
  }

  const busy = pending !== null || voice !== 'idle';
  const lastMessage = messages[messages.length - 1];
  const showRecordReminder = missingTodayRecord && !consentOpen && !loading && !busy && !failed?.crisis && !lastMessage?.crisis;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.header}>
          <IconButton icon="arrow-left" label="Voltar" onPress={() => navigation.goBack()} />
          <IconCircle icon="heart" size={40} iconSize={20} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" accessibilityRole="header">
              Assistente
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              Assistente virtual
            </AppText>
          </View>
          <IconButton
            icon={readAloud ? 'volume-2' : 'volume-x'}
            label={readAloud ? 'Deixar de ler as respostas em voz alta' : 'Ler as respostas em voz alta'}
            variant={readAloud ? 'soft' : 'neutral'}
            size={40}
            onPress={toggleReadAloud}
          />
          {messages.length > 0 ? (
            <IconButton icon="trash-2" label="Apagar conversa" size={40} onPress={() => setConfirmClear(true)} />
          ) : null}
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.list}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          <AppText variant="small" align="center" color={colors.textSecondary} style={styles.disclaimer}>
            O assistente é um programa de inteligência artificial e não substitui um profissional de saúde.
          </AppText>
          <ChatBubble role="assistant" text={`Olá, ${firstName(user?.name)}. Estou aqui para te ouvir. Como correu o teu dia?`} />

          {loading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
          {loadError ? (
            <Notice action={<InlineAction label="Tentar outra vez" onPress={loadMessages} />}>{loadError}</Notice>
          ) : null}

          {messages.map((message) => (
            <View key={message.id} style={styles.group}>
              <ChatBubble role={message.role} text={message.content} viaVoice={message.viaVoice} />
              {message.role === 'assistant' && message.suggestion ? (
                <SuggestionCard
                  suggestion={message.suggestion}
                  onPress={() => {
                    const exercise = getExercise(message.suggestion!.id);
                    if (exercise) navigation.navigate('Exercise', { id: exercise.id });
                  }}
                />
              ) : null}
              {message.role === 'assistant' && message.crisis ? <CrisisCard /> : null}
            </View>
          ))}

          {pending ? (
            <View style={styles.group}>
              <ChatBubble role="user" text={pending.text} viaVoice={pending.viaVoice} />
              <ChatBubble role="assistant" text="A escrever…" pending />
            </View>
          ) : null}

          {failed ? (
            <View style={styles.group}>
              <View style={styles.failed}>
                <ChatBubble role="user" text={failed.text} viaVoice={failed.viaVoice} />
              </View>
              {failed.crisis ? <CrisisCard /> : null}
              <Notice
                title="Mensagem não enviada"
                action={<InlineAction label="Tentar outra vez" onPress={() => void send(failed.text, failed.viaVoice)} />}
              >
                {failed.message}
              </Notice>
            </View>
          ) : null}
        </ScrollView>

        {showRecordReminder ? (
          <View style={styles.recordReminder} accessibilityLiveRegion="polite">
            <ChatBubble role="assistant" text="Ainda não fizeste o teu registo emocional de hoje." />
            <InlineAction label="Fazer o registo de hoje" onPress={() => navigation.navigate('Record')} />
          </View>
        ) : null}

        {voiceError ? (
          <View style={styles.voiceError}>
            <Notice>{voiceError}</Notice>
          </View>
        ) : null}

        {voice === 'idle' ? (
          <View style={styles.inputBar}>
            <IconButton icon="mic" label="Falar com o assistente" variant="soft" onPress={startRecording} disabled={busy} />
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Escrever uma mensagem…"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="Mensagem para o assistente"
              multiline
              maxLength={2000}
              style={styles.input}
            />
            <IconButton
              icon="send"
              label="Enviar mensagem"
              variant="primary"
              onPress={() => void send(input, false)}
              disabled={!input.trim() || busy}
            />
          </View>
        ) : (
          <View style={styles.voicePanel}>
            <AppText variant="bodyStrong" color={colors.primary}>
              {VOICE_LABELS[voice]}
            </AppText>
            {voice === 'recording' ? (
              <AppText variant="caption" color={colors.textSecondary}>
                {formatClock(recorderState.durationMillis / 1000)} · até 1 minuto
              </AppText>
            ) : (
              <ActivityIndicator color={colors.primary} />
            )}
            <VoiceWave active={voice === 'recording'} />
            {voice === 'recording' ? (
              <>
                <View style={styles.voiceControls}>
                  <IconButton icon="x" label="Cancelar gravação" onPress={() => void stopRecording(false)} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Parar e enviar"
                    onPress={() => void stopRecording(true)}
                    style={({ pressed }) => [styles.stop, pressed && { opacity: 0.8 }]}
                  >
                    <Feather name="square" size={30} color={colors.onPrimary} />
                  </Pressable>
                  <View style={styles.balance} />
                </View>
                <AppText variant="caption" color={colors.textSecondary}>
                  Toca no botão para parar e enviar
                </AppText>
              </>
            ) : null}
          </View>
        )}
      </KeyboardAvoidingView>

      <Dialog
        visible={consentOpen}
        icon="shield"
        title="Antes de começar"
        onDismiss={() => navigation.goBack()}
        actions={
          <>
            <AppButton label="Aceito, continuar" loading={accepting} onPress={acceptConsent} />
            <AppButton label="Agora não" variant="text" onPress={() => navigation.goBack()} />
          </>
        }
      >
        <View style={styles.consent}>
          <AppText color={colors.textSecondary}>
            O assistente é um programa de inteligência artificial. Não é uma pessoa e não substitui um profissional de saúde.
          </AppText>
          <AppText color={colors.textSecondary}>
            Para te responder, as tuas mensagens são enviadas para {provider ? `o serviço ${provider}` : 'um serviço externo de IA'}, fora
            desta app. Se usares a voz, o áudio também é enviado para ser passado a texto.
          </AppText>
          <AppText color={colors.textSecondary}>
            A conversa fica guardada na tua conta para poderes continuar mais tarde. Podes apagá-la quando quiseres.
          </AppText>
          <AppText color={colors.textSecondary}>
            Evita escrever dados que te identifiquem, como moradas ou números de documentos.
          </AppText>
        </View>
      </Dialog>

      <Dialog
        visible={confirmClear}
        icon="trash-2"
        title="Apagar a conversa?"
        onDismiss={() => setConfirmClear(false)}
        actions={
          <>
            <AppButton label="Apagar conversa" onPress={clearConversation} />
            <AppButton label="Cancelar" variant="text" onPress={() => setConfirmClear(false)} />
          </>
        }
      >
        As mensagens são apagadas da tua conta e não podem ser recuperadas. Os teus registos emocionais não são afetados.
      </Dialog>
    </SafeAreaView>
  );
}

function InlineAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.inlineAction}>
      <AppText variant="captionStrong" color={colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const BARS = [10, 18, 28, 16, 34, 22, 12, 26, 38, 20, 14, 30, 24, 10, 18, 32, 22, 12, 26, 16];

/** Barras animadas enquanto grava. */
function VoiceWave({ active }: { active: boolean }) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce || !active) return;
        loop = Animated.loop(
          Animated.timing(t, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
      t.setValue(0);
    };
  }, [active, t]);

  return (
    <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BARS.map((h, i) => {
        const low = 0.35 + ((i * 7) % 5) / 10;
        const scaleY = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: i % 2 ? [low, 1, low] : [1, low, 1] });
        return <Animated.View key={i} style={[styles.bar, { height: h, transform: [{ scaleY }] }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  list: { flex: 1, backgroundColor: colors.bg },
  messages: { padding: 16, gap: 12 },
  group: { gap: 8 },
  loader: { marginVertical: 12 },
  disclaimer: { paddingHorizontal: 24, marginBottom: 4 },
  failed: { opacity: 0.6 },
  inlineAction: { marginTop: 6, alignSelf: 'flex-start' },
  recordReminder: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, backgroundColor: colors.bg },
  voiceError: { paddingHorizontal: 16, paddingTop: 8, backgroundColor: colors.bg },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 20,
    color: colors.text,
  },
  voicePanel: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 8,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 4,
    borderTopRightRadius: radius.xl + 4,
    shadowColor: colors.text,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40 },
  bar: { width: 4, borderRadius: 2, backgroundColor: colors.primary },
  voiceControls: { flexDirection: 'row', alignItems: 'center', gap: 40 },
  stop: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  balance: { width: 44, height: 44 },
  consent: { gap: 10 },
});
