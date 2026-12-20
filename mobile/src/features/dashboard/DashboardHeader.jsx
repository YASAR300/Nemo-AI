import { Bell, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Late-night check-in';
}

function formatMonthPill(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  return `${SHORT_MONTHS[m - 1]} ${y}`;
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Top greeting header with animated month switcher and notification bell badge.
 */
export const DashboardHeader = memo(function DashboardHeader({
  firstName,
  month,
  onChangeMonth,
  unreadCount = 0,
  onPressBell,
}) {
  const { colors, fonts, shadows } = useTheme();
  const greeting = useMemo(() => getGreeting(), []);

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const isAtCurrentOrFuture = month >= currentMonthKey;

  return (
    <View style={styles.container}>
      <View style={styles.leftCol}>
        <Text variant="caption" color={colors.inkMuted} style={{ fontFamily: fonts.bodyMedium }}>
          {greeting}
        </Text>
        <Text variant="h1" numberOfLines={1} style={{ marginTop: 1 }}>
          {firstName && firstName !== 'there' ? `Hey, ${firstName}` : 'Your Money'}
        </Text>
      </View>

      <View style={styles.rightRow}>
        <View
          style={[
            styles.monthPill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              ...shadows.sm,
            },
          ]}
        >
          <Pressable
            onPress={() => {
              triggerHaptic('select');
              onChangeMonth(shiftMonth(month, -1));
            }}
            hitSlop={8}
            accessibilityLabel="Previous month"
            style={styles.chevronBtn}
          >
            <ChevronLeft size={16} color={colors.ink} />
          </Pressable>

          <Animated.View
            key={month}
            entering={FadeIn.duration(180)}
            style={styles.monthLabelWrap}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: fonts.bodyBold,
                fontSize: 12.5,
                color: colors.ink,
              }}
            >
              {formatMonthPill(month)}
            </Text>
          </Animated.View>

          <Pressable
            onPress={() => {
              if (isAtCurrentOrFuture) return;
              triggerHaptic('select');
              onChangeMonth(shiftMonth(month, 1));
            }}
            disabled={isAtCurrentOrFuture}
            hitSlop={8}
            accessibilityLabel="Next month"
            style={[styles.chevronBtn, isAtCurrentOrFuture && { opacity: 0.3 }]}
          >
            <ChevronRight size={16} color={colors.ink} />
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onPressBell?.();
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          style={[
            styles.bellBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              ...shadows.sm,
            },
          ]}
        >
          <Bell size={19} color={colors.ink} strokeWidth={2} />
          {unreadCount > 0 ? (
            <View style={[styles.badgeDot, { backgroundColor: colors.danger, borderColor: colors.surface }]}>
              <Text
                style={{
                  fontFamily: fonts.bodyBold,
                  fontSize: 9,
                  color: colors.white,
                  lineHeight: 11,
                }}
              >
                {unreadCount > 9 ? '9+' : String(unreadCount)}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  chevronBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabelWrap: {
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
