import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Keyboard,
  RefreshCw,
  Send,
  Settings,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { normalizeApiError, onboardingApi } from '@/api';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Card, Text, showToast } from '@/components/ui';
import { ONBOARDING_CHAPTERS } from '@/features/onboarding';
import {
  CapturedChipsTray,
  EditCapturedChipSheet,
  VoiceCaptions,
  VoiceMicVisualiser,
} from '@/features/onboarding/voice';
import { useAuthStore } from '@/store/authStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import {
  abortVoiceRecognition,
  getSpeechRecognitionModule,
  requestVoicePermissions,
  speakNemoLine,
  startVoiceRecognition,
  stopNemoSpeech,
  stopVoiceRecognition,
} from '@/utils/voiceSpeech';

const LOCALE_OPTIONS = [
  { id: 'en-IN', label: 'English (IN)' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hi-IN', label: 'हिन्दी' },
];

const TOPIC_TO_CHAPTER = {
  about: 0,
  income: 1,
  expenses: 2,
  savings: 3,
  goals: 4,
  challenges: 5,
  review: 6,
};

function chipsFromFinancialProfile(fp, currency = 'INR') {
  if (!fp) return [];
  const chips = [];
  if (fp.personal?.ageRange) {
    chips.push({
      key: 'ageRange',
      title: 'Age range',
      label: `Age ${fp.personal.ageRange}`,
      rawValue: fp.personal.ageRange,
      chapter: 0,
    });
  }
  if (fp.personal?.employmentStatus) {
    chips.push({
      key: 'employmentStatus',
      title: 'Employment',
      label: fp.personal.employmentStatus.replace('_', ' '),
      rawValue: fp.personal.employmentStatus,
      chapter: 0,
    });
  }
  const primaryInc = (fp.incomeSources || []).find((i) => i.isPrimary) || fp.incomeSources?.[0];
  if (primaryInc && Number(primaryInc.amount) > 0) {
    chips.push({
      key: 'primaryIncome',
      title: 'Monthly income',
      label: `Income ${formatCurrency(primaryInc.amount, { currency, compact: true })}/mo`,
      rawAmount: Number(primaryInc.amount),
      chapter: 1,
    });
  }
  const est = fp.draft?.expenseEstimates || {};
  for (const [k, entry] of Object.entries(est)) {
    const amt = Number(entry?.amount || 0);
    if (amt > 0 && !entry?.na) {
      chips.push({
        key: `exp_${k}`,
        title: k === 'housing' ? 'Rent' : k,
        label: `${k === 'housing' ? 'Rent' : k} ${formatCurrency(amt, { currency, compact: true })}`,
        rawAmount: amt,
        chapter: 2,
      });
    }
  }
  if (Number(fp.savings?.currentSavings || 0) > 0) {
    chips.push({
      key: 'currentSavings',
      title: 'Savings',
      label: `Savings ${formatCurrency(fp.savings.currentSavings, { currency, compact: true })}`,
      rawAmount: Number(fp.savings.currentSavings),
      chapter: 3,
    });
  }
  for (const d of fp.debts || []) {
    if (Number(d.monthlyPayment) > 0) {
      chips.push({
        key: `debt_${d.name}`,
        title: d.name,
        label: `${d.name} ${formatCurrency(d.monthlyPayment, { currency, compact: true })}/mo`,
        rawAmount: Number(d.monthlyPayment),
        chapter: 3,
      });
    }
  }
  if (fp.goalsSelected?.length) {
    chips.push({
      key: 'goalsSelected',
      title: 'Goals',
      label: `${fp.goalsSelected.length} goal${fp.goalsSelected.length > 1 ? 's' : ''}`,
      rawValue: fp.goalsSelected.join(', '),
      chapter: 4,
    });
  }
  if (fp.challenges?.length) {
    chips.push({
      key: 'challenges',
      title: 'Challenges',
      label: `${fp.challenges.length} challenge${fp.challenges.length > 1 ? 's' : ''}`,
      rawValue: fp.challenges.join(', '),
      chapter: 5,
    });
  }
  return chips;
}

export default function TalkToNemoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fonts, radius } = useTheme();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const hydrateFromServer = useOnboardingStore((s) => s.hydrateFromServer);
  const goToChapter = useOnboardingStore((s) => s.goToChapter);

  const sessionIdRef = useRef(`voice-${Date.now()}`);
  const editSheetRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const silencePromptCountRef = useRef(0);
  const submittingRef = useRef(false);

  const [locale, setLocale] = useState('en-IN');
  const [muted, setMuted] = useState(false);
  const [voicePhase, setVoicePhase] = useState('thinking'); // 'idle'|'listening'|'thinking'|'speaking'|'happy'|'worried'
  const [activeTopic, setActiveTopic] = useState('about');
  const [nemoText, setNemoText] = useState('');
  const [userTranscript, setUserTranscript] = useState('');
  const [chips, setChips] = useState([]);
  const [selectedChip, setSelectedChip] = useState(null);
  const [readyForReview, setReadyForReview] = useState(false);

  const [typingOpen, setTypingOpen] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);
  const [networkError, setNetworkError] = useState(null);
  const [lastFailedTranscript, setLastFailedTranscript] = useState('');

  const volumeLevel = useSharedValue(0);

  const speakPrompt = useCallback(
    (text, { isWorried = false } = {}) => {
      if (!text) return;
      if (muted) {
        setVoicePhase(isWorried ? 'worried' : 'idle');
        return;
      }
      speakNemoLine(text, {
        localeMode: locale,
        muted,
        onStart: () => setVoicePhase('speaking'),
        onDone: () => setVoicePhase((cur) => (cur === 'speaking' ? (isWorried ? 'worried' : 'idle') : cur)),
        onStopped: () => setVoicePhase((cur) => (cur === 'speaking' ? 'idle' : cur)),
        onError: () => setVoicePhase(isWorried ? 'worried' : 'idle'),
      });
    },
    [locale, muted]
  );

  const sendTurnToServer = useCallback(
    async (transcriptText, { init = false } = {}) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setNetworkError(null);
      setVoicePhase('thinking');
      stopNemoSpeech();

      try {
        const res = await onboardingApi.voiceTurn({
          sessionId: sessionIdRef.current,
          transcript: transcriptText,
          locale,
          init,
        });

        setNemoText(res.assistantText);
        setActiveTopic(res.nextTopic || 'about');
        if (res.financialProfile) {
          setChips(chipsFromFinancialProfile(res.financialProfile, currency));
        }

        if (res.capturedChips?.length > 0) {
          triggerHaptic('success');
        }

        // Sync shared onboarding store cleanly so manual mode / review stay up to date
        hydrateFromServer(user?.name || '').catch(() => {});

        if (res.done) {
          setReadyForReview(true);
        }

        if (res.couldNotUnderstand) {
          triggerHaptic('warning');
          setVoicePhase('worried');
          speakPrompt(res.assistantText, { isWorried: true });
        } else if (res.capturedChips?.length > 0) {
          setVoicePhase('happy');
          speakPrompt(res.assistantText);
        } else {
          speakPrompt(res.assistantText);
        }
      } catch (err) {
        const norm = normalizeApiError(err);
        triggerHaptic('error');
        setVoicePhase('worried');
        setNetworkError(norm.message || 'Could not reach Nemo right now.');
        if (!init && transcriptText) {
          setLastFailedTranscript(transcriptText);
        }
      } finally {
        submittingRef.current = false;
      }
    },
    [currency, hydrateFromServer, locale, speakPrompt, user?.name]
  );

  // Initialize opening voice turn on mount
  useEffect(() => {
    sendTurnToServer('', { init: true });
    return () => {
      stopNemoSpeech();
      abortVoiceRecognition();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop mic & TTS cleanly when app is backgrounded
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        stopNemoSpeech();
        abortVoiceRecognition();
        volumeLevel.value = 0;
        setVoicePhase((cur) => (cur === 'listening' || cur === 'speaking' ? 'idle' : cur));
      }
    });
    return () => sub.remove();
  }, [volumeLevel]);

  // Attach native expo-speech-recognition event listeners safely
  useEffect(() => {
    const mod = getSpeechRecognitionModule();
    if (!mod || typeof mod.addListener !== 'function') return undefined;

    const subs = [
      mod.addListener('start', () => {
        // Barge-in: stop Nemo TTS immediately when user starts speaking
        stopNemoSpeech();
        finalTranscriptRef.current = '';
        setUserTranscript('');
        setVoicePhase('listening');
      }),
      mod.addListener('speechstart', () => {
        stopNemoSpeech();
      }),
      mod.addListener('volumechange', (ev) => {
        const raw = Number(ev?.value ?? -2);
        const normalized = Math.max(0, Math.min(1, (raw + 2) / 12));
        volumeLevel.value = withSpring(normalized, { damping: 14, stiffness: 220 });
      }),
      mod.addListener('result', (ev) => {
        const text = ev?.results?.[0]?.transcript || '';
        if (text) {
          setUserTranscript(text);
          finalTranscriptRef.current = text;
        }
        if (ev?.isFinal && text.trim()) {
          silencePromptCountRef.current = 0;
          const captured = text.trim();
          finalTranscriptRef.current = '';
          sendTurnToServer(captured);
        }
      }),
      mod.addListener('error', (ev) => {
        volumeLevel.value = 0;
        const code = ev?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setPermissionDenied(true);
          setTypingOpen(true);
          setVoicePhase('worried');
          setNemoText('Microphone permission is turned off. Enable it in Settings or type below!');
          return;
        }
        if (code === 'no-speech' || code === 'speech-timeout') {
          silencePromptCountRef.current += 1;
          setVoicePhase('worried');
          if (silencePromptCountRef.current >= 2) {
            setTypingOpen(true);
            const msg = 'No speech came through — you can type your answer below anytime.';
            setNemoText(msg);
            speakPrompt(msg, { isWorried: true });
          } else {
            const msg = 'I did not hear anything — tap the mic and try again.';
            setNemoText(msg);
            speakPrompt(msg, { isWorried: true });
          }
          return;
        }
        if (code !== 'aborted') {
          setVoicePhase('worried');
          showToast.info('Speech hiccup', ev?.message || 'Tap the mic or type your answer.');
        } else {
          setVoicePhase('idle');
        }
      }),
      mod.addListener('end', () => {
        volumeLevel.value = 0;
        const pending = finalTranscriptRef.current.trim();
        if (pending && !submittingRef.current) {
          finalTranscriptRef.current = '';
          sendTurnToServer(pending);
        } else {
          setVoicePhase((cur) => (cur === 'listening' ? 'idle' : cur));
        }
      }),
    ];

    return () => {
      subs.forEach((s) => s?.remove?.());
    };
  }, [sendTurnToServer, speakPrompt, volumeLevel]);

  const handleToggleMic = async () => {
    if (voicePhase === 'listening') {
      stopVoiceRecognition();
      return;
    }

    // Barge-in immediately if Nemo is speaking
    stopNemoSpeech();

    const perms = await requestVoicePermissions();
    if (perms.unavailable) {
      setSpeechUnavailable(true);
      setTypingOpen(true);
      showToast.info(
        'Rebuild dev client for live mic',
        'Use "Type instead" below right now, or rebuild the dev APK to unlock native voice.'
      );
      return;
    }

    if (!perms.granted) {
      setPermissionDenied(true);
      setTypingOpen(true);
      setVoicePhase('worried');
      setNemoText('Microphone permission is needed to hear you. Open Settings or type below!');
      return;
    }

    setPermissionDenied(false);
    const started = startVoiceRecognition(locale);
    if (!started) {
      setTypingOpen(true);
      showToast.error('Could not start microphone', 'You can type your answer below.');
    }
  };

  const handleSendTyped = () => {
    const trimmed = typedText.trim();
    if (!trimmed) return;
    triggerHaptic('tap');
    setUserTranscript(trimmed);
    setTypedText('');
    sendTurnToServer(trimmed);
  };

  const handleSwitchToManual = async () => {
    triggerHaptic('select');
    stopNemoSpeech();
    abortVoiceRecognition();
    await hydrateFromServer(user?.name || '');
    const chapterIdx = TOPIC_TO_CHAPTER[activeTopic] ?? 0;
    goToChapter(Math.min(6, chapterIdx));
    router.replace('/(onboarding)');
  };

  const handleFinishToReview = async () => {
    triggerHaptic('success');
    stopNemoSpeech();
    abortVoiceRecognition();
    await hydrateFromServer(user?.name || '');
    goToChapter('review');
    router.replace('/(onboarding)');
  };

  const handleChipCorrection = async (chip, nextVal) => {
    editSheetRef.current?.dismiss();
    const msg =
      chip.key === 'primaryIncome'
        ? `no, make my monthly income ${nextVal}`
        : chip.key === 'currentSavings'
          ? `no, make my savings ${nextVal}`
          : chip.key.startsWith('exp_')
            ? `no, make ${chip.title} ${nextVal}`
            : chip.key.startsWith('debt_')
              ? `no, make EMI ${nextVal}`
              : nextVal;
    setUserTranscript(msg);
    await sendTurnToServer(msg);
  };

  const handleJumpManualChapter = async (chapterIdx) => {
    editSheetRef.current?.dismiss();
    stopNemoSpeech();
    abortVoiceRecognition();
    await hydrateFromServer(user?.name || '');
    goToChapter(chapterIdx);
    router.replace('/(onboarding)');
  };

  const nemoExpression = useMemo(() => {
    if (voicePhase === 'listening') return 'listening';
    if (voicePhase === 'thinking') return 'thinking';
    if (voicePhase === 'speaking') return 'happy';
    if (voicePhase === 'happy') return 'happy';
    if (voicePhase === 'worried') return 'worried';
    return 'wave';
  }, [voicePhase]);

  const nemoMood =
    voicePhase === 'thinking' ? 'thinking' : voicePhase === 'worried' ? 'worried' : 'idle';

  const chapterIndex = TOPIC_TO_CHAPTER[activeTopic] ?? 0;
  const currentChapterTitle = ONBOARDING_CHAPTERS[chapterIndex]?.title || 'Financial Profile';

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 8,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {/* Top Bar: Switch to Manual, Mute, Language */}
      <View style={styles.topBar}>
        <Pressable
          onPress={handleSwitchToManual}
          hitSlop={8}
          style={[
            styles.pillBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.pill,
            },
          ]}
        >
          <SlidersHorizontal size={14} color={colors.ink} />
          <Text variant="caption" style={{ fontFamily: fonts.bodyBold }}>
            Switch to manual
          </Text>
        </Pressable>

        <View style={styles.topRight}>
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (nextMuted) stopNemoSpeech();
            }}
            hitSlop={8}
            accessibilityLabel={muted ? 'Unmute Nemo voice' : 'Mute Nemo voice'}
            style={[
              styles.iconCircle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {muted ? (
              <VolumeX size={17} color={colors.inkMuted} />
            ) : (
              <Volume2 size={17} color={colors.brandDark} />
            )}
          </Pressable>
        </View>
      </View>

      {/* Topic Progress + Language Switcher */}
      <View style={styles.subTop}>
        <View style={styles.topicBadgeRow}>
          <Badge label={`Chapter ${Math.min(6, chapterIndex + 1)}/6 • ${currentChapterTitle}`} tone="brand" dot />
        </View>

        <View style={styles.langRow}>
          {LOCALE_OPTIONS.map((opt) => {
            const active = locale === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  triggerHaptic('select');
                  setLocale(opt.id);
                }}
                style={[
                  styles.langChip,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.ink : colors.surfaceMuted,
                    borderColor: active ? colors.ink : colors.border,
                  },
                ]}
              >
                <Text
                  variant="caption"
                  style={{
                    fontFamily: fonts.bodyBold,
                    color: active ? colors.white : colors.inkMuted,
                    fontSize: 11,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Scrollable Center Stage */}
      <ScrollView
        contentContainerStyle={styles.centerContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.nemoStage}>
          <Nemo
            expression={nemoExpression}
            mood={nemoMood}
            speaking={voicePhase === 'speaking'}
            size={142}
          />
        </View>

        <VoiceCaptions
          nemoText={nemoText}
          userTranscript={userTranscript}
          isListening={voicePhase === 'listening'}
          isThinking={voicePhase === 'thinking'}
        />

        {permissionDenied ? (
          <Card padding={14} style={{ width: '100%', borderColor: '#F4CE80', backgroundColor: '#FFFDF7' }}>
            <View style={styles.permBanner}>
              <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold, flex: 1 }}>
                Microphone access is blocked. Open Settings to allow mic, or type below.
              </Text>
              <Button
                title="Open Settings"
                size="sm"
                variant="secondary"
                leftIcon={<Settings size={14} color={colors.ink} />}
                onPress={() => Linking.openSettings().catch(() => {})}
              />
            </View>
          </Card>
        ) : null}

        {networkError ? (
          <Card padding={14} style={{ width: '100%', borderColor: '#F5B5B5' }}>
            <View style={styles.permBanner}>
              <Text variant="caption" color={colors.danger} style={{ flex: 1, fontFamily: fonts.bodySemiBold }}>
                {networkError}
              </Text>
              <Button
                title="Retry"
                size="sm"
                leftIcon={<RefreshCw size={13} color={colors.white} />}
                onPress={() =>
                  sendTurnToServer(lastFailedTranscript, { init: !lastFailedTranscript })
                }
              />
            </View>
          </Card>
        ) : null}

        <CapturedChipsTray
          chips={chips}
          onPressChip={(chip) => {
            setSelectedChip(chip);
            editSheetRef.current?.present();
          }}
        />
      </ScrollView>

      {/* Bottom Interactive Controls */}
      <View style={[styles.bottomBar, { borderTopColor: colors.border }]}>
        {typingOpen ? (
          <View style={styles.typeBar}>
            <View
              style={[
                styles.typeInputWrap,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <TextInput
                value={typedText}
                onChangeText={setTypedText}
                placeholder='e.g. "I earn 60k, rent is 15k"'
                placeholderTextColor={colors.inkMuted}
                returnKeyType="send"
                onSubmitEditing={handleSendTyped}
                style={[styles.typeInput, { color: colors.ink, fontFamily: fonts.body }]}
              />
              <Pressable
                onPress={handleSendTyped}
                disabled={!typedText.trim()}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: typedText.trim() ? colors.brand : colors.surfaceMuted,
                  },
                ]}
              >
                <Send size={16} color={typedText.trim() ? colors.white : colors.inkMuted} />
              </Pressable>
            </View>
          </View>
        ) : (
          <VoiceMicVisualiser
            listening={voicePhase === 'listening'}
            disabled={voicePhase === 'thinking' || speechUnavailable}
            volumeLevel={volumeLevel}
            statusLabel={
              speechUnavailable
                ? 'Rebuild dev client for mic • Use Type instead'
                : voicePhase === 'listening'
                  ? 'Listening... tap to send'
                  : voicePhase === 'thinking'
                    ? 'Nemo is thinking...'
                    : voicePhase === 'speaking'
                      ? 'Nemo is speaking (tap mic to interrupt)'
                      : 'Tap mic and speak naturally'
            }
            onPress={handleToggleMic}
          />
        )}

        <View style={styles.footerActions}>
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              if (!typingOpen) stopVoiceRecognition();
              setTypingOpen((v) => !v);
            }}
            hitSlop={8}
            style={[
              styles.footerBtn,
              { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill },
            ]}
          >
            <Keyboard size={15} color={colors.ink} />
            <Text variant="caption" style={{ fontFamily: fonts.bodyBold }}>
              {typingOpen ? 'Use Voice Mic' : 'Type instead'}
            </Text>
          </Pressable>

          {(readyForReview || chips.length >= 2) ? (
            <Button
              title={readyForReview ? 'Review my plan' : 'Finish & Review'}
              size="md"
              rightIcon={<ArrowRight size={16} color={colors.white} />}
              onPress={handleFinishToReview}
            />
          ) : null}
        </View>
      </View>

      <EditCapturedChipSheet
        ref={editSheetRef}
        chip={selectedChip}
        currency={currency}
        onApplyCorrection={handleChipCorrection}
        onJumpToManualChapter={handleJumpManualChapter}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTop: {
    paddingHorizontal: 18,
    gap: 8,
    paddingBottom: 6,
  },
  topicBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  langRow: {
    flexDirection: 'row',
    gap: 6,
  },
  langChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
  },
  centerContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 14,
  },
  nemoStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bottomBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  typeBar: {
    paddingVertical: 6,
  },
  typeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 6,
    height: 48,
    gap: 8,
  },
  typeInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
});
