import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

/**
 * User avatar supporting image URI or initials fallback with optional status dot.
 * @param {Object} props
 * @param {string} [props.name]
 * @param {string} [props.uri]
 * @param {number} [props.size=44]
 * @param {boolean} [props.online=false]
 */
export function Avatar({ name = 'Nemo User', uri, size = 44, online = false, style }) {
  const { colors, fonts } = useTheme();

  const initials = String(name || 'N')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.brandSoft,
          borderColor: colors.brand,
        },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Text
          style={{
            fontFamily: fonts.displaySemiBold,
            fontSize: Math.round(size * 0.36),
            color: colors.brandDark,
          }}
        >
          {initials}
        </Text>
      )}
      {online ? (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: colors.success,
              borderColor: colors.surface,
              width: Math.max(10, Math.round(size * 0.24)),
              height: Math.max(10, Math.round(size * 0.24)),
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    borderRadius: 999,
    borderWidth: 2,
  },
});
