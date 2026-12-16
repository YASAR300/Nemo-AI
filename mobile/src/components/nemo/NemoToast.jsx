import { StyleSheet, View } from 'react-native';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { Nemo } from './Nemo';

/**
 * Companion-themed toast/callout banner with mini animated Nemo.
 * @param {Object} props
 * @param {string} [props.expression='happy']
 * @param {string} props.title
 * @param {string} [props.message]
 */
export function NemoToast({ expression = 'happy', title, message, style }) {
  const { fonts, spacing } = useTheme();

  return (
    <Card variant="glass" elevation="md" padding={spacing.md} style={style}>
      <View style={styles.row}>
        <Nemo expression={expression} size={46} interactive={false} />
        <View style={styles.copy}>
          <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
            {title}
          </Text>
          {message ? (
            <Text variant="caption" muted>
              {message}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
