import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { FileUp, LogOut, Palette, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { normalizeApiError, profileApi, queryKeys } from '@/api';
import { Nemo, NemoBubble } from '@/components/nemo';
import {
  AnimatedNumber,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  ListItem,
  ScreenContainer,
  SkeletonRow,
  Text,
  showToast,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

export default function SignedInHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const user = useAuthStore((s) => s.user);
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const logOut = useAuthStore((s) => s.logOut);

  const financialQuery = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: profileApi.getFinancialProfile,
  });

  const fp = financialQuery.data;
  const currency = fp?.personal?.currency || 'INR';
  const apiError = financialQuery.error ? normalizeApiError(financialQuery.error) : null;

  const handleVerifySession = async () => {
    try {
      await refreshMe();
      await financialQuery.refetch();
      showToast.success('Session active', 'Access token & profile refreshed.');
    } catch (err) {
      showToast.error('Session check failed', err.message || 'Please sign in again.');
    }
  };

  return (
    <ScreenContainer contentContainerStyle={{ gap: spacing.lg }}>
      <View style={styles.topBar}>
        <View style={styles.userRow}>
          <Avatar name={user?.name || 'Nemo User'} size={46} online />
          <View>
            <Text variant="h3">{user?.name || 'Nemo User'}</Text>
            <Text variant="caption" muted>
              {user?.email}
            </Text>
          </View>
        </View>
        <Badge label="Signed In" tone="success" dot />
      </View>

      <Card variant="gradient" elevation="md" padding={spacing.lg}>
        <View style={styles.hero}>
          <Nemo expression="happy" size={102} />
          <Text variant="label" muted>
            Estimated Monthly Leftover
          </Text>
          {financialQuery.isPending ? (
            <SkeletonRow />
          ) : (
            <AnimatedNumber
              value={fp?.computed?.leftoverEstimate?.amount ?? 0}
              currency={currency}
              color={colors.brandDark}
            />
          )}
          <NemoBubble
            tail="top"
            typewriter={false}
            text="Your auth session is persisted in SecureStore. Kill & reopen the app anytime — you will stay signed in."
          />
        </View>
      </Card>

      <Card padding={spacing.base}>
        <View style={{ gap: spacing.sm }}>
          <View style={styles.sectionHeader}>
            <Text variant="h3">Financial Profile Snapshot</Text>
            <Button
              title="Refresh"
              variant="ghost"
              size="sm"
              leftIcon={<RefreshCw size={14} color={colors.brandDark} />}
              onPress={handleVerifySession}
            />
          </View>

          {financialQuery.isPending ? (
            <View style={{ gap: spacing.sm }}>
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : apiError ? (
            <ErrorState
              title="Could not load financial profile"
              message={apiError.message}
              onRetry={() => financialQuery.refetch()}
            />
          ) : (
            <>
              <ListItem
                title="Monthly Income"
                subtitle={`Source: ${fp.computed.monthlyIncome.source}`}
                right={
                  <Text variant="numeric" color={colors.success}>
                    {formatCurrency(fp.computed.monthlyIncome.amount, { currency })}
                  </Text>
                }
              />
              <Divider />
              <ListItem
                title="Committed Recurring"
                subtitle={`Source: ${fp.computed.monthlyCommittedExpenses.source}`}
                right={
                  <Text variant="numeric">
                    {formatCurrency(fp.computed.monthlyCommittedExpenses.amount, { currency })}
                  </Text>
                }
              />
              <Divider />
              <ListItem
                title="Debt Repayments"
                subtitle={`Source: ${fp.computed.monthlyDebtRepayments.source}`}
                right={
                  <Text variant="numeric" color={colors.danger}>
                    {formatCurrency(fp.computed.monthlyDebtRepayments.amount, { currency })}
                  </Text>
                }
              />
            </>
          )}
        </View>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Button
          title="Upload Bank Statement PDF"
          variant="primary"
          fullWidth
          leftIcon={<FileUp size={17} color={colors.white} />}
          onPress={() => router.push('/statement/upload?from=dashboard')}
        />
        <Button
          title="Open /dev/design-system"
          variant="secondary"
          fullWidth
          leftIcon={<Palette size={17} color={colors.ink} />}
          onPress={() => router.push('/dev/design-system')}
        />
        <Button
          title="Log Out"
          variant="danger"
          fullWidth
          leftIcon={<LogOut size={17} color={colors.white} />}
          onPress={logOut}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
