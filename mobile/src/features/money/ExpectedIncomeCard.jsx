import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, Check } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { invalidateFinanceQueries, profileApi } from '@/api';
import { Badge, Card, Divider, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

function capFirst(s) {
  const str = String(s || '');
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

/**
 * Expected Income card on Money -> Income tab with one-tap "Mark received" logging.
 */
export const ExpectedIncomeCard = memo(function ExpectedIncomeCard({
  currency = 'INR',
  incomeSources = [],
}) {
  const { colors, fonts } = useTheme();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState(null);

  const activeSources = incomeSources.filter((s) => s.isActive !== false);
  if (!activeSources.length) return null;

  const markMutation = useMutation({
    mutationFn: async (src) => {
      setBusyId(src.id);
      return profileApi.markIncomeReceived(src.id, {});
    },
    onSuccess: async (res) => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success(
        'Marked as received',
        `${formatCurrency(res?.transaction?.amount || 0, { currency })} logged into your actual income.`
      );
      setBusyId(null);
    },
    onError: (err) => {
      triggerHaptic('error');
      setBusyId(null);
      showToast.error('Could not log income', err?.message);
    },
  });

  return (
    <Card variant="solid" elevation="sm" padding={16}>
      <View style={styles.header}>
        <View>
          <Text variant="h3">Expected paychecks</Text>
          <Text variant="caption" color={colors.inkMuted}>
            Tap to mark received when money lands
          </Text>
        </View>
        <Badge label={`${activeSources.length} active`} tone="brand" />
      </View>

      <View style={{ marginTop: 10 }}>
        {activeSources.map((src, idx) => {
          const isBusy = busyId === src.id && markMutation.isPending;
          return (
            <View key={src.id}>
              {idx > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <View style={[styles.iconTile, { backgroundColor: colors.brandSoft }]}>
                  <ArrowDownLeft size={16} color={colors.success} strokeWidth={2.3} />
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}
                  >
                    {src.name}
                  </Text>
                  <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                    {formatCurrency(src.amount, { currency })} · {capFirst(src.frequency)}
                    {src.nextPayDate ? ` · Due ${src.nextPayDate}` : ''}
                  </Text>
                </View>

                <Pressable
                  disabled={isBusy}
                  onPress={() => markMutation.mutate(src)}
                  style={[
                    styles.markBtn,
                    { backgroundColor: '#22272B', opacity: isBusy ? 0.5 : 1 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${src.name} as received`}
                >
                  <Check size={13} color="#5EE396" strokeWidth={2.6} />
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: '#FFFFFF' }}>
                    {isBusy ? 'Saving...' : 'Mark received'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: 999,
  },
});
