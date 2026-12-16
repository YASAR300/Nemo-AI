import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { getCategoryMeta } from '@/utils/categories';

/**
 * Rounded category icon tile using lucide-react-native icons and semantic colors.
 * @param {Object} props
 * @param {string} [props.slug]
 * @param {import('react').ComponentType<{ size?: number, color?: string }>} [props.icon]
 * @param {string} [props.color]
 * @param {number} [props.size=42]
 */
export function CategoryIcon({ slug = 'other_expense', icon, color, size = 42, style }) {
  const { radius } = useTheme();
  const meta = getCategoryMeta(slug);
  const IconComp = icon || meta.icon;
  const tint = color || meta.color;
  const iconSize = Math.round(size * 0.48);

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.min(radius.md, Math.round(size * 0.34)),
          backgroundColor: `${tint}1C`,
        },
        style,
      ]}
    >
      <IconComp size={iconSize} color={tint} strokeWidth={2.2} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
