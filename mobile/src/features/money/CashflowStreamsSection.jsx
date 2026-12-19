import {
  ArrowDownLeft,
  CreditCard,
  Home,
  Plus,
  Repeat,
  Shield,
  Trash2,
  Zap,
} from 'lucide-react-native';
import { memo } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Badge, Card, Divider, Text } from '@/components/ui';
import { BasisBadge } from '@/features/dashboard/BasisBadge';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

const KIND_META = {
  rent: { label: 'Rent', Icon: Home, tint: '#0EA5E9' },
  bill: { label: 'Bill', Icon: Zap, tint: '#F59E0B' },
  subscription: { label: 'Subscription', Icon: Repeat, tint: '#8B5CF6' },
  emi: { label: 'EMI', Icon: CreditCard, tint: '#EF4444' },
  insurance: { label: 'Insurance', Icon: Shield, tint: '#10B981' },
  other: { label: 'Commitment', Icon: Repeat, tint: '#64748B' },
};

function capFirst(val) {
  const s = String(val || '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

/**
 * Interactive Income Sources, Recurring Bills/Subscriptions, and Debts section.
 */
export const CashflowStreamsSection = memo(function CashflowStreamsSection({
  currency = 'INR',
  incomeSources = [],
  recurringItems = [],
  debts = [],
  onOpenAdd,
  onDeleteIncome,
  onDeleteRecurring,
  onDeleteDebt,
}) {
  const { colors, fonts } = useTheme();

  const confirmDelete = (title, onConfirm) => {
    triggerHaptic('warning');
    Alert.alert('Remove item', `Delete "${title}" from your monthly plan?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: onConfirm,
      },
    ]);
  };

  return (
    <View style={{ gap: 16 }}>
      {/* Income Sources */}
      <Card variant="solid" elevation="sm" padding={16}>
        <View style={styles.cardHeader}>
          <View style={styles.titleCluster}>
            <Text variant="h3">Income sources</Text>
            <BasisBadge
              basis={incomeSources.some((i) => i.source === 'statement') ? 'actual' : 'estimate'}
              compact
            />
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              onOpenAdd?.('income');
            }}
            style={[styles.smallAddBtn, { backgroundColor: colors.surfaceMuted }]}
          >
            <Plus size={14} color={LIGHT_BLACK} strokeWidth={2.5} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: LIGHT_BLACK }}>
              Add
            </Text>
          </Pressable>
        </View>

        {incomeSources.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text variant="bodySmall" color={colors.inkMuted}>
              No income sources saved yet. Tap + Add to set your salary or freelance income.
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 10 }}>
            {incomeSources.map((src, idx) => (
              <View key={src.id}>
                {idx > 0 ? <Divider /> : null}
                <View style={styles.itemRow}>
                  <View style={[styles.itemIcon, { backgroundColor: colors.brandSoft }]}>
                    <ArrowDownLeft size={16} color={colors.success} strokeWidth={2.4} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}
                    >
                      {src.name}
                    </Text>
                    <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                      {capFirst(src.type)} · {capFirst(src.frequency)}
                      {src.isPrimary ? ' · Primary' : ''}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 14.5,
                      color: colors.success,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    +{formatCurrency(src.amount, { currency })}
                  </Text>
                  <Pressable
                    onPress={() => confirmDelete(src.name, () => onDeleteIncome?.(src.id))}
                    hitSlop={8}
                    style={styles.trashBtn}
                    accessibilityLabel={`Delete ${src.name}`}
                  >
                    <Trash2 size={15} color={colors.inkMuted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Recurring Bills & Subscriptions */}
      <Card variant="solid" elevation="sm" padding={16}>
        <View style={styles.cardHeader}>
          <View style={styles.titleCluster}>
            <Text variant="h3">Recurring & bills</Text>
            <Badge label={`${recurringItems.length}`} tone="neutral" />
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              onOpenAdd?.('recurring');
            }}
            style={[styles.smallAddBtn, { backgroundColor: colors.surfaceMuted }]}
          >
            <Plus size={14} color={LIGHT_BLACK} strokeWidth={2.5} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: LIGHT_BLACK }}>
              Add
            </Text>
          </Pressable>
        </View>

        {recurringItems.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text variant="bodySmall" color={colors.inkMuted}>
              No rent, bills, or subscriptions tracked yet. Add them here or import a statement to detect them automatically.
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 10 }}>
            {recurringItems.map((item, idx) => {
              const meta = KIND_META[item.kind] || KIND_META.other;
              const Icon = meta.Icon;
              return (
                <View key={item.id}>
                  {idx > 0 ? <Divider /> : null}
                  <View style={styles.itemRow}>
                    <View style={[styles.itemIcon, { backgroundColor: `${meta.tint}1A` }]}>
                      <Icon size={16} color={meta.tint} strokeWidth={2.2} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}
                      >
                        {item.name}
                      </Text>
                      <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                        {meta.label} · {capFirst(item.frequency)}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: fonts.bodyBold,
                        fontSize: 14.5,
                        color: '#16191D',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatCurrency(item.amount, { currency })}
                    </Text>
                    <Pressable
                      onPress={() => confirmDelete(item.name, () => onDeleteRecurring?.(item.id))}
                      hitSlop={8}
                      style={styles.trashBtn}
                      accessibilityLabel={`Delete ${item.name}`}
                    >
                      <Trash2 size={15} color={colors.inkMuted} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* Debts & EMIs */}
      {debts.length > 0 ? (
        <Card variant="solid" elevation="sm" padding={16}>
          <View style={styles.cardHeader}>
            <View style={styles.titleCluster}>
              <Text variant="h3">Loans & EMIs</Text>
              <Badge label={`${debts.length}`} tone="warning" />
            </View>
          </View>

          <View style={{ marginTop: 10 }}>
            {debts.map((d, idx) => (
              <View key={d.id}>
                {idx > 0 ? <Divider /> : null}
                <View style={styles.itemRow}>
                  <View style={[styles.itemIcon, { backgroundColor: colors.dangerSoft }]}>
                    <CreditCard size={16} color={colors.danger} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#16191D' }}
                    >
                      {d.name}
                    </Text>
                    <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                      Balance {formatCurrency(d.balance, { currency, compact: true })}
                      {d.interestRate ? ` · ${d.interestRate}% APR` : ''}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 14,
                      color: colors.danger,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatCurrency(d.monthlyPayment, { currency })}/mo
                  </Text>
                  <Pressable
                    onPress={() => confirmDelete(d.name, () => onDeleteDebt?.(d.id))}
                    hitSlop={8}
                    style={styles.trashBtn}
                    accessibilityLabel={`Delete ${d.name}`}
                  >
                    <Trash2 size={15} color={colors.inkMuted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  emptyBlock: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
