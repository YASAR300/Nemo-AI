import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowLeft, MessageSquarePlus, Search, Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chatApi, queryKeys } from '@/api';
import { NemoEmptyState } from '@/components/nemo';
import { NEMO_ASSETS } from '@/components/nemo/nemoAssets';
import { Button, Card, IconButton, Sheet, SkeletonRow, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

function groupByDay(items = []) {
  const groups = { Today: [], Yesterday: [], Earlier: [] };
  for (const item of items) {
    const dt = new Date(item.lastMessageAt || item.createdAt);
    if (Number.isNaN(dt.getTime())) {
      groups.Earlier.push(item);
    } else if (isToday(dt)) {
      groups.Today.push(item);
    } else if (isYesterday(dt)) {
      groups.Yesterday.push(item);
    } else {
      groups.Earlier.push(item);
    }
  }
  return Object.entries(groups).filter(([, list]) => list.length > 0);
}

export default function ChatHistoryScreen() {
  const { colors, fonts, radius } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearSheetRef = useRef(null);
  const undoTimerRef = useRef(null);

  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: queryKeys.chat.conversations(search),
    queryFn: () => chatApi.listConversations(search),
  });

  const visibleItems = useMemo(
    () =>
      pendingDelete
        ? conversations.filter((c) => c.id !== pendingDelete.id)
        : conversations,
    [conversations, pendingDelete]
  );

  const grouped = useMemo(() => groupByDay(visibleItems), [visibleItems]);

  const deleteAllMutation = useMutation({
    mutationFn: () => chatApi.deleteAllConversations(),
    onSuccess: async () => {
      triggerHaptic('success');
      clearSheetRef.current?.dismiss();
      await queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
      showToast.success('Chat history cleared');
    },
    onError: () => {
      showToast.error('Could not clear history');
    },
  });

  const scheduleDelete = (conv) => {
    triggerHaptic('light');
    if (undoTimerRef.current && pendingDelete) {
      clearTimeout(undoTimerRef.current);
      chatApi.deleteConversation(pendingDelete.id).catch(() => {});
    }
    setPendingDelete(conv);
    undoTimerRef.current = setTimeout(async () => {
      undoTimerRef.current = null;
      try {
        await chatApi.deleteConversation(conv.id);
        setPendingDelete(null);
        queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
      } catch {
        setPendingDelete(null);
        showToast.error('Could not delete chat');
      }
    }, 3600);
  };

  const undoDelete = () => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    triggerHaptic('selection');
    setPendingDelete(null);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      {/* Top bar */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <IconButton
          icon={<ArrowLeft size={20} color={LIGHT_BLACK} />}
          accessibilityLabel="Back to chat"
          variant="surface"
          size={38}
          onPress={() => router.back()}
        />
        <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 18, color: '#16191D', flex: 1 }}>
          Chat history
        </Text>
        {visibleItems.length > 0 ? (
          <Pressable
            onPress={() => clearSheetRef.current?.present()}
            style={styles.clearBtn}
            accessibilityLabel="Delete all conversations"
          >
            <Trash2 size={16} color={colors.danger} />
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.danger }}>
              Delete all
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill },
          ]}
        >
          <Search size={17} color={colors.inkMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search conversations or amounts..."
            placeholderTextColor={colors.inkMuted}
            style={[styles.searchInput, { fontFamily: fonts.body, color: '#16191D' }]}
            returnKeyType="search"
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={{ gap: 12 }}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : grouped.length === 0 ? (
          <NemoEmptyState
            expression="happy"
            title="No conversations yet"
            description={
              search.trim()
                ? 'No past chats matched that search.'
                : 'Start asking Nemo about your paychecks, budgets, or savings goals.'
            }
          />
        ) : (
          grouped.map(([sectionTitle, list]) => (
            <View key={sectionTitle} style={styles.sectionBlock}>
              <Text
                style={{
                  fontFamily: fonts.bodySemiBold,
                  fontSize: 12,
                  color: colors.inkMuted,
                  textTransform: 'uppercase',
                  letterSpacing: 0.6,
                  marginBottom: 8,
                }}
              >
                {sectionTitle}
              </Text>

              <View style={{ gap: 10 }}>
                {list.map((conv) => {
                  const thumb = NEMO_ASSETS[conv.lastExpression] || NEMO_ASSETS.happy;
                  const timeLabel = conv.lastMessageAt
                    ? formatDistanceToNowStrict(new Date(conv.lastMessageAt), { addSuffix: true })
                    : '';

                  return (
                    <Swipeable
                      key={conv.id}
                      renderRightActions={() => (
                        <Pressable
                          onPress={() => scheduleDelete(conv)}
                          style={[styles.swipeDelete, { backgroundColor: colors.danger, borderRadius: radius.lg }]}
                        >
                          <Trash2 size={18} color="#FFFFFF" />
                          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' }}>
                            Delete
                          </Text>
                        </Pressable>
                      )}
                    >
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          router.replace({
                            pathname: '/(tabs)/nemo',
                            params: { conversationId: conv.id },
                          });
                        }}
                      >
                        <Card variant="solid" elevation="sm" padding={14} style={{ borderColor: colors.border }}>
                          <View style={styles.cardRow}>
                            <View style={[styles.avatarBox, { backgroundColor: colors.brandSoft }]}>
                              <Image source={thumb} style={styles.avatarImg} contentFit="contain" />
                            </View>
                            <View style={{ flex: 1, gap: 3 }}>
                              <View style={styles.cardTitleRow}>
                                <Text
                                  style={{ fontFamily: fonts.displaySemiBold, fontSize: 14.5, color: '#16191D', flex: 1 }}
                                  numberOfLines={1}
                                >
                                  {conv.title || 'New chat'}
                                </Text>
                                <Text variant="caption" color={colors.inkMuted}>
                                  {timeLabel}
                                </Text>
                              </View>
                              <Text
                                variant="caption"
                                color={colors.inkMuted}
                                numberOfLines={2}
                              >
                                {conv.lastMessagePreview || 'Tap to continue conversation'}
                              </Text>
                            </View>
                          </View>
                        </Card>
                      </Pressable>
                    </Swipeable>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Undo delete banner */}
      {pendingDelete ? (
        <View style={[styles.undoBanner, { backgroundColor: LIGHT_BLACK }]}>
          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: '#FFFFFF', flex: 1 }} numberOfLines={1}>
            Deleted "{pendingDelete.title || 'chat'}"
          </Text>
          <Pressable onPress={undoDelete} hitSlop={8}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#78E0B1' }}>
              Undo
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Floating New Chat button */}
      <View style={styles.fabDock}>
        <Button
          title="New chat"
          size="lg"
          leftIcon={<MessageSquarePlus size={18} color="#FFFFFF" />}
          onPress={() => {
            triggerHaptic('medium');
            router.replace({ pathname: '/(tabs)/nemo', params: { new: '1' } });
          }}
        />
      </View>

      <Sheet
        ref={clearSheetRef}
        snapPoints={['36%']}
        title="Delete all conversations?"
        subtitle="This removes your saved chat threads from Nemo AI. Your financial data and budgets remain untouched."
      >
        <View style={{ gap: 10 }}>
          <Button
            title="Yes, delete all chats"
            variant="danger"
            size="lg"
            fullWidth
            loading={deleteAllMutation.isPending}
            onPress={() => deleteAllMutation.mutate()}
          />
          <Button
            title="Cancel"
            variant="ghost"
            size="md"
            fullWidth
            onPress={() => clearSheetRef.current?.dismiss()}
          />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 110,
    gap: 18,
  },
  sectionBlock: {
    marginBottom: 4,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 34,
    height: 34,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  swipeDelete: {
    width: 82,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  undoBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 84,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fabDock: {
    position: 'absolute',
    right: 18,
    bottom: 20,
  },
});
