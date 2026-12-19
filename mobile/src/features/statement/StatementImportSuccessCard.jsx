import { ArrowRight, CheckCircle2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { AnimatedNumber, Badge, Button, Card, Divider, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

/**
 * Post-import celebration summary shown after confirming a bank statement.
 */
export function StatementImportSuccessCard({
  result,
  currency = 'INR',
  fromOnboarding = false,
  onContinueOnboarding,
  onGoDashboard,
}) {
  const { colors, fonts, radius } = useTheme();
  const importedCount = Number(result?.importedCount || 0);
  const duplicatesSkipped = Number(result?.duplicatesSkipped || 0);

  return (
    <Card variant="gradient" padding={22} elevation="md">
      <View style={styles.wrap}>
        <Nemo expression="celebrating" mood="celebrate" size={112} interactive={false} />

        <Badge label="Statement Imported" tone="success" dot />

        <Text variant="h1" align="center" style={{ fontFamily: fonts.displayBold }}>
          {importedCount} {importedCount === 1 ? 'transaction' : 'transactions'} added!
        </Text>

        <Text variant="bodySmall" muted align="center" style={{ lineHeight: 20 }}>
          Nemo updated your ledger and derived real monthly spending averages from your statement.
        </Text>

        <View
          style={[
            styles.summaryBox,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.row}>
            <Text variant="bodySmall" muted>
              Money in added
            </Text>
            <AnimatedNumber
              value={Number(result?.totalImportedIn || 0)}
              currency={currency}
              variant="h3"
              color={colors.success}
            />
          </View>
          <Divider />
          <View style={styles.row}>
            <Text variant="bodySmall" muted>
              Money out added
            </Text>
            <AnimatedNumber
              value={Number(result?.totalImportedOut || 0)}
              currency={currency}
              variant="h3"
              color={colors.ink}
            />
          </View>
          {duplicatesSkipped > 0 ? (
            <>
              <Divider />
              <View style={styles.row}>
                <Text variant="caption" muted>
                  Duplicates safely skipped
                </Text>
                <View style={styles.dupBadge}>
                  <CheckCircle2 size={13} color={colors.brandDark} />
                  <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
                    {duplicatesSkipped}
                  </Text>
                </View>
              </View>
            </>
          ) : null}
          {result?.categoryAverages && Object.keys(result.categoryAverages).length > 0 ? (
            <>
              <Divider />
              <Text variant="caption" muted>
                Top monthly average:{' '}
                <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
                  {Object.entries(result.categoryAverages)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2)
                    .map(([slug, val]) => `${slug.replace('_', ' ')} ${formatCurrency(val, { currency, compact: true })}`)
                    .join(' • ')}
                </Text>
              </Text>
            </>
          ) : null}
        </View>

        <View style={styles.actions}>
          {fromOnboarding && onContinueOnboarding ? (
            <Button
              title="Continue to Plan Review"
              size="lg"
              fullWidth
              rightIcon={<ArrowRight size={18} color={colors.white} />}
              onPress={onContinueOnboarding}
            />
          ) : null}
          <Button
            title="Go to Dashboard"
            variant={fromOnboarding ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            rightIcon={
              <ArrowRight
                size={18}
                color={fromOnboarding ? colors.ink : colors.white}
              />
            }
            onPress={onGoDashboard}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 12,
  },
  summaryBox: {
    width: '100%',
    padding: 14,
    borderWidth: 1,
    gap: 10,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
});
