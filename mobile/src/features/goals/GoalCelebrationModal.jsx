import { LinearGradient } from 'expo-linear-gradient';
import { Share2, Trophy, X } from 'lucide-react-native';
import { Modal, Pressable, Share, StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Shareable-looking "Goal Reached" celebration modal card when a goal hits 100%.
 */
export function GoalCelebrationModal({ visible, goal, currency = 'INR', onClose }) {
  const { colors, fonts } = useTheme();
  if (!goal) return null;

  const handleShare = async () => {
    triggerHaptic('tap');
    await Share.share({
      message: `I just reached my ${goal.name} savings goal of ${formatCurrency(goal.targetAmount, { currency })} using Nemo AI! 🎯`,
    }).catch(() => {});
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <LinearGradient
          colors={['#262B30', '#1B1F23', '#121518']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <X size={18} color="#FFFFFF" />
          </Pressable>

          <View style={styles.trophyPill}>
            <Trophy size={15} color={colors.accent} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accent }}>
              GOAL REACHED
            </Text>
          </View>

          <View style={styles.nemoStage}>
            <Nemo expression="celebrating" size={118} mood="celebrate" interactive={false} />
          </View>

          <Text style={{ fontSize: 30, textAlign: 'center' }}>{goal.icon || '🎯'}</Text>
          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: 22,
              color: '#FFFFFF',
              textAlign: 'center',
              marginTop: 6,
            }}
          >
            {goal.name}
          </Text>
          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: 30,
              color: '#5EE396',
              textAlign: 'center',
              marginTop: 6,
              fontVariant: ['tabular-nums'],
            }}
          >
            {formatCurrency(goal.targetAmount, { currency })}
          </Text>
          <Text
            style={{
              fontFamily: fonts.bodyMedium,
              fontSize: 13,
              color: 'rgba(255,255,255,0.74)',
              textAlign: 'center',
              marginTop: 6,
            }}
          >
            Every rupee counted. Nemo AI is proud of your consistency!
          </Text>

          <View style={styles.actions}>
            <Pressable onPress={handleShare} style={styles.shareBtn}>
              <Share2 size={16} color="#16191D" />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: '#16191D' }}>
                Share milestone
              </Text>
            </Pressable>
            <Button title="Awesome" size="md" variant="secondary" fullWidth onPress={onClose} />
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 20, 24, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: 'rgba(245, 196, 67, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  nemoStage: {
    alignItems: 'center',
    marginVertical: 10,
  },
  actions: {
    gap: 10,
    marginTop: 20,
  },
  shareBtn: {
    height: 46,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
