import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Bell, Check, FileSpreadsheet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Badge, Card, ProgressBar, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { PLAYFUL_STATUS_LINES, PROCESSING_STAGES } from './constants';

const STAGE_ORDER = PROCESSING_STAGES.map((s) => s.key);

/**
 * Determinate upload bar + animated scanning Nemo + vertical 5-stage extraction timeline.
 */
export function StatementProcessingView({
  uploadProgress,
  currentStage = 'uploading',
  fileName,
  onContinueInBackground,
}) {
  const { colors, fonts, radius, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const [lineIdx, setLineIdx] = useState(0);
  const scanY = useSharedValue(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLineIdx((prev) => (prev + 1) % PLAYFUL_STATUS_LINES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      scanY.value = 26;
      return;
    }
    scanY.value = withRepeat(
      withSequence(
        withTiming(56, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [reducedMotion, scanY]);

  const beamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
  }));

  const activeStageIndex = Math.max(0, STAGE_ORDER.indexOf(currentStage));

  return (
    <View style={styles.container}>
      {/* Nemo scanning + mini animated document */}
      <Card variant="gradient" padding={20} elevation="md">
        <View style={styles.heroRow}>
          <Nemo expression="scanning" size={96} interactive={false} />

          <View
            style={[
              styles.miniDoc,
              shadows.sm,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.docHeader}>
              <FileSpreadsheet size={14} color={colors.brand} />
              <Text variant="caption" numberOfLines={1} style={{ fontFamily: fonts.bodyBold, flex: 1 }}>
                {fileName || 'Statement.pdf'}
              </Text>
            </View>
            <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '90%' }]} />
            <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '68%' }]} />
            <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '82%' }]} />
            <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '58%' }]} />

            <Animated.View pointerEvents="none" style={[styles.scanBeamWrap, beamStyle]}>
              <LinearGradient
                colors={['rgba(63, 166, 107, 0)', 'rgba(63, 166, 107, 0.55)', 'rgba(63, 166, 107, 0)']}
                style={styles.scanBeam}
              />
            </Animated.View>
          </View>
        </View>

        <View style={styles.statusBanner}>
          <Animated.View key={lineIdx} entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)}>
            <Text variant="bodySmall" align="center" style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>
              {PLAYFUL_STATUS_LINES[lineIdx]}
            </Text>
          </Animated.View>
        </View>

        {currentStage === 'uploading' ? (
          <View style={styles.uploadProgressWrap}>
            <View style={styles.uploadMeta}>
              <Text variant="caption" muted>
                Uploading PDF
              </Text>
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
                {uploadProgress}%
              </Text>
            </View>
            <ProgressBar progress={uploadProgress / 100} height={8} />
          </View>
        ) : null}
      </Card>

      {/* Vertical 5-Stage Timeline */}
      <Card padding={18} elevation="sm">
        <View style={styles.timeline}>
          {PROCESSING_STAGES.map((stage, idx) => {
            const isDone = idx < activeStageIndex || currentStage === 'ready';
            const isActive = idx === activeStageIndex && currentStage !== 'ready';
            const isLast = idx === PROCESSING_STAGES.length - 1;

            return (
              <View key={stage.key} style={styles.stageRow}>
                <View style={styles.railCol}>
                  <View
                    style={[
                      styles.node,
                      {
                        backgroundColor: isDone
                          ? colors.brand
                          : isActive
                            ? colors.brandSoft
                            : colors.surfaceMuted,
                        borderColor: isDone || isActive ? colors.brand : colors.border,
                      },
                    ]}
                  >
                    {isDone ? (
                      <Animated.View entering={ZoomIn.duration(180)}>
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </Animated.View>
                    ) : isActive ? (
                      <View style={[styles.pulseDot, { backgroundColor: colors.brand }]} />
                    ) : (
                      <View style={[styles.idleDot, { backgroundColor: colors.border }]} />
                    )}
                  </View>
                  {!isLast ? (
                    <View
                      style={[
                        styles.connector,
                        { backgroundColor: isDone ? colors.brand : colors.border },
                      ]}
                    />
                  ) : null}
                </View>

                <View style={styles.stageCopy}>
                  <View style={styles.stageTitleRow}>
                    <Text
                      variant="bodySmall"
                      style={{
                        fontFamily: isActive || isDone ? fonts.bodyBold : fonts.bodyMedium,
                        color: isDone || isActive ? colors.ink : colors.inkMuted,
                      }}
                    >
                      {stage.label}
                    </Text>
                    {isActive ? <Badge label="In progress" tone="brand" /> : null}
                  </View>
                  <Text variant="caption" muted>
                    {stage.sub}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      {onContinueInBackground ? (
        <Pressable
          onPress={() => {
            triggerHaptic('select');
            onContinueInBackground();
          }}
          accessibilityRole="button"
          accessibilityLabel="Continue in background and notify when ready"
          style={({ pressed }) => [
            styles.bgActionCard,
            {
              backgroundColor: '#2D343B',
              opacity: pressed ? 0.92 : 1,
            },
          ]}
        >
          <View style={styles.bgBellBox}>
            <Bell size={18} color="#5EE396" />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#FFFFFF' }}>
              Continue in background
            </Text>
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 11.5, color: '#A7B5AE' }}>
              We'll notify you the second your summary is ready
            </Text>
          </View>
          <View style={styles.bgArrowPill}>
            <ArrowRight size={15} color="#FFFFFF" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  miniDoc: {
    width: 138,
    padding: 12,
    borderWidth: 1,
    gap: 8,
    overflow: 'hidden',
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  docLine: {
    height: 7,
    borderRadius: 999,
  },
  scanBeamWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 10,
    height: 20,
  },
  scanBeam: {
    flex: 1,
  },
  statusBanner: {
    marginTop: 14,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  uploadProgressWrap: {
    marginTop: 12,
    gap: 6,
  },
  uploadMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeline: {
    gap: 4,
  },
  stageRow: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
  },
  railCol: {
    alignItems: 'center',
    width: 24,
  },
  node: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
  idleDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  connector: {
    width: 2,
    flex: 1,
    marginVertical: 3,
    borderRadius: 2,
  },
  stageCopy: {
    flex: 1,
    paddingBottom: 14,
    gap: 2,
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bgActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 62,
  },
  bgBellBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(94,227,150,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgArrowPill: {
    width: 32,
    height: 32,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
