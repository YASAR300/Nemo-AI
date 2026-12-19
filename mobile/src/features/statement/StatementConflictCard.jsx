import { Check, Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Badge, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * "Nemo noticed" comparison card shown when statement averages differ from onboarding answers.
 */
export function StatementConflictCard({
  conflicts,
  choices,
  onSelectChoice,
  currency = 'INR',
}) {
  const { colors, fonts, radius } = useTheme();
  if (!conflicts || conflicts.length === 0) return null;

  return (
    <Card padding={16} elevation="sm" style={{ borderColor: '#F6DCA7', backgroundColor: '#FFFDF7' }}>
      <View style={styles.wrap}>
        <View style={styles.headerRow}>
          <Nemo expression="surprised" size={56} interactive={false} />
          <View style={styles.headerCopy}>
            <View style={styles.titleLine}>
              <Sparkles size={14} color={colors.warning} />
              <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
                Nemo noticed a difference
              </Text>
            </View>
            <Text variant="caption" muted>
              Your statement numbers differ from your onboarding estimates. Choose which values to keep:
            </Text>
          </View>
        </View>

        <View style={styles.list}>
          {conflicts.map((conflict) => {
            const selected = choices[conflict.id] || 'statement';
            return (
              <View
                key={conflict.id}
                style={[
                  styles.conflictRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={styles.conflictHead}>
                  <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
                    {conflict.label}
                  </Text>
                  <Badge label="Compare" tone="warning" />
                </View>

                <View style={styles.optionsRow}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('select');
                      onSelectChoice(conflict.id, 'onboarding');
                    }}
                    style={[
                      styles.choiceBtn,
                      {
                        borderRadius: radius.sm,
                        borderColor: selected === 'onboarding' ? colors.ink : colors.border,
                        backgroundColor:
                          selected === 'onboarding' ? colors.surfaceMuted : colors.surface,
                      },
                    ]}
                  >
                    <View style={styles.choiceTop}>
                      <Text variant="caption" muted style={{ fontSize: 11 }}>
                        Keep onboarding
                      </Text>
                      {selected === 'onboarding' ? <Check size={13} color={colors.ink} /> : null}
                    </View>
                    <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
                      {formatCurrency(conflict.onboardingValue, { currency })}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      triggerHaptic('select');
                      onSelectChoice(conflict.id, 'statement');
                    }}
                    style={[
                      styles.choiceBtn,
                      {
                        borderRadius: radius.sm,
                        borderColor: selected === 'statement' ? colors.brand : colors.border,
                        backgroundColor:
                          selected === 'statement' ? colors.brandSoft : colors.surface,
                      },
                    ]}
                  >
                    <View style={styles.choiceTop}>
                      <Text
                        variant="caption"
                        style={{
                          fontSize: 11,
                          color: selected === 'statement' ? colors.brandDark : colors.inkMuted,
                        }}
                      >
                        Use statement
                      </Text>
                      {selected === 'statement' ? (
                        <Check size={13} color={colors.brandDark} />
                      ) : null}
                    </View>
                    <Text
                      variant="bodySmall"
                      style={{
                        fontFamily: fonts.bodyBold,
                        color: selected === 'statement' ? colors.brandDark : colors.ink,
                      }}
                    >
                      {formatCurrency(conflict.statementValue, { currency })}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  list: {
    gap: 10,
  },
  conflictRow: {
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  conflictHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBtn: {
    flex: 1,
    padding: 10,
    borderWidth: 1.5,
    gap: 4,
  },
  choiceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
