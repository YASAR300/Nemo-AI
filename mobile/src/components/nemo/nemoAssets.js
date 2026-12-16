import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

export const NEMO_EXPRESSIONS = [
  'wave',
  'saving',
  'happy',
  'blink',
  'thinking',
  'listening',
  'celebrating',
  'worried',
  'sleeping',
  'surprised',
  'scanning',
  'wink',
];

/**
 * Maps expression names to transparent animated Nemo assets in mobile/assets/nemo/.
 * If PNG replacements are added later, update these requires in one place.
 */
export const NEMO_ASSETS = {
  wave: require('../../../assets/nemo/wave.gif'),
  saving: require('../../../assets/nemo/saving.gif'),
  happy: require('../../../assets/nemo/happy.gif'),
  blink: require('../../../assets/nemo/blink.gif'),
  thinking: require('../../../assets/nemo/thinking.gif'),
  listening: require('../../../assets/nemo/listening.gif'),
  celebrating: require('../../../assets/nemo/celebrating.gif'),
  worried: require('../../../assets/nemo/worried.gif'),
  sleeping: require('../../../assets/nemo/sleeping.gif'),
  surprised: require('../../../assets/nemo/surprised.gif'),
  scanning: require('../../../assets/nemo/scanning.gif'),
  wink: require('../../../assets/nemo/wink.gif'),
};

/**
 * Vector SVG fallback for Nemo so UI never crashes if an asset fails to load.
 * @param {Object} props
 * @param {number} [props.size=96]
 * @param {string} [props.expression='wave']
 */
export function NemoFallbackVector({ size = 96, expression = 'happy' }) {
  const isSleeping = expression === 'sleeping' || expression === 'blink';
  const isSurprised = expression === 'surprised';

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <RadialGradient id="nemoBodyGrad" cx="42%" cy="35%" r="65%">
          <Stop offset="0%" stopColor="#8BF5DC" />
          <Stop offset="65%" stopColor="#36D9B4" />
          <Stop offset="100%" stopColor="#129C80" />
        </RadialGradient>
      </Defs>

      {/* Feet */}
      <Ellipse cx="44" cy="100" rx="10" ry="6" fill="#129C80" />
      <Ellipse cx="76" cy="100" rx="10" ry="6" fill="#129C80" />

      {/* Arms */}
      <Ellipse cx="20" cy="68" rx="9" ry="12" transform="rotate(20 20 68)" fill="#24C8A4" />
      <Ellipse cx="100" cy="64" rx="9" ry="12" transform="rotate(-25 100 64)" fill="#24C8A4" />

      {/* Blob body */}
      <Ellipse cx="60" cy="62" rx="42" ry="38" fill="url(#nemoBodyGrad)" />

      {/* Glossy highlight */}
      <Ellipse cx="42" cy="37" rx="12" ry="5" transform="rotate(-24 42 37)" fill="rgba(255,255,255,0.68)" />

      {/* Blush cheeks */}
      <Ellipse cx="36" cy="70" rx="7.5" ry="5" fill="#FF9AA2" opacity={0.85} />
      <Ellipse cx="84" cy="70" rx="7.5" ry="5" fill="#FF9AA2" opacity={0.85} />

      {/* Eyes */}
      {isSleeping ? (
        <>
          <Path d="M40 58 Q46 63 52 58" stroke="#10303A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <Path d="M68 58 Q74 63 80 58" stroke="#10303A" strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <Circle cx="45" cy="58" r="6.5" fill="#10303A" />
          <Circle cx="43" cy="55.5" r="2.2" fill="#FFFFFF" />
          <Circle cx="75" cy="58" r="6.5" fill="#10303A" />
          <Circle cx="73" cy="55.5" r="2.2" fill="#FFFFFF" />
        </>
      )}

      {/* Mouth */}
      {isSurprised ? (
        <Ellipse cx="60" cy="72" rx="4.5" ry="6" fill="#10303A" />
      ) : (
        <Path d="M53 69 Q60 76 67 69" stroke="#10303A" strokeWidth="3" strokeLinecap="round" fill="none" />
      )}
    </Svg>
  );
}
