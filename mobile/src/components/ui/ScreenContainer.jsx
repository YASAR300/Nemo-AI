import { ScrollView, StyleSheet, View } from 'react-native';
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

  const tabletWrapStyle = maxWidth
    ? { width: '100%', maxWidth, alignSelf: 'center', flexGrow: 1 }
    : { width: '100%', flexGrow: 1 };

  const content = scroll ? (
    keyboardAware ? (
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: hPad, paddingBottom: spacing.xxxl },
          contentContainerStyle,
        ]}
      >
        <View style={tabletWrapStyle}>{children}</View>
      </KeyboardAwareScrollView>
    ) : (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: hPad, paddingBottom: spacing.xxxl },
          contentContainerStyle,
        ]}
      >
        <View style={tabletWrapStyle}>{children}</View>
      </ScrollView>
    )
  ) : (
    <View style={[styles.flex, { paddingHorizontal: hPad }, tabletWrapStyle, contentContainerStyle]}>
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
