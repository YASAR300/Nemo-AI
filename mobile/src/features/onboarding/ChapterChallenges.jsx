import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { profileApi } from '@/api';
import { Button, ChoiceChip, Text, showToast } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { triggerHaptic } from '@/utils/haptics';
import { CHALLENGE_OPTIONS } from './constants';

/**
 * Chapter 6: Money Challenges multi-select chips.
 */
export function ChapterChallenges({ onNext, returnToReview }) {
  const challenges = useOnboardingStore((s) => s.challenges);
  const setChallenges = useOnboardingStore((s) => s.setChallenges);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);
  const [submitting, setSubmitting] = useState(false);

  const toggleChallenge = (label) => {
    triggerHaptic('select');
    const exists = challenges.includes(label);
    const next = exists ? challenges.filter((c) => c !== label) : [...challenges, label];
    setChallenges(next);
    profileApi.updateProfile({ challenges: next }).catch(() => {});
  };

  const handleContinue = async () => {
    setSubmitting(true);
    try {
      await profileApi.updateProfile({ challenges });
      scheduleDraftSync({ challengesDone: true }, returnToReview ? 7 : 6);
      onNext?.();
    } catch (err) {
      showToast.error('Could not save', err?.message || 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text variant="bodySmall" muted>
        Pick everything that feels familiar — Nemo uses this to keep advice practical.
      </Text>

      <View style={styles.chipsWrap}>
        {CHALLENGE_OPTIONS.map((item) => (
          <ChoiceChip
            key={item}
            label={item}
            selected={challenges.includes(item)}
            onPress={() => toggleChallenge(item)}
          />
        ))}
      </View>

      <Button
        title={
          returnToReview
            ? 'Save & Back to Review'
            : challenges.length > 0
              ? 'Continue'
              : 'Skip for now'
        }
        variant={challenges.length > 0 || returnToReview ? 'primary' : 'secondary'}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={handleContinue}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
