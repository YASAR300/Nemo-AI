import { Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Visual badge differentiating confirmed "Actual" figures from projected "Estimate" figures.
 * @param {{ basis?: 'actual' | 'estimate', compact?: boolean, inverted?: boolean, onPress?: () => void }} props
 */
export function BasisBadge({
  basis = 'estimate',
  compact = false,
  inverted = false,
  onPress,
}) {
  const { colors, fonts } = useTheme();
  const isActual = basis === 'actual';

  const actualBg = inverted ? 'rgba(232, 247, 239, 0.2)' : colors.brandSoft;
  const actualFg = inverted ? colors.brandSoft : colors.brandDark;
  const actualDot = inverted ? colors.accent : colors.brand;

  const estBg = inverted ? 'rgba(255, 255, 255, 0.08)' : colors.surfaceMuted;
  const estBorder = inverted ? 'rgba(255, 255, 255, 0.36)' : colors.border;
  const estFg = inverted ? 'rgba(255, 255, 255, 0.88)' : colors.inkMuted;

  const content = (
    <View
      style={[
        styles.pill,
        compact && styles.pillCompact,
        isActual
          ? { backgroundColor: actualBg }
          : {
              backgroundColor: estBg,
              borderColor: estBorder,
              borderWidth: 1,
              borderStyle: 'dashed',
            },
      ]}
    >
      {isActual ? (
        <View style={[styles.dot, { backgroundColor: actualDot }]} />
      ) : (
        <Sparkles size={compact ? 9 : 10} color={estFg} strokeWidth={2.2} />
      )}
      <Text
        numberOfLines={1}
        style={{
          fontFamily: fonts.bodySemiBold,
          fontSize: compact ? 10 : 11,
          lineHeight: compact ? 13 : 14,
          color: isActual ? actualFg : estFg,
        }}
      >
        {isActual ? 'Actual' : 'Estimate'}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${isActual ? 'Actual' : 'Estimate'} figure info`}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  pillCompact: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
