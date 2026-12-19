import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { goalApi, invalidateFinanceQueries, normalizeApiError } from '@/api';
import { Button, Chip, Input, Sheet, Text, showToast } from '@/components/ui';
import { QuickDateSheet } from '@/features/onboarding/QuickDateSheet';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const GOAL_EMOJIS = ['🎯', '🏠', '🚗', '✈️', '💻', '💍', '🛡️', '📚', '🏥', '💎'];
const GOAL_COLORS = ['#3FA66B', '#0EA5E9', '#8B5CF6', '#F59E0B', '#EC4899', '#22272B'];

/**
 * Create a new savings goal sheet with emoji picker, optional date, and starting amount.
 */
export function CreateGoalSheet({ sheetRef }) {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();
  const dateSheetRef = useRef(null);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [color, setColor] = useState('#3FA66B');
  const [targetStr, setTargetStr] = useState('');
  const [startingStr, setStartingStr] = useState('');
  const [monthlyStr, setMonthlyStr] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const reset = () => {
    setName('');
    setIcon('🎯');
    setColor('#3FA66B');
    setTargetStr('');
    setStartingStr('');
    setMonthlyStr('');
    setTargetDate('');
    setErrMsg('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const cleanName = name.trim();
      const targetAmount = Number(String(targetStr).replace(/,/g, ''));
      const currentAmount = startingStr ? Number(String(startingStr).replace(/,/g, '')) : 0;
      const monthlyContribution = monthlyStr ? Number(String(monthlyStr).replace(/,/g, '')) : 0;

      if (!cleanName) throw new Error('Give your goal a short name.');
      if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
        throw new Error('Target amount must be greater than 0.');
      }

      return goalApi.create({
        name: cleanName,
        icon,
        color,
        targetAmount,
        currentAmount: Number.isFinite(currentAmount) ? currentAmount : 0,
        monthlyContribution: Number.isFinite(monthlyContribution) ? monthlyContribution : 0,
        targetDate: targetDate || null,
      });
    },
    onSuccess: async () => {
      triggerHaptic('success');
      await invalidateFinanceQueries(queryClient);
      showToast.success('Goal created!', 'Start saving towards it anytime.');
      reset();
      sheetRef.current?.dismiss();
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setErrMsg(norm?.message || err?.message || 'Could not create goal.');
    },
  });

  return (
    <>
      <Sheet
        ref={sheetRef}
        scrollable
        snapPoints={['88%']}
        title="New savings goal"
        subtitle="Give Nemo a target to cheer you toward"
        onDismiss={reset}
      >
        <View style={{ gap: spacing.base }}>
          {/* Emoji grid */}
          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Pick an icon
            </Text>
            <View style={styles.emojiRow}>
              {GOAL_EMOJIS.map((em) => (
                <Pressable
                  key={em}
                  onPress={() => {
                    triggerHaptic('select');
                    setIcon(em);
                  }}
                  style={[
                    styles.emojiTile,
                    {
                      backgroundColor: icon === em ? '#22272B' : colors.surfaceMuted,
                      borderColor: icon === em ? '#22272B' : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 20 }}>{em}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Input
            label="Goal name"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (errMsg) setErrMsg('');
            }}
            placeholder="e.g. Emergency Fund, MacBook, Goa Trip"
          />

          <Input
            label="Target amount"
            value={targetStr}
            onChangeText={(t) => {
              setTargetStr(t.replace(/[^0-9.]/g, ''));
              if (errMsg) setErrMsg('');
            }}
            keyboardType="decimal-pad"
            placeholder="50000"
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input
                label="Starting saved"
                value={startingStr}
                onChangeText={(t) => setStartingStr(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="0"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Monthly plan"
                value={monthlyStr}
                onChangeText={(t) => setMonthlyStr(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="5000"
              />
            </View>
          </View>

          {/* Target date */}
          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Target date (optional)
            </Text>
            <View style={styles.emojiRow}>
              <Chip
                label={targetDate || 'Pick date'}
                selected={Boolean(targetDate)}
                icon={<Calendar size={13} color={colors.inkMuted} />}
                onPress={() => dateSheetRef.current?.present()}
              />
              {targetDate ? <Chip label="Clear" onPress={() => setTargetDate('')} /> : null}
            </View>
          </View>

          {/* Color dots */}
          <View>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.inkMuted, marginBottom: 8 }}>
              Ring color
            </Text>
            <View style={styles.emojiRow}>
              {GOAL_COLORS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => {
                    triggerHaptic('select');
                    setColor(hex);
                  }}
                  style={[
                    styles.colorDot,
                    { backgroundColor: hex },
                    color === hex && styles.colorDotSelected,
                  ]}
                />
              ))}
            </View>
          </View>

          {errMsg ? (
            <Text variant="caption" color={colors.danger} style={{ fontFamily: fonts.bodySemiBold }}>
              {errMsg}
            </Text>
          ) : null}

          <Button
            title="Create goal"
            size="lg"
            fullWidth
            loading={mutation.isPending}
            disabled={mutation.isPending}
            onPress={() => mutation.mutate()}
          />
        </View>
      </Sheet>

      <QuickDateSheet
        sheetRef={dateSheetRef}
        mode="future"
        value={targetDate}
        onSelect={setTargetDate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  emojiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
});
