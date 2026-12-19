import { StyleSheet, View } from 'react-native';
import { Card, Skeleton, SkeletonRow } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Full-screen shimmer skeleton matching every section of the Dashboard.
 */
export function DashboardSkeleton() {
  const { spacing } = useTheme();

  return (
    <View style={{ gap: spacing.base }}>
      {/* Header row */}
      <View style={styles.headerRow}>
        <View style={{ gap: 6 }}>
          <Skeleton width={160} height={24} borderRadius={8} />
          <Skeleton width={115} height={14} borderRadius={6} />
        </View>
        <View style={styles.rowGap}>
          <Skeleton width={104} height={36} borderRadius={999} />
          <Skeleton width={40} height={40} borderRadius={20} />
        </View>
      </View>

      {/* Nemo insight banner */}
      <Card variant="solid" elevation="sm" padding={14}>
        <View style={styles.rowGap}>
          <Skeleton width={56} height={56} borderRadius={28} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="72%" height={14} borderRadius={6} />
            <Skeleton width="95%" height={12} borderRadius={6} />
            <Skeleton width="52%" height={12} borderRadius={6} />
          </View>
        </View>
      </Card>

      {/* Safe to spend hero */}
      <Skeleton width="100%" height={184} borderRadius={24} />

      {/* Stat trio */}
      <View style={styles.trioRow}>
        <Skeleton width="31.5%" height={98} borderRadius={18} />
        <Skeleton width="31.5%" height={98} borderRadius={18} />
        <Skeleton width="31.5%" height={98} borderRadius={18} />
      </View>

      {/* Donut card */}
      <Card variant="solid" elevation="sm" padding={18}>
        <Skeleton width={150} height={18} borderRadius={6} />
        <View style={{ alignItems: 'center', marginVertical: 18 }}>
          <Skeleton width={176} height={176} borderRadius={88} />
        </View>
        <SkeletonRow />
        <SkeletonRow style={{ marginTop: 10 }} />
      </Card>

      {/* Budget & Trend */}
      <Skeleton width="100%" height={138} borderRadius={20} />
      <Skeleton width="100%" height={190} borderRadius={20} />
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
