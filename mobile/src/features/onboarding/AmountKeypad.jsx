import { Delete } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AnimatedNumber, Chip, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];

/**
 * Custom fintech numeric keypad with animated big digits and quick increment chips.
 */
export const AmountKeypad = memo(function AmountKeypad({
  value = 0,
  currency = 'INR',
  subtitle,
  onChange,
  quickAdds = [5000, 10000],
}) {
  const { colors, fonts, radius } = useTheme();
  const [rawText, setRawText] = useState(value > 0 ? String(Math.round(value)) : '');

  useEffect(() => {
    const rounded = value > 0 ? String(Math.round(value)) : '';
    if (rounded !== rawText && Math.abs(Number(rawText || 0) - Number(value || 0)) >= 1) {
      setRawText(rounded);
    }
  }, [value, rawText]);

  const commitText = (nextStr) => {
    const cleaned = nextStr.replace(/[^0-9]/g, '').slice(0, 9);
    const trimmed = cleaned.replace(/^0+(?=\d)/, '');
    setRawText(trimmed);
    onChange?.(trimmed ? Number(trimmed) : 0);
  };

  const handleKeyPress = (key) => {
    triggerHaptic('tap');
    if (key === 'back') {
      commitText(rawText.slice(0, -1));
      return;
    }
    if (rawText.length >= 9) return;
    commitText(`${rawText}${key}`);
  };

  const handleQuickAdd = (delta) => {
    triggerHaptic('select');
    const next = Math.min(99999999, Math.round(Number(rawText || 0) + delta));
    commitText(String(next));
  };

  const handleClear = () => {
    triggerHaptic('select');
    commitText('');
  };

  const displayNum = rawText ? Number(rawText) : 0;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.displayBox,
          {
            backgroundColor: colors.brandSoft,
            borderColor: '#CBE8D6',
            borderRadius: radius.lg,
          },
        ]}
      >
        <AnimatedNumber
          value={displayNum}
          currency={currency}
          variant="display"
          color={colors.ink}
          duration={240}
        />
        {subtitle ? (
          <Text variant="caption" muted style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.quickRow}>
        {quickAdds.map((amt) => (
          <Chip
            key={amt}
            label={`+${formatCurrency(amt, { currency, compact: true })}`}
            tone="brand"
            onPress={() => handleQuickAdd(amt)}
            accessibilityLabel={`Add ${amt}`}
          />
        ))}
        {displayNum > 0 ? (
          <Chip label="Clear" tone="neutral" onPress={handleClear} accessibilityLabel="Clear amount" />
        ) : null}
      </View>

      <View style={styles.grid}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => handleKeyPress(key)}
            accessibilityRole="button"
            accessibilityLabel={key === 'back' ? 'Backspace' : `Digit ${key}`}
            style={({ pressed }) => [
              styles.keyBtn,
              {
                backgroundColor: pressed ? colors.brandSoft : colors.surfaceMuted,
                borderRadius: radius.md,
                borderColor: colors.border,
              },
            ]}
          >
            {key === 'back' ? (
              <Delete size={20} color={colors.ink} />
            ) : (
              <Text
                style={[
                  styles.keyText,
                  { fontFamily: fonts.displaySemiBold, color: colors.ink },
                ]}
              >
                {key}
              </Text>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  displayBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  keyBtn: {
    width: '31.5%',
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  keyText: {
    fontSize: 19,
  },
});
