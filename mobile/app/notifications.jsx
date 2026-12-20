import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCheck,
  FileCheck2,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notificationApi, queryKeys } from '@/api';
import { Nemo, NemoEmptyState } from '@/components/nemo';
import { Badge, Card, IconButton, SkeletonRow, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { resolveNotificationRoute } from '@/utils/notifications';

const LIGHT_BLACK = '#22272B';

function groupNotifications(items = []) {
  const groups = { Today: [], Yesterday: [], Earlier: [] };
  for (const item of items) {
    const dt = new Date(item.createdAt);
    if (Number.isNaN(dt.getTime())) groups.Earlier.push(item);
    else if (isToday(dt)) groups.Today.push(item);
    else if (isYesterday(dt)) groups.Yesterday.push(item);
    else groups.Earlier.push(item);
  }
  return Object.entries(groups).filter(([, list]) => list.length > 0);
}

function getTypeStyle(type, colors) {
  switch (type) {
    case 'budget_alert':
      return { Icon: AlertTriangle, bg: '#FEF4E6', fg: colors.warning };
    case 'statement_ready':
      return { Icon: FileCheck2, bg: colors.brandSoft, fg: colors.brandDark };
    case 'goal_milestone':
    case 'goal_reminder':
      return { Icon: Target, bg: '#EFFAF3', fg: colors.success };
    case 'payday_checkin':
      return { Icon: Wallet, bg: '#EFFAF3', fg: colors.success };
    case 'weekly_recap':
    case 'weekly_digest':
    case 'monthly_summary':
      return { Icon: Sparkles, bg: colors.brandSoft, fg: colors.brandDark };
    case 'monthly_budget_reminder':
    case 'daily_checkin':
    case 'bill_reminder':
      return { Icon: CalendarClock, bg: colors.surfaceMuted, fg: colors.ink };
    default:
      return { Icon: Bell, bg: colors.surfaceMuted, fg: colors.ink };
  }
}

export default function NotificationsScreen() {
  const { colors, fonts, radius } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    data: notifData,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.notifications.list,
    queryFn: () => notificationApi.list(60),
  });

  const { data: recap, isLoading: loadingRecap } = useQuery({
    queryKey: queryKeys.insights.weeklyRecap,
    queryFn: () => notificationApi.getWeeklyRecap(),
  });

  const markReadMutation = useMutation({
    mutationFn: (id) => notificationApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      triggerHaptic('success');
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      showToast.success('All caught up');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => notificationApi.remove(id),
    onSuccess: () => {
      triggerHaptic('tap');
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });

  const items = notifData?.items || [];
  const unreadCount = Number(notifData?.unreadCount || 0);
  const grouped = useMemo(() => groupNotifications(items), [items]);

  const handleOpenItem = (item) => {
    triggerHaptic('select');
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    const target = resolveNotificationRoute(item.data || {});
    if (target.pathname !== '/notifications') {
      router.push(target);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <IconButton
          icon={<ArrowLeft size={20} color={colors.ink} />}
          accessibilityLabel="Back"
          variant="surface"
          size={38}
          onPress={() => router.back()}
        />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink }}>
            Notifications
          </Text>
          {unreadCount > 0 ? <Badge label={`${unreadCount} new`} tone="brand" dot /> : null}
        </View>
        {unreadCount > 0 ? (
          <IconButton
            icon={<CheckCheck size={19} color={colors.ink} />}
            accessibilityLabel="Mark all read"
            variant="surface"
            size={38}
            onPress={() => markAllMutation.mutate()}
          />
        ) : null}
        <IconButton
          icon={<Settings size={19} color={colors.ink} />}
          accessibilityLabel="Notification preferences"
          variant="surface"
          size={38}
          onPress={() => router.push('/settings/notifications')}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isLoading}
            onRefresh={() => refetch()}
            tintColor={colors.brand}
          />
        }
      >
        {/* Weekly Nemo Recap */}
        <Card
          variant="solid"
          elevation="sm"
          padding={16}
          style={{ borderColor: colors.border, marginBottom: 16 }}
        >
          <View style={styles.recapTop}>
            <View style={[styles.recapAvatar, { backgroundColor: colors.brandSoft }]}>
              <Nemo expression="happy" size={38} interactive={false} />
            </View>
            <View style={{ flex: 1 }}>
              <Badge label="Weekly Nemo Recap" tone="brand" />
              <Text
                style={{
                  fontFamily: fonts.displaySemiBold,
                  fontSize: 15,
                  color: colors.ink,
                  marginTop: 4,
                }}
              >
                {loadingRecap ? 'Crunching your week...' : recap?.headline || 'Your 7-day snapshot'}
              </Text>
            </View>
          </View>

          {loadingRecap ? (
            <SkeletonRow style={{ marginTop: 10 }} />
          ) : recap ? (
            <>
              <Text variant="bodySmall" color={colors.inkMuted} style={{ marginTop: 8, lineHeight: 20 }}>
                {recap.narrative}
              </Text>
              <View style={styles.recapStatsRow}>
                <View style={[styles.recapPill, { backgroundColor: colors.surfaceMuted }]}>
                  <Text variant="caption" color={colors.inkMuted}>
                    7d spend
                  </Text>
                  <Text tabular style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink }}>
                    {formatCurrency(recap.metrics?.weekSpent || 0, { currency: recap.currency })}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/nemo',
                      params: {
                        prompt: `Break down my weekly recap (${recap.periodStart} to ${recap.periodEnd})`,
                        context: recap.narrative,
                      },
                    })
                  }
                  style={[styles.askBtn, { backgroundColor: LIGHT_BLACK }]}
                >
                  <Sparkles size={13} color="#FFFFFF" />
                  <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' }}>
                    Ask Nemo
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </Card>

        {isLoading ? (
          <View style={{ gap: 12 }}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : grouped.length === 0 ? (
          <NemoEmptyState
            expression="happy"
            title="All caught up!"
            description="No alerts right now. Budget warnings, paydays, and weekly recaps will show up here."
          />
        ) : (
          grouped.map(([groupTitle, list]) => (
            <View key={groupTitle} style={{ marginBottom: 16 }}>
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
                {groupTitle}
              </Text>

              <View style={{ gap: 10 }}>
                {list.map((item) => {
                  const visual = getTypeStyle(item.type, colors);
                  const ItemIcon = visual.Icon;
                  const ago = item.createdAt
                    ? formatDistanceToNowStrict(new Date(item.createdAt), { addSuffix: true })
                    : '';

                  return (
                    <Swipeable
                      key={item.id}
                      renderRightActions={() => (
                        <Pressable
                          onPress={() => deleteMutation.mutate(item.id)}
                          style={[
                            styles.swipeDelete,
                            { backgroundColor: colors.danger, borderRadius: radius.lg },
                          ]}
                        >
                          <Trash2 size={18} color="#FFFFFF" />
                          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: '#FFFFFF' }}>
                            Remove
                          </Text>
                        </Pressable>
                      )}
                    >
                      <Pressable onPress={() => handleOpenItem(item)}>
                        <Card
                          variant="solid"
                          elevation="sm"
                          padding={14}
                          style={{
                            borderColor: item.isRead ? colors.border : colors.brand,
                            backgroundColor: item.isRead ? colors.surface : colors.brandSoft + '55',
                          }}
                        >
                          <View style={styles.itemRow}>
                            <View style={[styles.iconBox, { backgroundColor: visual.bg }]}>
                              <ItemIcon size={18} color={visual.fg} />
                            </View>
                            <View style={{ flex: 1, gap: 3 }}>
                              <View style={styles.itemTitleRow}>
                                <Text
                                  style={{
                                    fontFamily: fonts.displaySemiBold,
                                    fontSize: 14,
                                    color: colors.ink,
                                    flex: 1,
                                  }}
                                  numberOfLines={1}
                                >
                                  {item.title}
                                </Text>
                                {!item.isRead ? (
                                  <View style={[styles.unreadDot, { backgroundColor: colors.brand }]} />
                                ) : null}
                              </View>
                              <Text variant="caption" color={colors.inkMuted} numberOfLines={2}>
                                {item.body}
                              </Text>
                              <Text variant="caption" color={colors.inkMuted} style={{ fontSize: 11, marginTop: 2 }}>
                                {ago}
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
    gap: 10,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  recapTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recapAvatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recapStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  recapPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  askBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  swipeDelete: {
    width: 80,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
