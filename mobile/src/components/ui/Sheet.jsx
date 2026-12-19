import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { Text } from './Text';

/**
 * Themed wrapper around @gorhom/bottom-sheet's BottomSheetModal.
 * @param {Object} props
 * @param {string} [props.title]
 * @param {string} [props.subtitle]
 * @param {Array<string | number>} [props.snapPoints]
 * @param {import('react').ReactNode} props.children
 */
export const Sheet = forwardRef(function Sheet(
  { title, subtitle, snapPoints, scrollable = false, children, onDismiss, ...rest },
  ref
) {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const resolvedSnapPoints = useMemo(() => snapPoints || ['50%'], [snapPoints]);

  const renderBackdrop = useCallback(
    (backdropProps) => (
      <BottomSheetBackdrop
        {...backdropProps}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.45}
      />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={resolvedSnapPoints}
      enableDynamicSizing={!snapPoints}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      onDismiss={onDismiss}
      backgroundStyle={{
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
      }}
      handleIndicatorStyle={{
        backgroundColor: colors.border,
        width: 44,
        height: 5,
      }}
      {...rest}
    >
      {scrollable ? (
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            {
              paddingHorizontal: spacing.lg,
              paddingBottom: Math.max(insets.bottom, spacing.lg) + 12,
            },
          ]}
        >
          {title ? (
            <View style={[styles.header, { marginBottom: spacing.base }]}>
              <Text variant="h3">{title}</Text>
              {subtitle ? (
                <Text variant="bodySmall" muted>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
          {children}
        </BottomSheetScrollView>
      ) : (
        <BottomSheetView
          style={[
            styles.content,
            {
              paddingHorizontal: spacing.lg,
              paddingBottom: Math.max(insets.bottom, spacing.lg),
            },
          ]}
        >
          {title ? (
            <View style={[styles.header, { marginBottom: spacing.base }]}>
              <Text variant="h3">{title}</Text>
              {subtitle ? (
                <Text variant="bodySmall" muted>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
          {children}
        </BottomSheetView>
      )}
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  content: {
    paddingTop: 6,
  },
  header: {
    gap: 4,
  },
});
