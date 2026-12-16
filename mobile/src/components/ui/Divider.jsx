import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

/**
 * Hairline divider with optional centered label.
 * @param {Object} props
 * @param {string} [props.label]
 */
export function Divider({ label, style }) {
  const { colors, spacing } = useTheme();

  if (!label) {
    return <View style={[styles.line, { backgroundColor: colors.border }, style]} />;
  }

  return (
    <View style={[styles.row, { gap: spacing.md }, style]}>
      <View style={[styles.flexLine, { backgroundColor: colors.border }]} />
      <Text variant="caption" muted>
        {label}
      </Text>
      <View style={[styles.flexLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  flexLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
});
