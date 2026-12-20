import { Text as RNText } from 'react-native';
import { useTheme } from '@/theme';

/**
 * Themed typography primitive supporting Nemo's full type scale.
 * @param {Object} props
 * @param {'display' | 'h1' | 'h2' | 'h3' | 'body' | 'bodySmall' | 'caption' | 'label' | 'numeric'} [props.variant='body']
 * @param {string} [props.color]
 * @param {boolean} [props.muted=false]
 * @param {boolean} [props.tabular=false]
 * @param {'left' | 'center' | 'right'} [props.align]
 * @param {import('react-native').TextStyle | Array} [props.style]
 */
export function Text({
  variant = 'body',
  color,
  muted = false,
  tabular = false,
  align,
  style,
  children,
  ...rest
}) {
  const { colors, typography } = useTheme();
  const baseStyle = typography[variant] || typography.body;
  const resolvedColor = color || (muted ? colors.inkMuted : colors.ink);

  return (
    <RNText
      maxFontSizeMultiplier={1.35}
      style={[
        baseStyle,
        { color: resolvedColor },
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
