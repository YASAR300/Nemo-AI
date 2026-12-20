import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight } from 'react-native-reanimated';
import { Nemo, NemoBubble } from '@/components/nemo';
import { Card, ScreenContainer, Skeleton, Text } from '@/components/ui';
import {
  ChapterAbout,
  ChapterChallenges,
  ChapterExpenses,
  ChapterGoals,
  ChapterIncome,
  ChapterSavingsDebt,
  ChapterStatement,
  ONBOARDING_CHAPTERS,
  OnboardingHeader,
  OnboardingReview,
} from '@/features/onboarding';
import { useAuthStore } from '@/store/authStore';
import { computeOnboardingTotals, useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

export default function OnboardingScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const isEditMode = params?.edit === '1';
  const requestedStep = params?.step !== undefined ? Number(params.step) : null;
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const logOut = useAuthStore((s) => s.logOut);

  const hydrated = useOnboardingStore((s) => s.hydrated);
  const saving = useOnboardingStore((s) => s.saving);
  const currentChapter = useOnboardingStore((s) => s.currentChapter);
  const transitionDir = useOnboardingStore((s) => s.transitionDir);
  const returnToReview = useOnboardingStore((s) => s.returnToReview);
  const hydrateFromServer = useOnboardingStore((s) => s.hydrateFromServer);
  const goToChapter = useOnboardingStore((s) => s.goToChapter);

  const state = useOnboardingStore();
  const currency = profile?.currency || 'INR';

  useEffect(() => {
    hydrateFromServer(user?.name || '');
  }, [hydrateFromServer, user?.name]);

  useEffect(() => {
    if (hydrated && isEditMode && Number.isFinite(requestedStep) && requestedStep >= 0 && requestedStep <= 6) {
      goToChapter(requestedStep);
    }
  }, [hydrated, isEditMode, requestedStep, goToChapter]);

  const completedMap = useMemo(() => {
    const hasExpenses = Object.values(state.expenseEstimates || {}).some(
      (e) => e && (e.amount > 0 || e.na)
    );
    return {
      about: Boolean(state.name?.trim() && state.employmentStatus),
      income: Number(state.primaryIncome?.amount || 0) > 0 || state.extraIncomes.length > 0,
      expenses: hasExpenses,
      savings:
        Number(state.currentSavings || 0) > 0 ||
        state.hasDebt !== null ||
        state.commitments.length > 0,
      goals: (state.goalsSelected || []).length > 0,
      challenges: (state.challenges || []).length > 0,
      statement: state.statementStatus !== 'pending',
    };
  }, [
    state.name,
    state.employmentStatus,
    state.primaryIncome?.amount,
    state.extraIncomes.length,
    state.expenseEstimates,
    state.currentSavings,
    state.hasDebt,
    state.commitments.length,
    state.goalsSelected,
    state.challenges,
    state.statementStatus,
  ]);

  const handleBack = useCallback(() => {
    if (isEditMode) {
      router.back();
      return true;
    }
    if (returnToReview) {
      goToChapter('review', { returnToReview: false });
      return true;
    }
    if (currentChapter === 'review') {
      goToChapter(6);
      return true;
    }
    const idx = Number(currentChapter || 0);
    if (idx > 0) {
      goToChapter(idx - 1);
      return true;
    }
    return false;
  }, [isEditMode, router, returnToReview, currentChapter, goToChapter]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
      return () => sub.remove();
    }, [handleBack])
  );

  const handleNextFromChapter = (idx) => {
    if (isEditMode) {
      router.back();
      return;
    }
    if (returnToReview) {
      goToChapter('review', { returnToReview: false });
      return;
    }
    if (idx >= ONBOARDING_CHAPTERS.length - 1) {
      goToChapter('review');
    } else {
      goToChapter(idx + 1);
    }
  };

  const isReview = currentChapter === 'review';
  const activeMeta = !isReview
    ? ONBOARDING_CHAPTERS[Number(currentChapter)] || ONBOARDING_CHAPTERS[0]
    : null;

  const totals = computeOnboardingTotals(state);
  const reviewTight =
    totals.leftover <= 0 ||
    (totals.monthlyIncome > 0 && totals.leftover < totals.monthlyIncome * 0.1);

  const nemoExpr = isReview ? (reviewTight ? 'worried' : 'happy') : activeMeta.expression;
  const nemoMood = isReview && reviewTight ? 'worried' : 'idle';
  const bubbleText = isReview
    ? reviewTight
      ? "Your commitments are close to your income — let's fix that together."
      : `Looking strong! You have about ${formatCurrency(totals.leftover, { currency })} left each month to save & breathe.`
    : activeMeta.prompt;

  if (!hydrated) {
    return (
      <ScreenContainer contentContainerStyle={{ gap: spacing.lg, paddingTop: spacing.xl }}>
        <Skeleton height={34} />
        <Skeleton height={120} radius={24} />
        <Skeleton height={280} radius={24} />
      </ScreenContainer>
    );
  }

  const cardEntering =
    transitionDir === 'backward'
      ? SlideInLeft.duration(220)
      : SlideInRight.duration(220);

  return (
    <ScreenContainer
      keyboardAware
      header={
        <OnboardingHeader
          currentChapter={currentChapter}
          completedMap={completedMap}
          saving={saving}
          onBack={handleBack}
          onSelectChapter={(idx) => goToChapter(idx)}
        />
      }
      contentContainerStyle={{ gap: spacing.base }}
    >
      {/* Conversational Nemo Prompt */}
      <View style={styles.hero}>
        <Nemo expression={nemoExpr} mood={nemoMood} size={88} />
        <NemoBubble
          key={isReview ? `review-${reviewTight}` : activeMeta.id}
          tail="top"
          typewriter
          speedMs={12}
          text={bubbleText}
        />
      </View>

      {/* Bottom Answer Card with Smooth Horizontal Slide + Fade */}
      <Animated.View
        key={String(currentChapter)}
        entering={cardEntering}
      >
        <Card padding={spacing.lg} elevation="md">
          <Animated.View entering={FadeIn.duration(180)} style={{ gap: spacing.md }}>
            {!isReview ? (
              <Text variant="h3">{activeMeta.title}</Text>
            ) : null}

            {currentChapter === 0 ? (
              <ChapterAbout
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(0)}
              />
            ) : null}

            {currentChapter === 1 ? (
              <ChapterIncome
                currency={currency}
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(1)}
              />
            ) : null}

            {currentChapter === 2 ? (
              <ChapterExpenses
                currency={currency}
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(2)}
              />
            ) : null}

            {currentChapter === 3 ? (
              <ChapterSavingsDebt
                currency={currency}
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(3)}
              />
            ) : null}

            {currentChapter === 4 ? (
              <ChapterGoals
                currency={currency}
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(4)}
              />
            ) : null}

            {currentChapter === 5 ? (
              <ChapterChallenges
                returnToReview={returnToReview}
                onNext={() => handleNextFromChapter(5)}
              />
            ) : null}

            {currentChapter === 6 ? (
              <ChapterStatement onNext={() => handleNextFromChapter(6)} />
            ) : null}

            {isReview ? (
              <OnboardingReview
                currency={currency}
                onEditChapter={(idx) => goToChapter(idx, { returnToReview: true })}
              />
            ) : null}
          </Animated.View>
        </Card>
      </Animated.View>

      <Pressable
        onPress={logOut}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Sign out and switch account"
        style={styles.logoutLink}
      >
        <Text variant="caption" color={colors.inkMuted}>
          Signed in as {user?.email || 'user'} • Switch account
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 8,
  },
  logoutLink: {
    alignSelf: 'center',
    paddingVertical: 10,
  },
});
