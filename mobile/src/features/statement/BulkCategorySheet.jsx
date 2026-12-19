import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { forwardRef, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryIcon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Bottom sheet for bulk-changing category on multi-selected transactions.
 */
export const BulkCategorySheet = forwardRef(function BulkCategorySheet(
  { selectedCount, categories = [], onSelectCategory },
  ref
) {
  const { colors, fonts, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={['68%']}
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
      >
        <View style={styles.header}>
          <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
            Update category for {selectedCount} {selectedCount === 1 ? 'item' : 'items'}
          </Text>
          <Text variant="caption" muted>
            Tap any category below to apply it to all selected transactions.
          </Text>
        </View>

        <View style={styles.grid}>
          {categories.map((cat) => (
            <Pressable
              key={cat.slug}
              onPress={() => {
                triggerHaptic('select');
                onSelectCategory?.(cat);
              }}
              style={({ pressed }) => [
                styles.tile,
                {
                  borderRadius: radius.md,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <CategoryIcon slug={cat.slug} size={32} />
              <Text
                variant="caption"
                numberOfLines={1}
                style={{ fontFamily: fonts.bodySemiBold, flex: 1 }}
              >
                {cat.name}
              </Text>
            </Pressable>
          ))}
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
});
