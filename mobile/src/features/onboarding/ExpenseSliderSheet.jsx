import { Check, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { AmountInput, Button, Input, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { POPULAR_SUBSCRIPTIONS } from './constants';

function FintechSlider({ value, max, step = 100, onChange }) {
  const { colors, shadows } = useTheme();
  const [trackWidth, setTrackWidth] = useState(260);
  const ratio = useSharedValue(max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);

  useEffect(() => {
    ratio.value = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  }, [value, max, ratio]);

  const emitRatio = (nextRatio) => {
    const raw = nextRatio * max;
    const snapped = Math.round(raw / step) * step;
    onChange(Math.min(max, Math.max(0, snapped)));
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      const next = Math.min(1, Math.max(0, e.x / Math.max(trackWidth, 1)));
      ratio.value = next;
      runOnJS(emitRatio)(next);
    })
    .onEnd(() => {
      runOnJS(triggerHaptic)('select');
    });

  const tap = Gesture.Tap().onEnd((e) => {
    const next = Math.min(1, Math.max(0, e.x / Math.max(trackWidth, 1)));
    ratio.value = next;
    runOnJS(emitRatio)(next);
    runOnJS(triggerHaptic)('select');
  });

  const composed = Gesture.Race(pan, tap);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${ratio.value * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ratio.value * Math.max(trackWidth - 26, 0) }],
  }));

  return (
    <GestureDetector gesture={composed}>
      <View
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        style={styles.sliderHitArea}
        accessibilityRole="adjustable"
        accessibilityLabel={`Monthly estimate slider, current ${value}`}
      >
        <View style={[styles.sliderTrack, { backgroundColor: colors.surfaceMuted }]}>
          <Animated.View style={[styles.sliderFill, { backgroundColor: colors.brand }, fillStyle]} />
        </View>
        <Animated.View
          style={[
            styles.sliderThumb,
            shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.brandDark },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

/**
 * Sheet opened when tapping a Chapter 3 expense card. Supports slider, exact AmountInput,
 * "Not applicable", and quick-add Subscriptions synced to recurring_items.
 */
export function ExpenseSliderSheet({
  sheetRef,
  category,
  entry,
  currency = 'INR',
  subscriptions = [],
  onSaveEstimate,
  onUpsertSubscription,
  onRemoveSubscription,
}) {
  const { colors, fonts, radius } = useTheme();
  const [amount, setAmount] = useState(0);
  const [na, setNa] = useState(false);

  useEffect(() => {
    if (!category) return;
    setAmount(Number(entry?.amount || 0));
    setNa(Boolean(entry?.na));
  }, [category, entry]);

  if (!category) return null;

  const isSubs = category.key === 'subscriptions';
  const subsTotal = subscriptions.reduce((s, item) => s + Number(item.amount || 0), 0);

  const handleSave = () => {
    triggerHaptic('success');
    const finalAmt = isSubs && subscriptions.length > 0 && amount === 0 ? subsTotal : amount;
    onSaveEstimate?.(category.key, {
      amount: na ? 0 : Math.max(0, Number(finalAmt || 0)),
      na,
    });
    sheetRef.current?.dismiss();
  };

  const handleMarkNA = () => {
    triggerHaptic('select');
    setNa(true);
    setAmount(0);
    onSaveEstimate?.(category.key, { amount: 0, na: true });
    sheetRef.current?.dismiss();
  };

  const togglePopularSub = async (service) => {
    const existing = subscriptions.find((s) => s.serviceKey === service.key);
    triggerHaptic('select');
    if (existing) {
      await onRemoveSubscription?.(service.key);
      const nextSum = Math.max(0, subsTotal - existing.amount);
      setAmount(nextSum);
      setNa(false);
    } else {
      await onUpsertSubscription?.({
        serviceKey: service.key,
        name: service.name,
        amount: service.defaultAmount,
      });
      setAmount(subsTotal + service.defaultAmount);
      setNa(false);
    }
  };

  return (
    <Sheet
      ref={sheetRef}
      title={category.label}
      subtitle={
        isSubs
          ? 'Tap popular services or enter your monthly total'
          : 'Drag the slider or type your monthly estimate'
      }
      snapPoints={isSubs ? ['82%'] : ['56%']}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.sheetScroll}
      >
        <AmountInput
          label="Monthly estimate"
          value={amount > 0 ? String(Math.round(amount)) : ''}
          currency={currency}
          onChangeText={(txt) => {
            setNa(false);
            setAmount(txt ? Number(txt) || 0 : 0);
          }}
        />

        <View style={styles.sliderWrap}>
          <FintechSlider
            value={Math.min(amount, category.max)}
            max={category.max}
            step={category.step}
            onChange={(val) => {
              setNa(false);
              setAmount(val);
            }}
          />
          <View style={styles.scaleRow}>
            <Text variant="caption" muted>
              {formatCurrency(0, { currency, compact: true })}
            </Text>
            <Text variant="caption" muted>
              {formatCurrency(category.max, { currency, compact: true })}
            </Text>
          </View>
        </View>

        {isSubs ? (
          <View style={styles.subsSection}>
            <Text variant="label" muted>
              Quick-add popular subscriptions (saved as recurring items)
            </Text>
            <View style={styles.subsList}>
              {POPULAR_SUBSCRIPTIONS.map((service) => {
                const active = subscriptions.find((s) => s.serviceKey === service.key);
                return (
                  <View
                    key={service.key}
                    style={[
                      styles.subRow,
                      {
                        backgroundColor: active ? colors.brandSoft : colors.surfaceMuted,
                        borderColor: active ? colors.brand : colors.border,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => togglePopularSub(service)}
                      style={styles.subLeft}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: Boolean(active) }}
                      accessibilityLabel={`${service.name} subscription`}
                    >
                      <View
                        style={[
                          styles.subCheck,
                          {
                            backgroundColor: active ? colors.brandDark : colors.surface,
                            borderColor: active ? colors.brandDark : colors.border,
                          },
                        ]}
                      >
                        {active ? (
                          <Check size={12} color={colors.white} strokeWidth={3} />
                        ) : (
                          <Plus size={12} color={colors.inkMuted} />
                        )}
                      </View>
                      <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
                        {service.name}
                      </Text>
                    </Pressable>

                    {active ? (
                      <View style={styles.subPriceEdit}>
                        <Input
                          value={active.amount > 0 ? String(Math.round(active.amount)) : ''}
                          keyboardType="numeric"
                          placeholder="0"
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9]/g, '');
                            const nextAmt = cleaned ? Number(cleaned) : 0;
                            const delta = nextAmt - active.amount;
                            onUpsertSubscription?.({
                              serviceKey: service.key,
                              name: service.name,
                              amount: nextAmt,
                            });
                            setAmount(Math.max(0, subsTotal + delta));
                          }}
                          accessibilityLabel={`${service.name} monthly price`}
                          style={{ width: 96 }}
                        />
                      </View>
                    ) : (
                      <Text variant="caption" muted tabular>
                        {formatCurrency(service.defaultAmount, { currency })}/mo
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Button
            title="Not applicable"
            variant="secondary"
            size="md"
            onPress={handleMarkNA}
            style={{ flex: 1 }}
            accessibilityLabel={`Mark ${category.label} as not applicable`}
          />
          <Button
            title="Save estimate"
            variant="primary"
            size="md"
            onPress={handleSave}
            style={{ flex: 1.4 }}
            accessibilityLabel={`Save ${category.label} estimate`}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheetScroll: {
    gap: 14,
    paddingBottom: 16,
  },
  sliderWrap: {
    gap: 4,
  },
  sliderHitArea: {
    height: 36,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  sliderFill: {
    height: '100%',
    borderRadius: 999,
  },
  sliderThumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 2.5,
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  subsSection: {
    gap: 10,
    marginTop: 4,
  },
  subsList: {
    gap: 8,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 10,
  },
  subLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  subCheck: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subPriceEdit: {
    alignItems: 'flex-end',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
