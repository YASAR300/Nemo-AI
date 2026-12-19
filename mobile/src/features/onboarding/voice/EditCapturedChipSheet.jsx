import { ArrowUpRight } from 'lucide-react-native';
import { forwardRef, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AmountInput, Button, Input, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Quick edit sheet when a user taps a captured chip inside Talk to Nemo.
 */
export const EditCapturedChipSheet = forwardRef(function EditCapturedChipSheet(
  { chip, currency = 'INR', onApplyCorrection, onJumpToManualChapter, saving },
  ref
) {
  const { colors } = useTheme();
  const [textVal, setTextVal] = useState('');

  const isNumericChip = Boolean(
    chip &&
      (chip.key === 'primaryIncome' ||
        chip.key === 'currentSavings' ||
        chip.key.startsWith('exp_') ||
        chip.key.startsWith('debt_'))
  );

  useEffect(() => {
    if (!chip) return;
    if (isNumericChip && chip.rawAmount !== undefined) {
      setTextVal(String(chip.rawAmount || ''));
    } else {
      setTextVal(chip.rawValue || '');
    }
  }, [chip, isNumericChip]);

  const handleSave = () => {
    if (!chip) return;
    onApplyCorrection?.(chip, textVal.trim());
  };

  return (
    <Sheet
      ref={ref}
      title={chip ? `Edit ${chip.title || chip.label}` : 'Edit value'}
      subtitle="Correct this directly or jump to its manual chapter."
      snapPoints={['54%']}
    >
      <View style={styles.body}>
        {isNumericChip ? (
          <AmountInput
            label="Updated monthly / total amount"
            value={textVal}
            onChangeText={setTextVal}
            currency={currency}
          />
        ) : (
          <Input
            label="Updated value"
            value={textVal}
            onChangeText={setTextVal}
            placeholder="Enter corrected detail"
          />
        )}

        <Button
          title="Save correction"
          size="lg"
          fullWidth
          loading={saving}
          disabled={!textVal.trim()}
          onPress={handleSave}
        />

        {typeof chip?.chapter === 'number' ? (
          <Button
            title="Edit in manual chapter"
            variant="ghost"
            size="md"
            fullWidth
            rightIcon={<ArrowUpRight size={16} color={colors.brandDark} />}
            onPress={() => onJumpToManualChapter?.(chip.chapter)}
          />
        ) : null}
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
});
