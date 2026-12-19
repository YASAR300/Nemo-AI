import { format, startOfMonth, subDays, subMonths, endOfMonth } from 'date-fns';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Input, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Custom date range picker sheet for filtering Money transactions.
 */
export function CustomRangeSheet({ sheetRef, initialFrom, initialTo, onApply }) {
  const { colors, fonts, spacing } = useTheme();
  const [fromStr, setFromStr] = useState(
    initialFrom || format(startOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [toStr, setToStr] = useState(initialTo || format(new Date(), 'yyyy-MM-dd'));
  const [err, setErr] = useState('');

  const applyPreset = (from, to) => {
    setFromStr(from);
    setToStr(to);
    setErr('');
  };

  const handleApply = () => {
    const validRe = /^\d{4}-\d{2}-\d{2}$/;
    if (!validRe.test(fromStr) || !validRe.test(toStr)) {
      setErr('Use YYYY-MM-DD format (e.g. 2026-03-01).');
      return;
    }
    if (fromStr > toStr) {
      setErr('Start date must be before end date.');
      return;
    }
    onApply?.({ dateFrom: fromStr, dateTo: toStr });
    sheetRef.current?.dismiss();
  };

  const now = new Date();
  const lastMonthStart = format(startOfMonth(subMonths(now, 1)), 'yyyy-MM-dd');
  const lastMonthEnd = format(endOfMonth(subMonths(now, 1)), 'yyyy-MM-dd');

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={['56%']}
      title="Custom date range"
      subtitle="Pick quick presets or type exact YYYY-MM-DD bounds"
    >
      <View style={{ gap: spacing.md }}>
        <View style={styles.chipRow}>
          <Chip
            label="Last 14 days"
            onPress={() => applyPreset(format(subDays(now, 13), 'yyyy-MM-dd'), format(now, 'yyyy-MM-dd'))}
          />
          <Chip
            label="Last month"
            onPress={() => applyPreset(lastMonthStart, lastMonthEnd)}
          />
          <Chip
            label="Last 6 months"
            onPress={() => applyPreset(format(subMonths(now, 6), 'yyyy-MM-dd'), format(now, 'yyyy-MM-dd'))}
          />
        </View>

        <Input
          label="From date (YYYY-MM-DD)"
          value={fromStr}
          onChangeText={(t) => {
            setFromStr(t);
            if (err) setErr('');
          }}
        />
        <Input
          label="To date (YYYY-MM-DD)"
          value={toStr}
          onChangeText={(t) => {
            setToStr(t);
            if (err) setErr('');
          }}
        />

        {err ? (
          <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
            {err}
          </Text>
        ) : null}

        <Button title="Apply range" size="lg" fullWidth onPress={handleApply} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
