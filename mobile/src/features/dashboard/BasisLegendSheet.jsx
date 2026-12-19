import { Sparkles, CheckCircle2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { BasisBadge } from './BasisBadge';

/**
 * Bottom sheet explaining the Actual vs Estimate visual language across Nemo AI.
 */
export function BasisLegendSheet({ sheetRef }) {
  const { colors, spacing } = useTheme();

  return (
    <Sheet
      ref={sheetRef}
      title="Actual vs. Estimate"
      subtitle="Nemo never mixes up confirmed bank data with rough projections."
    >
      <View style={{ gap: spacing.md, marginTop: spacing.xs }}>
        <View style={[styles.card, { backgroundColor: colors.brandSoft, borderColor: colors.border }]}>
          <View style={styles.rowHeader}>
            <BasisBadge basis="actual" />
            <CheckCircle2 size={16} color={colors.brandDark} />
          </View>
          <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: colors.ink, marginTop: 8 }}>
            Confirmed transactions
          </Text>
          <Text variant="bodySmall" color={colors.inkMuted} style={{ marginTop: 3 }}>
            Calculated strictly from imported bank statements and transactions you logged or verified.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderStyle: 'dashed',
            },
          ]}
        >
          <View style={styles.rowHeader}>
            <BasisBadge basis="estimate" />
            <Sparkles size={16} color={colors.inkMuted} />
          </View>
          <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: colors.ink, marginTop: 8 }}>
            Projected from your profile
          </Text>
          <Text variant="bodySmall" color={colors.inkMuted} style={{ marginTop: 3 }}>
            Uses your expected paycheck, upcoming bills, loan EMIs, budgets, and savings targets until this month's actual transactions arrive.
          </Text>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
