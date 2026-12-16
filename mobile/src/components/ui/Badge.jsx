import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

/**
 * Semantic status pill badge.
 * @param {Object} props
 * @param {string} props.label
 * @param {'brand' | 'accent' | 'success' | 'warning' | 'danger' | 'blush' | 'neutral'} [props.tone='brand']
 * @param {boolean} [props.dot=false]
 * @param {import('react').ReactNode} [props.icon]
 */
export function Badge({ label, tone = 'brand', dot = false, icon, style }) {
  const { colors, fonts, radius, spacing } = useTheme();

  const toneMap = {
    brand: { bg: colors.brandSoft, fg: colors.brandDark },
    accent: { bg: colors.accentSoft, fg: colors.ink },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    blush: { bg: colors.blushSoft, fg: colors.blush },
    neutral: { bg: colors.surfaceMuted, fg: colors.inkMuted },
  };

  const palette = toneMap[tone] || toneMap.brand;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          paddingVertical: 5,
        },
        style,
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: palette.fg }]} /> : null}
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text
        variant="caption"
        style={{
          fontFamily: fonts.bodyBold,
          color: palette.fg,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
