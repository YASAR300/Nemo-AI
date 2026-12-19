import { Pencil } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Animated captured-fields chip tray. Tapping any chip lets the user correct it directly.
 */
export function CapturedChipsTray({ chips = [], onPressChip }) {
  const { colors, fonts, radius } = useTheme();
  if (!chips.length) return null;

  return (
    <View style={styles.wrap}>
      <Text variant="caption" muted style={{ fontFamily: fonts.bodyBold, fontSize: 11 }}>
        CAPTURED SO FAR (TAP TO EDIT)
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {chips.map((chip) => (
          <Animated.View
            key={`${chip.key}-${chip.label}`}
            entering={ZoomIn.springify().damping(14).stiffness(190)}
          >
            <Pressable
              onPress={() => {
                triggerHaptic('select');
                onPressChip?.(chip);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Edit captured value ${chip.label}`}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: colors.brandSoft,
                  borderColor: '#BBE4CC',
                  borderRadius: radius.pill,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
                {chip.label}
              </Text>
              <Pencil size={11} color={colors.brandDark} />
            </Pressable>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: 6,
  },
  scrollRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
});
