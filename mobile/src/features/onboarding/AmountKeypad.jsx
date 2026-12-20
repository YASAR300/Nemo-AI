import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Chip, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency, getCurrencySymbol } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Large tabular amount display powered by the native mobile number keyboard (decimal-pad)
 * plus optional quick-add increment chips.
 */
export const AmountKeypad = memo(function AmountKeypad({
  value = 0,
  currency = 'INR',
  subtitle,
  onChange,
  quickAdds = [5000, 10000],
  autoFocus = false,
}) {
  const { colors, fonts, radius } = useTheme();
  const inputRef = useRef(null);
  const symbol = getCurrencySymbol(currency);

  const [rawText, setRawText] = useState(value > 0 ? String(value) : '');

  useEffect(() => {
    const incomingNum = Number(value || 0);
    const currentNum = Number(rawText || 0);
    if (incomingNum !== currentNum) {
      setRawText(incomingNum > 0 ? String(incomingNum) : '');
    }
  }, [value, rawText]);

  const commitText = (nextStr) => {
    const cleaned = String(nextStr || '').replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    const bounded = normalized.slice(0, 11);
    const trimmed = bounded.replace(/^0+(?=\d)/, '');
    setRawText(trimmed);
    const num = Number(trimmed);
    onChange?.(Number.isFinite(num) && num > 0 ? num : 0);
  };

  const handleQuickAdd = (delta) => {
    triggerHaptic('select');
    const next = Math.min(99999999, Math.round((Number(rawText || 0) + delta) * 100) / 100);
    commitText(String(next));
  };

  const handleClear = () => {
    triggerHaptic('select');
    commitText('');
    inputRef.current?.focus();
  };

  const displayNum = Number(rawText || 0);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => inputRef.current?.focus()}
        accessibilityRole="button"
        accessibilityLabel="Enter amount"
        style={[
          styles.displayBox,
          {
            backgroundColor: colors.brandSoft,
            borderColor: '#CBE8D6',
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={styles.inputRow}>
          <Text
            style={{
              fontFamily: fonts.displaySemiBold,
              fontSize: 32,
              lineHeight: 38,
              color: colors.brandDark,
            }}
          >
            {symbol}
          </Text>
          <TextInput
            ref={inputRef}
            value={rawText}
            onChangeText={commitText}
            keyboardType="decimal-pad"
            returnKeyType="done"
            autoFocus={autoFocus}
            placeholder="0"
            placeholderTextColor={colors.inkMuted}
            selectionColor={colors.brandDark}
            style={[
              styles.amountInput,
              {
                fontFamily: fonts.displayBold,
                color: colors.ink,
              },
            ]}
          />
        </View>

        {subtitle ? (
          <Text variant="caption" muted style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.quickRow}>
        {quickAdds.map((amt) => (
          <Chip
            key={amt}
            label={`+${formatCurrency(amt, { currency, compact: true })}`}
            onPress={() => handleQuickAdd(amt)}
          />
        ))}
        {displayNum > 0 ? <Chip label="Clear" onPress={handleClear} /> : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  displayBox: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  amountInput: {
    fontSize: 36,
    lineHeight: 42,
    minWidth: 64,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
});
