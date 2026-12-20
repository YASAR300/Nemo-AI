import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDown, History, SquarePen } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlashList } from '@shopify/flash-list';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chatApi, dashboardApi, profileApi, queryKeys } from '@/api';
import { Nemo } from '@/components/nemo';
import { IconButton, SkeletonRow, Text, showToast } from '@/components/ui';
import { ChatComposer, ChatEmptyState, ChatMessageBubble } from '@/features/chat';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import {
  getSpeechRecognitionModule,
  requestVoicePermissions,
  speakNemoLine,
  startVoiceRecognition,
  stopNemoSpeech,
  stopVoiceRecognition,
} from '@/utils/voiceSpeech';

const LIGHT_BLACK = '#22272B';

export default function NemoChatScreen() {
  const { colors, fonts } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const netInfo = useNetInfo();
  const isOffline = netInfo.isConnected === false;

  const listRef = useRef(null);
  const abortRef = useRef(null);
  const handledPromptRef = useRef('');
  const voiceTranscriptRef = useRef('');
  const voiceSubmittedRef = useRef(false);
  const sendRef = useRef(null);
  const contextNoteRef = useRef(null);

  const [activeConversationId, setActiveConversationId] = useState(
    typeof params.conversationId === 'string' ? params.conversationId : null
  );
  const [conversationTitle, setConversationTitle] = useState('Nemo AI');
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [contextNote, setContextNote] = useState(
    typeof params.context === 'string' ? params.context : null
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [toolStatus, setToolStatus] = useState(null);
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingBlocks, setStreamingBlocks] = useState([]);
  const [headerExpression, setHeaderExpression] = useState('happy');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const firstName = useMemo(
    () => String(user?.fullName || user?.name || '').trim().split(/\s+/)[0] || 'there',
    [user]
  );

  const { data: fpData } = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: () => profileApi.getFinancialProfile(),
  });
  const currency = fpData?.personal?.currency || 'INR';

  const { data: dashData } = useQuery({
    queryKey: queryKeys.dashboard.month('current'),
    queryFn: () => dashboardApi.getDashboard(),
  });

  const { isLoading: loadingMessages } = useQuery({
    queryKey: queryKeys.chat.messages(activeConversationId),
    queryFn: async () => {
      const res = await chatApi.getConversationMessages(activeConversationId);
      setMessages(res.messages || []);
      setConversationTitle(res.conversation?.title || 'Nemo AI');
      setHeaderExpression(res.conversation?.lastExpression || 'happy');
      return res;
    },
    enabled: Boolean(activeConversationId) && !isStreaming,
  });

  useEffect(() => {
    contextNoteRef.current = contextNote;
  }, [contextNote]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    const speechMod = getSpeechRecognitionModule();
    const speechSubs =
      speechMod && typeof speechMod.addListener === 'function'
        ? [
            speechMod.addListener('start', () => {
              stopNemoSpeech();
              voiceTranscriptRef.current = '';
              voiceSubmittedRef.current = false;
              setIsListening(true);
              setHeaderExpression('listening');
            }),
            speechMod.addListener('result', (ev) => {
              const text = String(ev?.results?.[0]?.transcript || '');
              if (text) {
                voiceTranscriptRef.current = text;
                setInputText(text);
              }
              if (ev?.isFinal && text.trim() && !voiceSubmittedRef.current) {
                voiceSubmittedRef.current = true;
                setIsListening(false);
                stopVoiceRecognition();
                sendRef.current?.(text.trim(), contextNoteRef.current, { speakReply: true });
              }
            }),
            speechMod.addListener('end', () => {
              setIsListening(false);
              const pending = voiceTranscriptRef.current.trim();
              if (pending && !voiceSubmittedRef.current) {
                voiceSubmittedRef.current = true;
                sendRef.current?.(pending, contextNoteRef.current, { speakReply: true });
              } else {
                setHeaderExpression((cur) => (cur === 'listening' ? 'happy' : cur));
              }
            }),
            speechMod.addListener('error', () => {
              setIsListening(false);
              setHeaderExpression((cur) => (cur === 'listening' ? 'happy' : cur));
            }),
          ]
        : [];

    return () => {
      showSub.remove();
      hideSub.remove();
      speechSubs.forEach((s) => s?.remove?.());
      abortRef.current?.abort();
      stopNemoSpeech();
      stopVoiceRecognition();
    };
  }, []);

  // Sync incoming navigation params (e.g., opening a past thread or starting fresh)
  useEffect(() => {
    if (params.new === '1') {
      abortRef.current?.abort();
      setActiveConversationId(null);
      setMessages([]);
      setConversationTitle('Nemo AI');
      setHeaderExpression('happy');
      setContextNote(null);
    } else if (typeof params.conversationId === 'string' && params.conversationId) {
      setActiveConversationId(params.conversationId);
    }
    if (typeof params.context === 'string' && params.context) {
      setContextNote(params.context);
    }
  }, [params.conversationId, params.context, params.new]);

  const scrollToEnd = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd?.({ animated });
    });
  }, []);

  const handleSendMessage = useCallback(
    async (overrideText, overrideContext = contextNote, options = {}) => {
      const trimmed = String(overrideText ?? inputText).trim();
      if (!trimmed || isStreaming) return;
      if (isOffline) {
        showToast.error('You are offline', 'Reconnect to ask Nemo.');
        return;
      }

      stopNemoSpeech();

      triggerHaptic('selection');
      setInputText('');
      setContextNote(null);
      setIsStreaming(true);
      setHeaderExpression('thinking');
      setToolStatus('Connecting to Nemo...');
      setStreamingContent('');
      setStreamingBlocks([]);

      const tempUserId = `temp-user-${Date.now()}`;
      const optimisticUser = {
        id: tempUserId,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);
      scrollToEnd(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let convId = activeConversationId;
      let streamedTextAccum = '';
      let blocksAccum = [];

      try {
        if (!convId) {
          const created = await chatApi.createConversation({});
          convId = created.id;
          setActiveConversationId(convId);
        }

        await chatApi.streamChatMessage({
          conversationId: convId,
          content: trimmed,
          contextNote: overrideContext || undefined,
          signal: controller.signal,
          onEvent: (eventName, payload) => {
            if (eventName === 'user_message' && payload?.message) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempUserId ? payload.message : m))
              );
            } else if (eventName === 'tool_start') {
              setHeaderExpression('thinking');
              setToolStatus(payload?.label || 'Checking your numbers...');
            } else if (eventName === 'tool_result') {
              setToolStatus(null);
            } else if (eventName === 'token') {
              setToolStatus(null);
              const delta = payload?.delta || '';
              if (delta) {
                streamedTextAccum += delta;
                setStreamingContent(streamedTextAccum);
              }
            } else if (eventName === 'blocks') {
              blocksAccum = payload?.blocks || [];
              setStreamingBlocks(blocksAccum);
            } else if (eventName === 'done' && payload?.message) {
              const finalMsg = payload.message;
              setMessages((prev) => [...prev, finalMsg]);
              setStreamingContent('');
              setStreamingBlocks([]);
              setToolStatus(null);
              setHeaderExpression(finalMsg.expression || 'happy');
              if (payload.conversationTitle) {
                setConversationTitle(payload.conversationTitle);
              }
              triggerHaptic('success');
              queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
              if (options?.speakReply && finalMsg.content) {
                const spokenPreview = String(finalMsg.content)
                  .replace(/[*_`#|>-]/g, ' ')
                  .replace(/\s+/g, ' ')
                  .trim()
                  .slice(0, 320);
                if (spokenPreview) {
                  speakNemoLine(spokenPreview, { localeMode: 'en-IN' });
                }
              }
            } else if (eventName === 'error') {
              throw new Error(payload?.message || 'Nemo could not respond.');
            }
          },
        });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setHeaderExpression('worried');
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: 'assistant',
              isError: true,
              retryPrompt: trimmed,
              retryContext: overrideContext,
              content:
                err?.message ||
                'I lost connection mid-thought. Your data is safe — tap Retry to try again.',
              blocks: blocksAccum,
            },
          ]);
          triggerHaptic('error');
        }
      } finally {
        setIsStreaming(false);
        setToolStatus(null);
        setStreamingContent('');
        setStreamingBlocks([]);
        abortRef.current = null;
        scrollToEnd(true);
      }
    },
    [
      activeConversationId,
      contextNote,
      inputText,
      isOffline,
      isStreaming,
      queryClient,
      scrollToEnd,
    ]
  );

  useEffect(() => {
    sendRef.current = handleSendMessage;
  }, [handleSendMessage]);

  // Auto-send prefilled prompt when launched from Dashboard / Money / Plan entry points
  useEffect(() => {
    const promptStr = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!promptStr) return;
    const promptKey = `${promptStr}::${params.context || ''}`;
    if (handledPromptRef.current === promptKey) return;
    handledPromptRef.current = promptKey;

    setActiveConversationId(null);
    setMessages([]);
    setConversationTitle('Nemo AI');
    handleSendMessage(promptStr, typeof params.context === 'string' ? params.context : null);
  }, [params.prompt, params.context, handleSendMessage]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    stopNemoSpeech();
    triggerHaptic('selection');
    handledPromptRef.current = '';
    setActiveConversationId(null);
    setMessages([]);
    setConversationTitle('Nemo AI');
    setHeaderExpression('happy');
    setContextNote(null);
    setStreamingContent('');
    setStreamingBlocks([]);
    setToolStatus(null);
    setIsStreaming(false);
  };

  const handleToggleVoice = async () => {
    if (isListening) {
      setIsListening(false);
      stopVoiceRecognition();
      const pending = voiceTranscriptRef.current.trim();
      if (pending && !voiceSubmittedRef.current) {
        voiceSubmittedRef.current = true;
        handleSendMessage(pending, contextNote, { speakReply: true });
      } else {
        setHeaderExpression('happy');
      }
      return;
    }

    stopNemoSpeech();
    voiceTranscriptRef.current = '';
    voiceSubmittedRef.current = false;

    const perm = await requestVoicePermissions();
    if (perm.unavailable) {
      showToast.info(
        'Voice mic needs dev build',
        'Type below, or rebuild dev APK if speech module is missing.'
      );
      return;
    }
    if (!perm.granted) {
      showToast.error('Microphone permission needed', 'Allow mic access to talk to Nemo.');
      return;
    }

    const started = startVoiceRecognition('en-IN');
    if (started) {
      setIsListening(true);
      setHeaderExpression('listening');
    } else {
      showToast.info('Voice input unavailable', 'Type your question below instead.');
    }
  };

  const handleRegenerate = (assistantMsg) => {
    const idx = messages.findIndex((m) => m.id === assistantMsg.id);
    if (idx <= 0) return;
    const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
    if (prevUser?.content) {
      handleSendMessage(prevUser.content);
    }
  };

  const displayList = useMemo(() => {
    if (!isStreaming) return messages;
    return [
      ...messages,
      {
        id: '__streaming__',
        role: 'assistant',
        content: streamingContent,
        blocks: streamingBlocks,
        isStreaming: true,
      },
    ];
  }, [isStreaming, messages, streamingBlocks, streamingContent]);

  const latestSuggestions = useMemo(() => {
    if (isStreaming || messages.length === 0) return [];
    const last = messages[messages.length - 1];
    if (last?.role !== 'assistant' || !Array.isArray(last?.suggestions)) return [];
    return last.suggestions;
  }, [isStreaming, messages]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Live companion header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.nemoRing, { backgroundColor: colors.brandSoft }]}>
            <Nemo
              expression={headerExpression}
              size={40}
              speaking={isStreaming}
              interactive
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{ fontFamily: fonts.displaySemiBold, fontSize: 16, color: '#16191D' }}
              numberOfLines={1}
            >
              {conversationTitle || 'Nemo AI'}
            </Text>
            <Text
              style={{ fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.inkMuted }}
              numberOfLines={1}
            >
              {isStreaming
                ? toolStatus || 'Writing response...'
                : isOffline
                  ? 'Offline mode'
                  : 'Grounded in your live numbers'}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <IconButton
            icon={<History size={19} color={LIGHT_BLACK} />}
            accessibilityLabel="Chat history"
            variant="surface"
            size={38}
            onPress={() => {
              triggerHaptic('selection');
              router.push('/chat/history');
            }}
          />
          <IconButton
            icon={<SquarePen size={19} color={LIGHT_BLACK} />}
            accessibilityLabel="New chat"
            variant="surface"
            size={38}
            onPress={handleNewChat}
          />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <View style={{ flex: 1, position: 'relative' }}>
          {loadingMessages && activeConversationId && messages.length === 0 ? (
            <View style={{ padding: 20, gap: 14 }}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : (
            <FlashList
              ref={listRef}
              data={displayList}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => {
                if (isStreaming || displayList.length > 0) scrollToEnd(true);
              }}
              onScroll={(e) => {
                const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
                const distFromBottom =
                  contentSize.height - (contentOffset.y + layoutMeasurement.height);
                setShowScrollBottom(distFromBottom > 140);
              }}
              scrollEventThrottle={100}
              ListEmptyComponent={
                <ChatEmptyState
                  firstName={firstName}
                  insights={dashData?.insights || []}
                  onSelectPrompt={(p) => handleSendMessage(p)}
                />
              }
              renderItem={({ item }) => (
                <ChatMessageBubble
                  message={item}
                  currency={currency}
                  isStreaming={Boolean(item.isStreaming)}
                  toolStatus={item.isStreaming ? toolStatus : null}
                  onSpeak={(text) => speakNemoLine(text)}
                  onRegenerate={handleRegenerate}
                  onRetry={(errMsg) => {
                    setMessages((prev) => prev.filter((m) => m.id !== errMsg.id));
                    if (errMsg.retryPrompt) {
                      handleSendMessage(errMsg.retryPrompt, errMsg.retryContext);
                    }
                  }}
                />
              )}
              ListFooterComponent={
                latestSuggestions.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.suggestionsRow}
                  >
                    {latestSuggestions.map((sug) => (
                      <Pressable
                        key={sug}
                        onPress={() => {
                          triggerHaptic('selection');
                          handleSendMessage(sug);
                        }}
                        style={[
                          styles.sugChip,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: fonts.bodySemiBold,
                            fontSize: 12,
                            color: LIGHT_BLACK,
                          }}
                        >
                          {sug}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null
              }
            />
          )}

          {showScrollBottom ? (
            <Pressable
              onPress={() => scrollToEnd(true)}
              accessibilityLabel="Scroll to bottom"
              style={[
                styles.scrollBottomBtn,
                { backgroundColor: LIGHT_BLACK, borderColor: colors.border },
              ]}
            >
              <ArrowDown size={16} color="#FFFFFF" />
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.composerDock,
            {
              paddingBottom: keyboardOpen ? 4 : FLOATING_TAB_BAR_CLEARANCE - 16,
              backgroundColor: colors.background,
            },
          ]}
        >
          <ChatComposer
            value={inputText}
            onChangeText={setInputText}
            onSend={() => handleSendMessage()}
            onStop={() => abortRef.current?.abort()}
            onToggleVoice={handleToggleVoice}
            isListening={isListening}
            isStreaming={isStreaming}
            isOffline={isOffline}
            contextNote={contextNote}
            onClearContext={() => setContextNote(null)}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nemoRing: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 22,
  },
  suggestionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 8,
  },
  sugChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  scrollBottomBtn: {
    position: 'absolute',
    right: 18,
    bottom: 12,
    width: 38,
    height: 38,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    elevation: 4,
  },
  composerDock: {
    paddingHorizontal: 14,
  },
});
