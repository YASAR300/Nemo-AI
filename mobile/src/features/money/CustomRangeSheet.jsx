import { addMonths, endOfMonth, format, startOfMonth, subDays, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const LIGHT_DARK_SECONDARY = '#2D343B';

function buildMonthGrid(cursor) {
  const year = cursor.getFullYear();
  const monthIdx = cursor.getMonth();
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const totalDays = endOfMonth(cursor).getDate();
  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push(null);
  for (let d = 1; d <= totalDays; d += 1) {
    cells.push({
      day: d,
      dateStr: format(new Date(year, monthIdx, d), 'yyyy-MM-dd'),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/**
 * Interactive full-calendar date range picker sheet for filtering Money transactions.
 */
export function CustomRangeSheet({ sheetRef, initialFrom, initialTo, onApply }) {
  const { colors, fonts, radius, spacing } = useTheme();
  const [fromStr, setFromStr] = useState(
    initialFrom || format(startOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [toStr, setToStr] = useState(initialTo || format(new Date(), 'yyyy-MM-dd'));
  const [cursorMonth, setCursorMonth] = useState(() => new Date());
  const [pickingEnd, setPickingEnd] = useState(false);

  const weeks = useMemo(() => buildMonthGrid(cursorMonth), [cursorMonth]);

  const applyPreset = (from, to) => {
    triggerHaptic('select');
    setFromStr(from);
    setToStr(to);
    setPickingEnd(false);
  };

  const handleDayTap = (dateStr) => {
    triggerHaptic('tap');
    if (!pickingEnd) {
      setFromStr(dateStr);
      setToStr(dateStr);
      setPickingEnd(true);
    } else {
      if (dateStr < fromStr) {
        setToStr(fromStr);
        setFromStr(dateStr);
      } else {
        setToStr(dateStr);
      }
      setPickingEnd(false);
    }
  };

  const handleApply = () => {
    triggerHaptic('success');
    onApply?.({ dateFrom: fromStr, dateTo: toStr });
    sheetRef.current?.dismiss();
  };

  const now = new Date();
  const lastMonthStart = format(startOfMonth(subMonths(now, 1)), 'yyyy-MM-dd');
  const lastMonthEnd = format(endOfMonth(subMonths(now, 1)), 'yyyy-MM-dd');

  return (
    <Sheet
      ref={sheetRef}
      scrollable
      snapPoints={['76%']}
      title="Custom date range"
      subtitle="Tap start date then end date on the calendar"
    >
      <View style={{ gap: spacing.md }}>
        <View style={styles.chipRow}>
          <Chip
            label="Last 14 days"
            onPress={() => applyPreset(format(subDays(now, 13), 'yyyy-MM-dd'), format(now, 'yyyy-MM-dd'))}
          />
          <Chip label="Last month" onPress={() => applyPreset(lastMonthStart, lastMonthEnd)} />
          <Chip
            label="Last 6 months"
            onPress={() => applyPreset(format(subMonths(now, 6), 'yyyy-MM-dd'), format(now, 'yyyy-MM-dd'))}
          />
        </View>

        <View style={[styles.rangeSummary, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
          <View style={{ flex: 1 }}>
            <Text variant="caption" color={colors.inkMuted}>From</Text>
            <Text tabular style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink }}>
              {fromStr}
            </Text>
          </View>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.inkMuted }}>→</Text>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text variant="caption" color={colors.inkMuted}>To</Text>
            <Text tabular style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink }}>
              {toStr}
            </Text>
          </View>
        </View>

        {/* Calendar Card */}
        <View style={[styles.calBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: radius.lg }]}>
          <View style={styles.calHeader}>
            <Pressable
              onPress={() => setCursorMonth((d) => subMonths(d, 1))}
              style={[styles.navBtn, { backgroundColor: colors.surface }]}
            >
              <ChevronLeft size={16} color={colors.ink} />
            </Pressable>
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14.5, color: colors.ink }}>
              {format(cursorMonth, 'MMMM yyyy')}
            </Text>
            <Pressable
              onPress={() => setCursorMonth((d) => addMonths(d, 1))}
              style={[styles.navBtn, { backgroundColor: colors.surface }]}
            >
              <ChevronRight size={16} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((wd) => (
              <View key={wd} style={styles.daySlot}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: colors.inkMuted }}>{wd}</Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 4 }}>
            {weeks.map((week, wIdx) => (
              <View key={`rw-${wIdx}`} style={styles.weekRow}>
                {week.map((cell, cIdx) => {
                  if (!cell) return <View key={`re-${wIdx}-${cIdx}`} style={styles.daySlot} />;
                  const isEdge = cell.dateStr === fromStr || cell.dateStr === toStr;
                  const inBetween = cell.dateStr > fromStr && cell.dateStr < toStr;
                  return (
                    <Pressable
                      key={cell.dateStr}
                      onPress={() => handleDayTap(cell.dateStr)}
                      style={[
                        styles.daySlot,
                        styles.dayBtn,
                        inBetween ? { backgroundColor: colors.brandSoft } : null,
                        isEdge ? { backgroundColor: LIGHT_DARK_SECONDARY } : null,
                      ]}
                    >
                      <Text
                        tabular
                        style={{
                          fontFamily: isEdge ? fonts.bodyBold : fonts.bodyMedium,
                          fontSize: 13,
                          color: isEdge ? '#FFFFFF' : inBetween ? colors.brandDark : colors.ink,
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
  rangeSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  calBox: {
    padding: 12,
    borderWidth: 1,
    gap: 8,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  daySlot: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtn: {
    borderRadius: 10,
  },
});
