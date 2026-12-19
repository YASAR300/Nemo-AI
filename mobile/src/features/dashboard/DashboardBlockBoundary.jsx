import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AlertTriangle, RotateCcw } from 'lucide-react-native';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';

class BlockBoundaryInner extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error contained to this dashboard card only
  }

  handleReset = () => {
    this.setState({ hasError: false });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <FallbackCard
          title={this.props.title || 'Section unavailable'}
          onRetry={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}

function FallbackCard({ title, onRetry }) {
  const { colors, spacing } = useTheme();
  return (
    <Card
      variant="solid"
      elevation="sm"
      padding={14}
      style={{
        marginBottom: spacing.base,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View style={styles.row}>
        <View style={[styles.iconBox, { backgroundColor: colors.warningSoft }]}>
          <AlertTriangle size={18} color={colors.warning} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 14, color: colors.ink }}>{title}</Text>
          <Text variant="caption" color={colors.inkMuted}>
            This card hit a snag while rendering.
          </Text>
        </View>
        <Pressable
          onPress={onRetry}
          style={[styles.retryBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <RotateCcw size={14} color={colors.ink} />
          <Text variant="caption" style={{ fontWeight: '600' }}>
            Retry
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

/**
 * Isolates rendering errors to a single dashboard card so one widget never blanks the screen.
 * @param {{ title?: string, onRetry?: () => void, children: React.ReactNode }} props
 */
export function DashboardBlockBoundary({ title, onRetry, children }) {
  return (
    <BlockBoundaryInner title={title} onRetry={onRetry}>
      {children}
    </BlockBoundaryInner>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
