import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

/**
 * Root screen wrapper handling safe areas, themed background, scrolling, and keyboard avoidance.
 * @param {Object} props
 * @param {boolean} [props.scroll=true]
 * @param {boolean} [props.keyboardAware=false]
 * @param {Array<'top'|'bottom'|'left'|'right'>} [props.edges=['top','left','right']]
 * @param {import('react').ReactNode} [props.header]
 * @param {number} [props.paddingHorizontal]
 */
export function ScreenContainer({
  children,
  scroll = true,
  keyboardAware = false,
  edges = ['top', 'left', 'right'],
  header,
  paddingHorizontal,
  maxWidth = 520,
  contentContainerStyle,
  style,
}) {
  const { colors, spacing } = useTheme();
  const hPad = typeof paddingHorizontal === 'number' ? paddingHorizontal : spacing.lg;

  const flatStyle = StyleSheet.flatten(contentContainerStyle) || {};
  const { gap, rowGap, ...scrollContainerRest } = flatStyle;
  const innerGapStyle =
    gap !== undefined || rowGap !== undefined
      ? { ...(gap !== undefined ? { gap } : {}), ...(rowGap !== undefined ? { rowGap } : {}) }
      : {};

  const tabletWrapStyle = maxWidth
    ? { width: '100%', maxWidth, alignSelf: 'center', flexGrow: 1, ...innerGapStyle }
    : { width: '100%', flexGrow: 1, ...innerGapStyle };

  const content = scroll ? (
    <KeyboardAwareScrollView
      bottomOffset={keyboardAware ? 56 : 44}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: hPad, paddingBottom: spacing.xxxl },
        scrollContainerRest,
      ]}
    >
      <View style={tabletWrapStyle}>{children}</View>
    </KeyboardAwareScrollView>
  ) : (
    <View style={[styles.flex, { paddingHorizontal: hPad }, tabletWrapStyle, scrollContainerRest]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }, style]}>
      {header}
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 12,
  },
});
