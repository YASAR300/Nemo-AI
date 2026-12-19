import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight, FileText, FileUp, Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { profileApi, queryKeys, statementApi } from '@/api';
import { Nemo } from '@/components/nemo';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import {
  Badge,
  Button,
  Card,
  Divider,
  ListItem,
  ScreenContainer,
  SkeletonRow,
  Text,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const STATUS_BADGE = {
  parsing: { label: 'Processing', tone: 'warning' },
  ready_for_review: { label: 'Ready to review', tone: 'brand' },
  confirmed: { label: 'Imported', tone: 'success' },
  failed: { label: 'Needs attention', tone: 'danger' },
};

export default function MoneyTabScreen() {
  const router = useRouter();
  const { colors, fonts, radius, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const currency = profile?.currency || 'INR';

  const statementsQuery = useQuery({
    queryKey: queryKeys.statements.all,
    queryFn: statementApi.listStatements,
  });

  const financialQuery = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: profileApi.getFinancialProfile,
  });

  const statements = statementsQuery.data || [];
  const fp = financialQuery.data;

  return (
    <ScreenContainer contentContainerStyle={{ gap: spacing.lg, paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 16 }}>
      <View style={styles.headerRow}>
        <View>
          <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
            Money
          </Text>
          <Text variant="bodySmall" muted>
            Bank statements, income & recurring cashflow
          </Text>
        </View>
        <Nemo expression="saving" size={56} interactive={false} />
      </View>

      {/* Bank Statement Entry Card */}
      <Card variant="gradient" padding={18} elevation="md">
        <View style={styles.uploadCard}>
          <View style={styles.uploadTop}>
            <View style={[styles.iconTile, { backgroundColor: colors.surface }]}>
              <FileUp size={20} color={colors.brandDark} />
            </View>
            <Badge label="PDF Extraction" tone="brand" dot />
          </View>
          <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
            Upload a bank statement
          </Text>
          <Text variant="bodySmall" muted style={{ lineHeight: 20 }}>
            Extract real transactions, detect subscriptions, and upgrade your Nemo estimates.
          </Text>
          <Button
            title="Upload Statement PDF"
            size="lg"
            fullWidth
            leftIcon={<Sparkles size={17} color={colors.white} />}
            onPress={() => {
              triggerHaptic('tap');
              router.push('/statement/upload?from=money');
            }}
          />
        </View>
      </Card>

      {/* Recent Statements */}
      <Card padding={spacing.base}>
        <View style={{ gap: spacing.sm }}>
          <View style={styles.sectionHead}>
            <Text variant="h3">Recent Statements</Text>
            <Badge label={`${statements.length}`} tone="neutral" />
          </View>

          {statementsQuery.isPending ? (
            <View style={{ gap: 10 }}>
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : statements.length === 0 ? (
            <Text variant="bodySmall" muted style={{ paddingVertical: 8 }}>
              No statements uploaded yet. Upload your latest bank PDF above to get started.
            </Text>
          ) : (
            statements.map((stmt, idx) => {
              const badge = STATUS_BADGE[stmt.status] || { label: stmt.status, tone: 'neutral' };
              const txCount = stmt.summary?.transactionCount;
              return (
                <View key={stmt.id}>
                  {idx > 0 ? <Divider /> : null}
                  <Pressable
                    onPress={() => {
                      triggerHaptic('tap');
                      router.push(`/statement/${stmt.id}?from=money`);
                    }}
                    style={styles.stmtRow}
                  >
                    <View style={[styles.stmtIcon, { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm }]}>
                      <FileText size={18} color={colors.brandDark} />
                    </View>
                    <View style={styles.stmtCopy}>
                      <Text variant="bodySmall" numberOfLines={1} style={{ fontFamily: fonts.bodyBold }}>
                        {stmt.bankName || stmt.fileName}
                      </Text>
                      <Text variant="caption" muted numberOfLines={1}>
                        {txCount ? `${txCount} transactions` : stmt.fileName}
                      </Text>
                    </View>
                    <Badge label={badge.label} tone={badge.tone} />
                    <ChevronRight size={16} color={colors.inkMuted} />
                  </Pressable>
                </View>
              );
            })
          )}
        </View>
      </Card>

      {/* Monthly Cashflow Summary */}
      {fp?.computed ? (
        <Card padding={spacing.base}>
          <View style={{ gap: spacing.sm }}>
            <Text variant="h3">Monthly Baseline</Text>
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
              title="Committed Bills"
              subtitle={`Source: ${fp.computed.monthlyCommittedExpenses.source}`}
              right={
                <Text variant="numeric">
                  {formatCurrency(fp.computed.monthlyCommittedExpenses.amount, { currency })}
                </Text>
              }
            />
          </View>
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  uploadCard: {
    gap: 10,
  },
  uploadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stmtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  stmtIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stmtCopy: {
    flex: 1,
    gap: 2,
  },
});
