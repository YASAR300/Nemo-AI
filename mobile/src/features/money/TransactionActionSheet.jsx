import { Copy, Pencil, Sparkles, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, ListItem, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

/**
 * Long-press quick actions & destructive delete confirmation sheet.
 */
export function TransactionActionSheet({
  sheetRef,
  transaction,
  currency = 'INR',
  onEdit,
  onDuplicate,
  onAskNemo,
  onConfirmDelete,
}) {
  const { colors, fonts, spacing } = useTheme();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!transaction) return null;

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={[confirmingDelete ? '38%' : '52%']}
      title={confirmingDelete ? 'Delete transaction?' : transaction.merchant || transaction.description}
      subtitle={
        confirmingDelete
          ? 'This removes it from your ledger and updates your dashboard.'
          : `${transaction.categoryName} · ${formatCurrency(transaction.amount, { currency })}`
      }
      onDismiss={() => setConfirmingDelete(false)}
    >
      {confirmingDelete ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
          <Button
            title="Yes, delete transaction"
            variant="danger"
            size="lg"
            fullWidth
            onPress={() => {
              sheetRef.current?.dismiss();
              onConfirmDelete?.(transaction);
            }}
          />
          <Button
            title="Cancel"
            variant="secondary"
            size="md"
            fullWidth
            onPress={() => setConfirmingDelete(false)}
          />
        </View>
      ) : (
        <View style={styles.list}>
          <ListItem
            title="Edit details"
            subtitle="Change amount, category, date, or note"
            left={<Pencil size={18} color="#22272B" />}
            showChevron
            onPress={() => {
              sheetRef.current?.dismiss();
              onEdit?.(transaction);
            }}
          />
          <Divider />
          <ListItem
            title="Duplicate entry"
            subtitle="Log the same amount & category for today"
            left={<Copy size={18} color={colors.inkMuted} />}
            showChevron
            onPress={() => {
              sheetRef.current?.dismiss();
              onDuplicate?.(transaction);
            }}
          />
          {onAskNemo ? (
            <>
              <Divider />
              <ListItem
                title="Ask Nemo about this"
                subtitle="Get spending context & savings tips"
                left={<Sparkles size={18} color={colors.brandDark} />}
                showChevron
                onPress={() => {
                  sheetRef.current?.dismiss();
                  onAskNemo(transaction);
                }}
              />
            </>
          ) : null}
          <Divider />
          <ListItem
            title={<Text style={{ fontFamily: fonts.bodyBold, color: colors.danger }}>Delete transaction</Text>}
            left={<Trash2 size={18} color={colors.danger} />}
            onPress={() => setConfirmingDelete(true)}
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {
    marginTop: 4,
  },
});
