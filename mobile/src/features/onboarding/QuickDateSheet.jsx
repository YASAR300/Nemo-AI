import { addMonths, endOfMonth, format, subDays, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChoiceChip, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const LIGHT_DARK_SECONDARY = '#2D343B';

function parseDateSafe(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(String(str))) return new Date();
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function buildCalendarWeeks(cursorMonth) {
  const year = cursorMonth.getFullYear();
  const monthIdx = cursorMonth.getMonth();
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const totalDays = endOfMonth(cursorMonth).getDate();

  const cells = [];
  for (let i = 0; i < firstDow; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= totalDays; d += 1) {
    const dt = new Date(year, monthIdx, d);
    cells.push({
      day: d,
      dateStr: format(dt, 'yyyy-MM-dd'),
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

/**
 * Full interactive month calendar bottom sheet for selecting any exact date,
 * plus convenient quick shortcut chips for common flows.
 */
export function QuickDateSheet({
  sheetRef,
  mode = 'payday', // 'payday' | 'future'
  value,
  onSelect,
}) {
  const { colors, fonts, radius } = useTheme();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [cursorMonth, setCursorMonth] = useState(() => parseDateSafe(value));

  useEffect(() => {
    if (value) {
      const parsed = parseDateSafe(value);
      setCursorMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [value]);

  const weeks = useMemo(() => buildCalendarWeeks(cursorMonth), [cursorMonth]);
  const monthTitle = format(cursorMonth, 'MMMM yyyy');

  const pickDate = (dateStr) => {
    triggerHaptic('select');
    onSelect?.(dateStr);
    sheetRef.current?.dismiss();
  };

  const quickShortcuts =
    mode === 'future'
      ? [
          { label: 'In 3 mos', date: format(addMonths(new Date(), 3), 'yyyy-MM-dd') },
          { label: 'In 6 mos', date: format(addMonths(new Date(), 6), 'yyyy-MM-dd') },
          { label: 'In 1 year', date: format(addMonths(new Date(), 12), 'yyyy-MM-dd') },
        ]
      : [
          { label: 'Today', date: todayStr },
          { label: 'Yesterday', date: format(subDays(new Date(), 1), 'yyyy-MM-dd') },
          { label: '1st next mo', date: format(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1), 'yyyy-MM-dd') },
        ];

  return (
    <Sheet
      ref={sheetRef}
      scrollable
      snapPoints={['68%']}
      title={mode === 'future' ? 'Pick target date' : 'Pick a date'}
      subtitle="Tap any date on the calendar"
    >
      <View style={{ gap: 14 }}>
        {/* Quick Shortcuts */}
        <View style={styles.presetWrap}>
          {quickShortcuts.map((item) => (
            <ChoiceChip
              key={item.label}
              label={item.label}
              selected={value === item.date}
              onPress={() => pickDate(item.date)}
            />
          ))}
        </View>

        {/* Calendar Card */}
        <View
          style={[
            styles.calBox,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radius.lg,
            },
          ]}
        >
          {/* Month / Year Navigation Bar */}
          <View style={styles.calHeader}>
            <View style={styles.navGroup}>
              {mode === 'future' ? (
                <Pressable
                  onPress={() => {
                    triggerHaptic('tap');
                    setCursorMonth((d) => subMonths(d, 12));
                  }}
                  hitSlop={6}
                  style={[styles.navBtn, { backgroundColor: colors.surface }]}
                  accessibilityLabel="Previous year"
                >
                  <ChevronsLeft size={15} color={colors.ink} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  triggerHaptic('tap');
                  setCursorMonth((d) => subMonths(d, 1));
                }}
                hitSlop={6}
                style={[styles.navBtn, { backgroundColor: colors.surface }]}
                accessibilityLabel="Previous month"
              >
                <ChevronLeft size={16} color={colors.ink} />
              </Pressable>
            </View>

            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
              {monthTitle}
            </Text>

            <View style={styles.navGroup}>
              <Pressable
                onPress={() => {
                  triggerHaptic('tap');
                  setCursorMonth((d) => addMonths(d, 1));
                }}
                hitSlop={6}
                style={[styles.navBtn, { backgroundColor: colors.surface }]}
                accessibilityLabel="Next month"
              >
                <ChevronRight size={16} color={colors.ink} />
              </Pressable>
              {mode === 'future' ? (
                <Pressable
                  onPress={() => {
                    triggerHaptic('tap');
                    setCursorMonth((d) => addMonths(d, 12));
                  }}
                  hitSlop={6}
                  style={[styles.navBtn, { backgroundColor: colors.surface }]}
                  accessibilityLabel="Next year"
                >
                  <ChevronsRight size={15} color={colors.ink} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Weekday Labels */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((wd) => (
              <View key={wd} style={styles.dayCellSlot}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: colors.inkMuted }}>
                  {wd}
                </Text>
              </View>
            ))}
          </View>

          {/* Full Calendar Grid */}
          <View style={{ gap: 4 }}>
            {weeks.map((week, wIdx) => (
              <View key={`w-${wIdx}`} style={styles.weekRow}>
                {week.map((cell, cIdx) => {
                  if (!cell) {
                    return <View key={`e-${wIdx}-${cIdx}`} style={styles.dayCellSlot} />;
                  }
                  const isSelected = value === cell.dateStr;
                  const isToday = todayStr === cell.dateStr;
                  return (
                    <Pressable
                      key={cell.dateStr}
                      onPress={() => pickDate(cell.dateStr)}
                      accessibilityRole="button"
                      accessibilityLabel={cell.dateStr}
                      style={[
                        styles.dayCellSlot,
                        styles.dayBtn,
                        isToday && !isSelected
                          ? { borderWidth: 1.5, borderColor: colors.brand, backgroundColor: colors.surface }
                          : null,
                        isSelected
                          ? { backgroundColor: LIGHT_DARK_SECONDARY }
                          : null,
                      ]}
                    >
                      <Text
                        tabular
                        style={{
                          fontFamily: isSelected || isToday ? fonts.bodyBold : fonts.bodyMedium,
                          fontSize: 13.5,
                          color: isSelected ? '#FFFFFF' : isToday ? colors.brandDark : colors.ink,
                        }}
                      >
                        {cell.day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  presetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  calBox: {
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayCellSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 38,
  },
  dayBtn: {
    borderRadius: 11,
  },
});
