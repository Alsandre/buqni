import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');
const NUM_CONFETTI = 50;

interface ConfettiPieceProps {
  x: number;
  color: string;
}

const ConfettiPiece: React.FC<ConfettiPieceProps> = ({ x, color }) => {
  const translateY = useSharedValue(-50);
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    translateY.value = withTiming(height + 50, {
      duration: 3000 + Math.random() * 2000,
      easing: Easing.linear,
    });

    translateX.value = withRepeat(
      withSequence(
        withTiming(Math.random() * 100 - 50, { duration: 1000 }),
        withTiming(Math.random() * 100 - 50, { duration: 1000 })
      ),
      -1,
      true
    );

    rotate.value = withRepeat(
      withTiming(360, { duration: 2000, easing: Easing.linear }),
      -1
    );

    opacity.value = withTiming(0, {
      duration: 3000,
      easing: Easing.linear,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.confettiPiece,
        { left: x, backgroundColor: color },
        animatedStyle,
      ]}
    />
  );
};

const Confetti: React.FC = () => {
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
  
  const confettiPieces = Array.from({ length: NUM_CONFETTI }, (_, i) => ({
    id: i,
    x: Math.random() * width,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  return (
    <View style={styles.container} pointerEvents="none">
      {confettiPieces.map((piece) => (
        <ConfettiPiece
          key={piece.id}
          x={piece.x}
          color={piece.color}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
  confettiPiece: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 2,
  },
});

export default Confetti;

