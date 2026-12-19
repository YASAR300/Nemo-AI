import { ArrowUp, Mic, MicOff, Square, X } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

/**
 * Floating-bar-aware message composer with voice input trigger, streaming stop control,
 * optional context banner, and offline state handling.
 */
export const ChatComposer = memo(function ChatComposer({
  value,
  onChangeText,
  onSend,
  onStop,
  onToggleVoice,
  isListening = false,
  isStreaming = false,
  isOffline = false,
  contextNote = null,
  onClearContext,
}) {
  const { colors, fonts, radius } = useTheme();
  const canSend = Boolean(String(value || '').trim()) && !isOffline && !isStreaming;

  return (
    <View style={[styles.outer, { backgroundColor: colors.background }]}>
      {contextNote ? (
        <View
          style={[
            styles.contextChip,
            { backgroundColor: colors.brandSoft, borderColor: '#BDE8CE' },
          ]}
        >
          <Text
            style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.brandDark, flex: 1 }}
            numberOfLines={1}
          >
            Context: {contextNote}
          </Text>
          <Pressable
            onPress={onClearContext}
            hitSlop={8}
            accessibilityLabel="Clear context note"
          >
            <X size={14} color={colors.brandDark} />
          </Pressable>
        </View>
      ) : null}

      <View
        style={[
          styles.inputShell,
          {
            backgroundColor: colors.surface,
            borderColor: isListening ? colors.brand : colors.border,
            borderRadius: radius.xl,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            triggerHaptic('selection');
            onToggleVoice?.();
          }}
          disabled={isStreaming || isOffline}
          accessibilityLabel={isListening ? 'Stop voice input' : 'Start voice input'}
          style={[
            styles.roundBtn,
            {
              backgroundColor: isListening ? colors.danger : colors.surfaceMuted,
            },
          ]}
        >
          {isListening ? (
            <MicOff size={18} color="#FFFFFF" />
          ) : (
            <Mic size={18} color={LIGHT_BLACK} />
          )}
        </Pressable>

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={
            isOffline
              ? 'Offline — reconnect to chat with Nemo'
              : isListening
                ? 'Listening to you...'
                : 'Ask Nemo about your money...'
          }
          placeholderTextColor={colors.inkMuted}
          multiline
          maxLength={1200}
          editable={!isOffline}
          style={[
            styles.textInput,
            {
              fontFamily: fonts.body,
              color: '#16191D',
            },
          ]}
          returnKeyType="default"
        />

        {isStreaming ? (
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              onStop?.();
            }}
            accessibilityLabel="Stop generating"
            style={[styles.sendBtn, { backgroundColor: colors.danger }]}
          >
            <Square size={14} color="#FFFFFF" fill="#FFFFFF" />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              if (!canSend) return;
              triggerHaptic('medium');
              onSend?.();
            }}
            disabled={!canSend}
            accessibilityLabel="Send message"
            style={[
              styles.sendBtn,
              {
                backgroundColor: canSend ? LIGHT_BLACK : colors.surfaceMuted,
              },
            ]}
          >
            <ArrowUp size={18} color={canSend ? '#FFFFFF' : colors.inkMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    paddingTop: 6,
    paddingBottom: 6,
    gap: 6,
  },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1,
    gap: 8,
  },
  roundBtn: {
    width: 38,
    height: 38,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 110,
    minHeight: 38,
    paddingTop: 8,
    paddingBottom: 8,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
