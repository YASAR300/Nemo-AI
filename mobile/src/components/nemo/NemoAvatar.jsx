import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const EXPRESSION_ASSETS = {
  happy: require('../../../assets/nemo/happy.gif'),
  wave: require('../../../assets/nemo/wave.gif'),
  thinking: require('../../../assets/nemo/thinking.gif'),
  saving: require('../../../assets/nemo/saving.gif'),
  scanning: require('../../../assets/nemo/scanning.gif'),
  celebrating: require('../../../assets/nemo/celebrating.gif'),
  worried: require('../../../assets/nemo/worried.gif'),
  surprised: require('../../../assets/nemo/surprised.gif'),
  listening: require('../../../assets/nemo/listening.gif'),
  sleeping: require('../../../assets/nemo/sleeping.gif'),
  blink: require('../../../assets/nemo/blink.gif'),
  wink: require('../../../assets/nemo/wink.gif'),
};

/**
 * Animated Nemo companion avatar using transparent animated GIFs.
 * @param {Object} props
 * @param {keyof typeof EXPRESSION_ASSETS} [props.expression='wave']
 * @param {number} [props.size=96]
 * @param {boolean} [props.animate=true]
 */
export function NemoAvatar({ expression = 'wave', size = 96, animate = true }) {
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      translateY.value = 0;
      return;
    }

    translateY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [animate, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const source = EXPRESSION_ASSETS[expression] || EXPRESSION_ASSETS.wave;

  return (
    <Animated.View style={[styles.container, { width: size * 1.35, height: size }, animatedStyle]}>
      <Image
        source={source}
        style={styles.image}
        contentFit="contain"
        autoplay
        transition={150}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
