import { Briefcase, Compass, GraduationCap, Laptop, Store, Sun, UserCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { profileApi } from '@/api';
import { Button, ChoiceChip, Input, Text, showToast } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { AGE_RANGES, EMPLOYMENT_OPTIONS, OCCUPATION_SUGGESTIONS } from './constants';

const EMP_ICONS = {
  briefcase: Briefcase,
  'user-check': UserCheck,
  laptop: Laptop,
  store: Store,
  'graduation-cap': GraduationCap,
  compass: Compass,
  sun: Sun,
};

/**
 * Chapter 1: About You — name, age range, employment status, and occupation.
 */
export function ChapterAbout({ onNext, returnToReview }) {
  const { colors, fonts, radius } = useTheme();
  const name = useOnboardingStore((s) => s.name);
  const ageRange = useOnboardingStore((s) => s.ageRange);
  const employmentStatus = useOnboardingStore((s) => s.employmentStatus);
  const occupation = useOnboardingStore((s) => s.occupation);
  const setAboutFields = useOnboardingStore((s) => s.setAboutFields);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);

  const [nameErr, setNameErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hideOccupation = employmentStatus === 'student' || employmentStatus === 'retired';

  const handleContinue = async () => {
    const trimmedName = (name || '').trim();
    if (trimmedName.length < 2) {
      setNameErr('Please let Nemo know what to call you');
      return;
    }
    setNameErr('');
    setSubmitting(true);
    try {
      await profileApi.updateProfile({
        name: trimmedName,
        ageRange: ageRange || null,
        employmentStatus: employmentStatus || null,
        occupation: hideOccupation ? null : occupation?.trim() || null,
      });
      scheduleDraftSync({ aboutDone: true }, returnToReview ? 7 : 1);
      onNext?.();
    } catch (err) {
      showToast.error('Could not save profile', err?.message || 'Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Input
        label="What should Nemo call you?"
        value={name}
        onChangeText={(txt) => {
          if (nameErr) setNameErr('');
          setAboutFields({ name: txt });
        }}
        error={nameErr}
        autoCapitalize="words"
        accessibilityLabel="Your name"
      />

      <View style={styles.section}>
        <Text variant="label" muted>
          Age range (optional)
        </Text>
        <View style={styles.chipsWrap}>
          {AGE_RANGES.map((range) => (
            <ChoiceChip
              key={range}
              label={range}
              selected={ageRange === range}
              onPress={() => {
                triggerHaptic('select');
                const next = ageRange === range ? null : range;
                setAboutFields({ ageRange: next });
                profileApi.updateProfile({ ageRange: next }).catch(() => {});
              }}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="label" muted>
          How do you earn right now?
        </Text>
        <View style={styles.empGrid}>
          {EMPLOYMENT_OPTIONS.map((opt) => {
            const selected = employmentStatus === opt.value;
            const Icon = EMP_ICONS[opt.icon] || Briefcase;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  triggerHaptic('select');
                  setAboutFields({ employmentStatus: opt.value });
                  profileApi
                    .updateProfile({
                      employmentStatus: opt.value,
                      ...(opt.value === 'student' || opt.value === 'retired'
                        ? { occupation: null }
                        : {}),
                    })
                    .catch(() => {});
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${opt.label}, ${opt.subtitle}`}
                style={[
                  styles.empCard,
                  {
                    backgroundColor: selected ? colors.brandSoft : colors.surfaceMuted,
                    borderColor: selected ? colors.brandDark : colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Icon
                  size={18}
                  color={selected ? colors.brandDark : colors.inkMuted}
                  strokeWidth={2.1}
                />
                <Text
                  variant="bodySmall"
                  style={{
                    fontFamily: selected ? fonts.bodyBold : fonts.bodySemiBold,
                    color: colors.ink,
                  }}
                >
                  {opt.label}
                </Text>
                <Text variant="caption" muted numberOfLines={2}>
                  {opt.subtitle}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!hideOccupation ? (
        <View style={styles.section}>
          <Input
            label="What do you do? (optional)"
            value={occupation}
            onChangeText={(txt) => setAboutFields({ occupation: txt })}
            placeholder="e.g. Product Designer"
            accessibilityLabel="Your occupation"
          />
          <View style={styles.chipsWrap}>
            {OCCUPATION_SUGGESTIONS.map((item) => (
              <ChoiceChip
                key={item}
                label={item}
                selected={occupation?.trim().toLowerCase() === item.toLowerCase()}
                onPress={() => {
                  triggerHaptic('select');
                  setAboutFields({ occupation: item });
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Button
        title={returnToReview ? 'Save & Back to Review' : 'Continue'}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={handleContinue}
        accessibilityLabel={returnToReview ? 'Save and return to review' : 'Continue to income'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  section: {
    gap: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  empGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  empCard: {
    width: '48.5%',
    padding: 12,
    borderWidth: 1.2,
    gap: 4,
  },
});
