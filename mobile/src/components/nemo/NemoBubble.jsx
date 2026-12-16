import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Chip, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Nemo speech bubble with SVG tail, typewriter reveal, rich text segments, and quick-reply chips.
 * @param {Object} props
 * @param {string} [props.text]
 * @param {Array<{ text: string, bold?: boolean, accent?: boolean }>} [props.segments]
 * @param {'top' | 'left' | 'bottom' | 'none'} [props.tail='top']
 * @param {boolean} [props.typewriter=true]
 * @param {number} [props.speedMs=18]
 * @param {Array<{ label: string, value?: string }>} [props.chips]
 * @param {(chip: { label: string, value?: string }) => void} [props.onChipPress]
 */
export function NemoBubble({
  text = '',
  segments,
  tail = 'top',
  typewriter = true,
  speedMs = 18,
  chips = [],
  onChipPress,
  style,
}) {
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const reducedMotion = useReducedMotion();

  const normalizedSegments = useMemo(() => {
    if (Array.isArray(segments) && segments.length > 0) return segments;
    return [{ text: String(text || '') }];
  }, [segments, text]);

  const totalLength = useMemo(
    () => normalizedSegments.reduce((sum, seg) => sum + (seg.text?.length || 0), 0),
    [normalizedSegments]
  );

  const [visibleChars, setVisibleChars] = useState(
    typewriter && !reducedMotion ? 0 : totalLength
  );

  useEffect(() => {
    if (!typewriter || reducedMotion) {
      setVisibleChars(totalLength);
      return;
    }
    setVisibleChars(0);
    if (totalLength === 0) return;

    const timer = setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= totalLength) {
          clearInterval(timer);
          return totalLength;
        }
        return prev + 1;
      });
    }, speedMs);

    return () => clearInterval(timer);
  }, [totalLength, typewriter, speedMs, reducedMotion]);

  let remaining = visibleChars;
  const renderedSegments = normalizedSegments.map((seg, idx) => {
    const content = seg.text || '';
    const slice = remaining > 0 ? content.slice(0, remaining) : '';
    remaining = Math.max(0, remaining - content.length);
    if (!slice) return null;

    return (
      <Text
        key={idx}
        variant="body"
        style={{
          fontFamily: seg.bold || seg.accent ? fonts.bodyBold : fonts.bodyRegular,
          color: seg.accent ? colors.brandDark : colors.ink,
        }}
      >
        {slice}
      </Text>
    );
  });

  const finishedTyping = visibleChars >= totalLength;

  return (
    <View style={[styles.wrap, style]}>
      {tail === 'top' ? (
        <View style={styles.tailTop}>
          <Svg width={22} height={12} viewBox="0 0 22 12">
            <Path d="M0 12 L11 0 L22 12 Z" fill={colors.surface} />
            <Path d="M0 12 L11 0 L22 12" stroke={colors.border} strokeWidth="1.2" fill="none" />
          </Svg>
        </View>
      ) : null}

      <View
        style={[
          styles.bubble,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.base,
            paddingVertical: spacing.md + 2,
          },
          shadows.sm,
        ]}
      >
        <Text variant="body" style={styles.paragraph}>
          {renderedSegments}
        </Text>

        {finishedTyping && chips.length > 0 ? (
          <View style={[styles.chipsRow, { marginTop: spacing.md }]}>
            {chips.map((chip, idx) => (
              <Chip
                key={chip.value || chip.label || idx}
                label={chip.label}
                onPress={() => onChipPress?.(chip)}
              />
            ))}
          </View>
        ) : null}
      </View>

      {tail === 'bottom' ? (
        <View style={styles.tailBottom}>
          <Svg width={22} height={12} viewBox="0 0 22 12">
            <Path d="M0 0 L11 12 L22 0 Z" fill={colors.surface} />
            <Path d="M0 0 L11 12 L22 0" stroke={colors.border} strokeWidth="1.2" fill="none" />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  tailTop: {
    alignItems: 'center',
    marginBottom: -1,
    zIndex: 2,
  },
  tailBottom: {
    alignItems: 'center',
    marginTop: -1,
    zIndex: 2,
  },
  bubble: {
    borderWidth: 1,
  },
  paragraph: {
    lineHeight: 22,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
