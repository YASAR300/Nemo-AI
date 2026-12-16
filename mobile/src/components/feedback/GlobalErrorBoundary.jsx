import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Nemo } from '@/components/nemo';
import { Button, Card, Text } from '@/components/ui';
import { getTheme } from '@/theme';

/**
 * Global React error boundary rendering a friendly Nemo "worried" recovery screen.
 */
export class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Something unexpected happened.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const theme = getTheme('light');

    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
        <View style={styles.center}>
          <Card padding={theme.spacing.xl} elevation="md" style={styles.card}>
            <View style={styles.inner}>
              <Nemo expression="worried" mood="worried" size={110} interactive={false} />
              <Text variant="h2" align="center">
                Nemo hit a bump
              </Text>
              <Text variant="bodySmall" muted align="center">
                {this.state.message || 'An unexpected error occurred while rendering this screen.'}
              </Text>
              <Button title="Try again" fullWidth onPress={this.handleReset} />
            </View>
          </Card>
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
  },
  inner: {
    alignItems: 'center',
    gap: 12,
  },
});
