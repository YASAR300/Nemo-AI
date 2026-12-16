import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, Sparkles } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';
import { fetchHealth, normalizeApiError } from '@/api/client';
import { ErrorState } from '@/components/feedback/ErrorState';
import { NemoAvatar } from '@/components/nemo/NemoAvatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { fonts, getTheme, radius, spacing } from '@/theme/tokens';
import { hapticLight, hapticSuccess } from '@/utils/haptics';

export default function HomePlaceholderScreen() {
  const colorScheme = useColorScheme();
  const theme = getTheme(colorScheme);

  const healthQuery = useQuery({
    queryKey: ['server-health'],
    queryFn: fetchHealth,
  });

  const handleSayHi = () => {
    hapticSuccess();
    toast.success('Nemo is ready', {
      description: 'Foundation verified: Expo Router, fonts, Reanimated, and API client.',
    });
  };

  const handleRefreshHealth = () => {
    hapticLight();
    healthQuery.refetch();
  };

  const apiError = healthQuery.error ? normalizeApiError(healthQuery.error) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
            <Sparkles size={14} color={theme.primaryDeep} />
            <Text style={[styles.badgeText, { color: theme.primaryDeep }]}>
              Nemo Companion • Step 1
            </Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Meet Nemo</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Your calm, clear paycheck companion. Know what is safe to spend before you spend it.
          </Text>
        </View>

        <LinearGradient
          colors={
            colorScheme === 'dark'
              ? ['#0F2929', '#111827']
              : ['#CCFBF1', '#F0FDFA']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroCard, { borderColor: theme.border }]}
        >
          <NemoAvatar expression="wave" size={108} />
          <Text style={[styles.heroHeadline, { color: theme.text }]}>
            Safe to spend preview
          </Text>
          <Text style={[styles.heroAmount, { color: theme.primaryDeep }]}>
            ₹24,850
          </Text>
          <Text style={[styles.heroCaption, { color: theme.textMuted }]}>
            Placeholder telemetry — onboarding & live cashflow arrive in upcoming steps.
          </Text>
          <Pressable
            onPress={handleSayHi}
            style={({ pressed }) => [
              styles.ctaButton,
              { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={styles.ctaText}>Wave back to Nemo</Text>
          </Pressable>
        </LinearGradient>

        <View style={[styles.statusCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.statusHeader}>
            <Text style={[styles.statusTitle, { color: theme.text }]}>API Connection</Text>
            <Pressable onPress={handleRefreshHealth} hitSlop={8}>
              <Text style={[styles.refreshText, { color: theme.primary }]}>Refresh</Text>
            </Pressable>
          </View>

          {healthQuery.isPending ? (
            <View style={styles.skeletonGroup}>
              <Skeleton width="65%" height={18} />
              <Skeleton width="45%" height={14} />
            </View>
          ) : apiError ? (
            <ErrorState
              title="Server offline"
              message={`${apiError.message} (${process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000'})`}
              onRetry={handleRefreshHealth}
            />
          ) : (
            <View style={styles.healthRow}>
              <CheckCircle2 size={20} color={theme.success} />
              <View style={styles.healthMeta}>
                <Text style={[styles.healthLabel, { color: theme.text }]}>
                  {healthQuery.data?.service || 'nemo-api'} • {healthQuery.data?.status || 'ok'}
                </Text>
                <Text style={[styles.healthSub, { color: theme.textMuted }]}>
                  Database: {healthQuery.data?.database || 'connected'}
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.sm,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroHeadline: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  heroAmount: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    letterSpacing: -1,
  },
  heroCaption: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  ctaButton: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  ctaText: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  statusCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.base,
    gap: spacing.md,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 15,
  },
  refreshText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
  },
  skeletonGroup: {
    gap: spacing.sm,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  healthMeta: {
    gap: 2,
  },
  healthLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  healthSub: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
  },
});
