import { ArrowLeft, Check, Mic } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { IconButton, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { ONBOARDING_CHAPTERS } from './constants';

/**
 * Segmented, tappable 7-chapter progress header + "Talk to Nemo" mode switch.
 */
export function OnboardingHeader({
  currentChapter,
  completedMap,
  saving,
  onBack,
  onSelectChapter,
}) {
  const { colors, fonts, radius } = useTheme();
  const isReview = currentChapter === 'review';

  const handleVoicePress = () => {
    triggerHaptic('select');
    showToast.info(
      'Talk to Nemo — Coming in a moment',
      'Voice onboarding arrives in Step 7 and will share this same saved draft.'
    );
  };

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <View style={styles.leftGroup}>
          <IconButton
            icon={<ArrowLeft size={20} color={colors.ink} />}
            onPress={onBack}
            accessibilityLabel="Previous step"
          />
          <View>
            <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
              {isReview
                ? 'Final Review'
                : `Chapter ${Number(currentChapter) + 1} of ${ONBOARDING_CHAPTERS.length}`}
            </Text>
            <View style={styles.syncRow}>
              <View
                style={[
                  styles.syncDot,
                  { backgroundColor: saving ? colors.warning : colors.success },
                ]}
              />
              <Text variant="caption" muted style={{ fontSize: 11 }}>
                {saving ? 'Saving...' : 'Saved automatically'}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={handleVoicePress}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Talk to Nemo voice mode, coming soon"
          style={({ pressed }) => [
            styles.voicePill,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radius.pill,
              opacity: pressed ? 0.72 : 0.9,
            },
          ]}
        >
          <Mic size={14} color={colors.inkMuted} />
          <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold, color: colors.inkMuted }}>
            Talk to Nemo
          </Text>
        </Pressable>
      </View>

      {/* 7-chapter segmented progress bar */}
      <View style={styles.segmentsRow} accessibilityRole="tablist">
        {ONBOARDING_CHAPTERS.map((chapter, idx) => {
          const isActive = !isReview && Number(currentChapter) === idx;
          const isDone = isReview || Boolean(completedMap[chapter.id]);

          return (
            <Pressable
              key={chapter.id}
              onPress={() => {
                triggerHaptic('select');
                onSelectChapter(idx);
              }}
              hitSlop={6}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Chapter ${idx + 1}: ${chapter.title}${isDone ? ', completed' : ''}`}
              style={[
                styles.segment,
                {
                  flex: isActive ? 1.55 : 1,
                  backgroundColor: isActive
                    ? colors.brandDark
                    : isDone
                      ? colors.brandSoft
                      : colors.surfaceMuted,
                  borderColor: isActive
                    ? colors.brandDark
                    : isDone
                      ? colors.brand
                      : colors.border,
                },
              ]}
            >
              {isActive ? (
                <Animated.View entering={FadeIn.duration(140)} style={styles.segmentInner}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.activeText,
                      { color: colors.white, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {chapter.shortLabel}
                  </Text>
                </Animated.View>
              ) : isDone ? (
                <Check size={12} color={colors.brandDark} strokeWidth={2.8} />
              ) : (
                <View style={[styles.incompleteDot, { backgroundColor: colors.inkMuted }]} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  voicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  segmentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segment: {
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeText: {
    fontSize: 11,
  },
  incompleteDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    opacity: 0.45,
  },
});
