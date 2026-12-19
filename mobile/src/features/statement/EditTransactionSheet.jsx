import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Trash2 } from 'lucide-react-native';
import { forwardRef, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AmountInput,
  Button,
  CategoryIcon,
  Input,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Bottom sheet for editing an extracted transaction or adding a missing transaction.
 */
export const EditTransactionSheet = forwardRef(function EditTransactionSheet(
  { transaction, categories = [], currency = 'INR', onSave, onDelete, saving },
  ref
) {
  const { colors, fonts, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const isCreate = !transaction?.id;

  const [type, setType] = useState('expense');
  const [amountStr, setAmountStr] = useState('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [occurredOn, setOccurredOn] = useState('');
  const [categorySlug, setCategorySlug] = useState('other_expense');
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    setErrorText('');
    if (transaction?.id) {
      const nextType = transaction.type === 'income' ? 'income' : 'expense';
      setType(nextType);
      setAmountStr(String(transaction.amount ?? ''));
      setMerchant(transaction.merchant || '');
      setDescription(transaction.description || '');
      setOccurredOn(transaction.occurredOn || new Date().toISOString().slice(0, 10));
      setCategorySlug(
        transaction.categorySlug || (nextType === 'income' ? 'other_income' : 'other_expense')
      );
    } else {
      setType('expense');
      setAmountStr('');
      setMerchant('');
      setDescription('');
      setOccurredOn(new Date().toISOString().slice(0, 10));
      setCategorySlug('dining');
    }
  }, [transaction]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const handleTypeChange = (next) => {
    setType(next);
    const matching = categories.filter((c) => c.type === next);
    if (!matching.some((c) => c.slug === categorySlug)) {
      setCategorySlug(matching[0]?.slug || (next === 'income' ? 'other_income' : 'other_expense'));
    }
  };

  const handleSubmit = () => {
    const amount = Number(amountStr.replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorText('Enter a valid amount greater than 0.');
      return;
    }
    if (!description.trim()) {
      setErrorText('Please enter a description.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn.trim())) {
      setErrorText('Date must be formatted as YYYY-MM-DD.');
      return;
    }

    const cat = categories.find((c) => c.slug === categorySlug);
    onSave?.({
      id: transaction?.id || null,
      type,
      amount,
      merchant: merchant.trim() || description.trim().slice(0, 60),
      description: description.trim(),
      occurredOn: occurredOn.trim(),
      categoryId: cat?.id || null,
      categorySlug,
    });
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={['86%']}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
      }}
      handleIndicatorStyle={{ backgroundColor: colors.border, width: 44, height: 5 }}
    >
      <BottomSheetScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: spacing.lg, paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
            {isCreate ? 'Add missing transaction' : 'Edit transaction'}
          </Text>
          <Text variant="caption" muted>
            Fix any amount, date, merchant, or category before importing.
          </Text>
        </View>

        <SegmentedControl
          value={type}
          onChange={handleTypeChange}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
        />

        <AmountInput
          label="Amount"
          value={amountStr}
          onChangeText={setAmountStr}
          currency={currency}
        />

        <Input
          label="Merchant / Payee"
          value={merchant}
          onChangeText={setMerchant}
          placeholder="e.g. Swiggy, Uber, Landlord"
        />

        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Statement narration"
        />

        <Input
          label="Date (YYYY-MM-DD)"
          value={occurredOn}
          onChangeText={setOccurredOn}
          placeholder="2026-03-15"
        />

        <View style={styles.catSection}>
          <Text variant="label" muted>
            Category
          </Text>
          <View style={styles.catGrid}>
            {filteredCategories.map((cat) => {
              const active = cat.slug === categorySlug;
              return (
                <Pressable
                  key={cat.slug}
                  onPress={() => {
                    triggerHaptic('select');
                    setCategorySlug(cat.slug);
                  }}
                  style={[
                    styles.catTile,
                    {
                      borderRadius: radius.md,
                      borderColor: active ? colors.brand : colors.border,
                      backgroundColor: active ? colors.brandSoft : colors.surfaceMuted,
                    },
                  ]}
                >
                  <CategoryIcon slug={cat.slug} size={30} />
                  <Text
                    variant="caption"
                    numberOfLines={1}
                    style={{
                      fontFamily: active ? fonts.bodyBold : fonts.bodyMedium,
                      color: active ? colors.brandDark : colors.ink,
                      fontSize: 11,
                    }}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {errorText ? (
          <Text variant="caption" color={colors.danger}>
            {errorText}
          </Text>
        ) : null}

        <View style={styles.footer}>
          <Button
            title={isCreate ? 'Add transaction' : 'Save changes'}
            size="lg"
            fullWidth
            loading={saving}
            onPress={handleSubmit}
          />
          {!isCreate && onDelete ? (
            <Button
              title="Remove from import"
              variant="ghost"
              size="md"
              fullWidth
              leftIcon={<Trash2 size={16} color={colors.danger} />}
              onPress={() => onDelete(transaction)}
            />
          ) : null}
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingTop: 6,
  },
  header: {
    gap: 3,
  },
  catSection: {
    gap: 8,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderWidth: 1.5,
  },
  footer: {
    gap: 8,
    marginTop: 6,
  },
});
