import { addMonths, endOfMonth, format, setDate } from 'date-fns';
import { Calendar } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChoiceChip, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

function nextOccurrenceOfDay(dayNum) {
  const now = new Date();
  const daysInThisMonth = endOfMonth(now).getDate();
  const safeDay = Math.min(dayNum, daysInThisMonth);
  let candidate = setDate(now, safeDay);
  if (candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    const nextMonth = addMonths(now, 1);
    const maxNext = endOfMonth(nextMonth).getDate();
    candidate = setDate(nextMonth, Math.min(dayNum, maxNext));
  }
  return format(candidate, 'yyyy-MM-dd');
}

/**
 * Pure-JS bottom sheet selector for payday dates or future goal target dates.
 */
export function QuickDateSheet({
  sheetRef,
  mode = 'payday', // 'payday' | 'future'
  value,
  onSelect,
}) {
  const { colors, fonts, radius } = useTheme();
  const now = new Date();

  const paydayPresets = [
    { label: '1st of next month', date: format(setDate(addMonths(now, 1), 1), 'yyyy-MM-dd') },
    { label: 'Last day of month', date: format(endOfMonth(now), 'yyyy-MM-dd') },
    { label: '7th of month', date: nextOccurrenceOfDay(7) },
    { label: '15th of month', date: nextOccurrenceOfDay(15) },
  ];

  const futurePresets = [
    { label: 'In 3 months', date: format(addMonths(now, 3), 'yyyy-MM-dd') },
    { label: 'In 6 months', date: format(addMonths(now, 6), 'yyyy-MM-dd') },
    { label: 'In 1 year', date: format(addMonths(now, 12), 'yyyy-MM-dd') },
    { label: 'In 2 years', date: format(addMonths(now, 24), 'yyyy-MM-dd') },
    { label: 'In 3 years', date: format(addMonths(now, 36), 'yyyy-MM-dd') },
  ];

  const quickDays = [1, 3, 5, 7, 10, 15, 20, 25, 28, 30];

  const pickDate = (dateStr) => {
    triggerHaptic('select');
    onSelect?.(dateStr);
    sheetRef.current?.dismiss();
  };

  return (
    <Sheet
      ref={sheetRef}
      title={mode === 'payday' ? 'When does payday arrive?' : 'Pick a target date'}
      subtitle={
        mode === 'payday'
          ? 'Nemo uses this to count down days until your next paycheck.'
          : 'You can adjust this timeline anytime from Goals.'
      }
      snapPoints={mode === 'payday' ? ['54%'] : ['44%']}
    >
      <View style={styles.body}>
        <View style={styles.presetWrap}>
          {(mode === 'payday' ? paydayPresets : futurePresets).map((preset) => (
            <ChoiceChip
              key={preset.label}
              label={preset.label}
              selected={value === preset.date}
              onPress={() => pickDate(preset.date)}
            />
          ))}
        </View>

        {mode === 'payday' ? (
          <View style={styles.dayGridSection}>
            <View style={styles.dayTitleRow}>
              <Calendar size={14} color={colors.inkMuted} />
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.inkMuted }}>
                Or tap your usual pay day of the month
              </Text>
            </View>
            <View style={styles.dayGrid}>
              {quickDays.map((day) => {
                const candidate = nextOccurrenceOfDay(day);
                const selected = value === candidate;
                return (
                  <Pressable
                    key={day}
                    onPress={() => pickDate(candidate)}
                    accessibilityRole="button"
                    accessibilityLabel={`Day ${day} of month`}
                    style={[
                      styles.dayCell,
                      {
                        backgroundColor: selected ? colors.brandDark : colors.surfaceMuted,
                        borderColor: selected ? colors.brandDark : colors.border,
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    <Text
                      variant="bodySmall"
                      style={{
                        fontFamily: fonts.bodyBold,
                        color: selected ? colors.white : colors.ink,
                      }}
                    >
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 16,
  },
  presetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayGridSection: {
    gap: 10,
  },
  dayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayCell: {
    width: 48,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
