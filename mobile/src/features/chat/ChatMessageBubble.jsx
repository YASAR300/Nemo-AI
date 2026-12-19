import { Copy, RotateCcw, Share2, Sparkles, Volume2 } from 'lucide-react-native';
import { memo, useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Badge, Button, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { ChatRichBlocks } from './ChatRichBlocks';

const LIGHT_BLACK = '#22272B';

/**
 * Chat message bubble supporting user bubbles, Nemo markdown responses,
 * streaming tool-status chips, inline rich financial blocks, retry recovery,
 * and long-press actions (Copy, Read aloud, Regenerate).
 */
export const ChatMessageBubble = memo(function ChatMessageBubble({
  message,
  currency = 'INR',
  isStreaming = false,
  toolStatus = null,
  onRegenerate,
  onRetry,
  onSpeak,
}) {
  const { colors, fonts, radius } = useTheme();
  const [actionsOpen, setActionsOpen] = useState(false);

  const isUser = message?.role === 'user';
  const isError = Boolean(message?.isError);

  const markdownStyles = useMemo(
    () => ({
      body: {
        fontFamily: fonts.body,
        fontSize: 14.5,
        lineHeight: 21,
        color: '#16191D',
      },
      strong: {
        fontFamily: fonts.bodyBold,
        color: '#16191D',
      },
      em: {
        fontStyle: 'italic',
        color: colors.inkMuted,
      },
      bullet_list: {
        marginTop: 4,
        marginBottom: 4,
      },
      ordered_list: {
        marginTop: 4,
        marginBottom: 4,
      },
      list_item: {
        marginBottom: 4,
      },
      paragraph: {
        marginTop: 0,
        marginBottom: 8,
      },
      heading3: {
        fontFamily: fonts.displaySemiBold,
        fontSize: 15,
        color: '#16191D',
        marginTop: 6,
        marginBottom: 4,
      },
      code_inline: {
        backgroundColor: colors.surfaceMuted,
        color: '#16191D',
        paddingHorizontal: 5,
        borderRadius: 6,
        fontSize: 13,
      },
    }),
    [colors.inkMuted, colors.surfaceMuted, fonts]
  );

  const handleCopyOrShare = async () => {
    try {
      triggerHaptic('selection');
      await Share.share({ message: String(message?.content || '') });
      setActionsOpen(false);
    } catch {
      showToast.error('Share unavailable');
    }
  };

  if (isUser) {
    return (
      <Animated.View entering={FadeInUp.duration(180)} style={styles.userRow}>
        <Pressable
          onLongPress={() => {
            triggerHaptic('selection');
            setActionsOpen((prev) => !prev);
          }}
          style={[
            styles.userBubble,
            {
              backgroundColor: LIGHT_BLACK,
              borderRadius: radius.lg,
              borderBottomRightRadius: 6,
            },
          ]}
        >
          <Text style={{ fontFamily: fonts.body, fontSize: 14.5, lineHeight: 20.5, color: '#FFFFFF' }}>
            {message.content}
          </Text>
        </Pressable>
        {actionsOpen ? (
          <View style={styles.userActionsRow}>
            <Pressable onPress={handleCopyOrShare} style={styles.miniActionPill}>
              <Copy size={12} color={colors.inkMuted} />
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.inkMuted }}>
                Copy / Share
              </Text>
            </Pressable>
          </View>
        ) : null}
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInUp.duration(200)} style={styles.assistantRow}>
      {/* Active live SQL tool pill while streaming */}
      {toolStatus ? (
        <View
          style={[
            styles.toolStatusPill,
            { backgroundColor: colors.brandSoft, borderColor: '#BDE8CE' },
          ]}
        >
          <Sparkles size={12} color={colors.brandDark} />
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.brandDark }}>
            {toolStatus}
          </Text>
        </View>
      ) : null}

      <Pressable
        onLongPress={() => {
          if (isStreaming || isError) return;
          triggerHaptic('selection');
          setActionsOpen((prev) => !prev);
        }}
        delayLongPress={260}
        style={[
          styles.assistantBubble,
          {
            backgroundColor: isError ? '#FDF2F2' : colors.surface,
            borderColor: isError ? '#F6C2C1' : colors.border,
            borderRadius: radius.lg,
            borderBottomLeftRadius: 6,
          },
        ]}
      >
        {message?.content ? (
          <Markdown style={markdownStyles}>{message.content}</Markdown>
        ) : isStreaming ? (
          <View style={styles.typingRow}>
            <View style={[styles.dot, { backgroundColor: colors.brand }]} />
            <View style={[styles.dot, { backgroundColor: colors.brand, opacity: 0.7 }]} />
            <View style={[styles.dot, { backgroundColor: colors.brand, opacity: 0.45 }]} />
            <Text variant="caption" color={colors.inkMuted} style={{ marginLeft: 4 }}>
              Nemo is thinking...
            </Text>
          </View>
        ) : null}

        {isStreaming && message?.content ? (
          <Badge label="Live" tone="brand" dot style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        ) : null}

        {isError ? (
          <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
            <Button
              title="Retry"
              size="sm"
              variant="secondary"
              leftIcon={<RotateCcw size={14} color={LIGHT_BLACK} />}
              onPress={() => onRetry?.(message)}
            />
          </View>
        ) : null}
      </Pressable>

      {/* Rich inline blocks (charts, budgets, goals, affordability) */}
      <ChatRichBlocks blocks={message?.blocks} currency={currency} />

      {/* Long-press quick action tray */}
      {actionsOpen && !isStreaming && !isError ? (
        <View style={styles.actionBar}>
          <Pressable
            onPress={handleCopyOrShare}
            style={[styles.actionChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Share2 size={13} color={LIGHT_BLACK} />
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: LIGHT_BLACK }}>
              Copy / Share
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setActionsOpen(false);
              onSpeak?.(message.content);
            }}
            style={[styles.actionChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Volume2 size={13} color={LIGHT_BLACK} />
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: LIGHT_BLACK }}>
              Read aloud
            </Text>
          </Pressable>

          {onRegenerate ? (
            <Pressable
              onPress={() => {
                setActionsOpen(false);
                onRegenerate?.(message);
              }}
              style={[styles.actionChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <RotateCcw size={13} color={LIGHT_BLACK} />
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: LIGHT_BLACK }}>
                Regenerate
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  userRow: {
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  userBubble: {
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  miniActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  assistantRow: {
    alignItems: 'stretch',
    marginBottom: 14,
    maxWidth: '94%',
  },
  toolStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    marginBottom: 6,
  },
  assistantBubble: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
    borderWidth: 1,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingBottom: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  actionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
});
