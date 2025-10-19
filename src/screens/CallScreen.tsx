import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import { RtcSurfaceView } from 'react-native-agora';
import { CallScreenProps } from '../types';

// Helper functions for encoding/decoding
function stringToUint8Array(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i);
  }
  return arr;
}

function uint8ArrayToString(arr: Uint8Array): string {
  let str = '';
  for (let i = 0; i < arr.length; i++) {
    str += String.fromCharCode(arr[i]);
  }
  return str;
}

const COLORS = {
  controlButton: '#B8C7E6',
  closeButton: '#E07856',
  progressBg: '#C5D3F5',
  progressButton: '#F5D3C5',
  textDark: '#2C3E50',
  videoBorder: '#4A90E2',
};

export default function CallScreen({
  role,
  remoteUid,
  localUid,
  engine,
  onLeave,
}: CallScreenProps) {
  // Control states
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  // Counter states
  const [count, setCount] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // Agora data stream
  const streamIdRef = useRef<number | null>(null);

  // Confetti animation
  const confettiAnimations = useRef(
    Array.from({ length: 20 }, () => new Animated.Value(0))
  ).current;

  // Setup Agora data stream
  useEffect(() => {
    const setupDataStream = async () => {
      try {
        const streamId = await engine.createDataStream({
          ordered: true,
        });
        streamIdRef.current = streamId;
      } catch (error) {
        console.error('Failed to create data stream:', error);
      }
    };

    setupDataStream();

    // Register event handler for incoming messages
    engine.registerEventHandler({
      onStreamMessage: (
        connection: any,
        remoteUid: number,
        streamId: number,
        data: Uint8Array,
        length: number,
        sentTs: number
      ) => {
        try {
          // Convert Uint8Array to string
          const messageStr = uint8ArrayToString(data);
          const message = JSON.parse(messageStr);
          
          if (message.type === 'count') {
            setCount(message.value);
            
            // Check if finished
            if (message.value >= 10) {
              setIsFinished(true);
              triggerConfetti();
              
              // Auto-leave after 5 seconds
              setTimeout(() => {
                onLeave();
              }, 5000);
            }
          }
        } catch (error) {
          console.error('Failed to parse stream message:', error);
        }
      },
    });
  }, [engine, onLeave]);

  // Control functions
  const toggleMute = async () => {
    try {
      await engine.muteLocalAudioStream(!isMuted);
      setIsMuted(!isMuted);
    } catch (error) {
      console.error('Toggle mute error:', error);
    }
  };

  const toggleCamera = async () => {
    try {
      await engine.muteLocalVideoStream(!isCameraOff);
      setIsCameraOff(!isCameraOff);
    } catch (error) {
      console.error('Toggle camera error:', error);
    }
  };

  const toggleSpeaker = async () => {
    try {
      await engine.setEnableSpeakerphone(!isSpeakerOn);
      setIsSpeakerOn(!isSpeakerOn);
    } catch (error) {
      console.error('Toggle speaker error:', error);
    }
  };

  const switchCamera = async () => {
    try {
      await engine.switchCamera();
    } catch (error) {
      console.error('Switch camera error:', error);
    }
  };

  const handleClose = () => {
    onLeave();
  };

  // Counter logic
  const incrementCount = async () => {
    if (role !== 'counter' || isFinished) return;

    const newCount = count + 1;
    setCount(newCount);

    // Send count update via Agora data stream
    if (streamIdRef.current !== null) {
      try {
        const messageStr = JSON.stringify({ type: 'count', value: newCount });
        // Convert string to Uint8Array
        const messageData = stringToUint8Array(messageStr);
        
        await engine.sendStreamMessage(
          streamIdRef.current,
          messageData,
          messageData.length
        );
      } catch (error) {
        console.error('Failed to send count update:', error);
      }
    }

    // Check if finished
    if (newCount >= 10) {
      setIsFinished(true);
      triggerConfetti();
      
      // Auto-leave after 5 seconds
      setTimeout(() => {
        onLeave();
      }, 5000);
    }
  };

  // Confetti effect
  const triggerConfetti = () => {
    setShowConfetti(true);

    confettiAnimations.forEach((anim, index) => {
      anim.setValue(0);
      Animated.timing(anim, {
        toValue: 1,
        duration: 2000 + Math.random() * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    });

    setTimeout(() => setShowConfetti(false), 3000);
  };

  // Determine which video to show large (always exerciser)
  const largeVideoUid = role === 'exerciser' ? 0 : remoteUid;
  const smallVideoUid = role === 'exerciser' ? remoteUid : 0;

  return (
    <View style={styles.container}>
      {/* Control buttons - top left */}
      <View style={styles.controlsContainer}>
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.controlButton, isSpeakerOn && styles.controlButtonActive]}
            onPress={toggleSpeaker}>
            <Text style={styles.controlButtonText}>🔊</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.controlButton, !isMuted && styles.controlButtonActive]}
            onPress={toggleMute}>
            <Text style={styles.controlButtonText}>{isMuted ? '🔇' : '🎤'}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.controlButton, !isCameraOff && styles.controlButtonActive]}
            onPress={toggleCamera}>
            <Text style={styles.controlButtonText}>{isCameraOff ? '📷' : '📹'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.controlButton, styles.closeButton]}
            onPress={handleClose}>
            <Text style={styles.controlButtonText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Small video preview - top right (only show when remote user exists) */}
      {remoteUid > 0 && (
        <View style={styles.smallVideoContainer}>
          <RtcSurfaceView canvas={{ uid: smallVideoUid }} style={styles.smallVideo} />
        </View>
      )}

      {/* Large video area - exerciser's video with frame */}
      <View style={styles.largeVideoFrame}>
        <RtcSurfaceView canvas={{ uid: largeVideoUid }} style={styles.largeVideo} />
      </View>

      {/* Progress section - bottom */}
      <View style={styles.progressContainer}>
        <Text style={styles.progressTitle}>
          {role === 'exerciser' ? 'MY PROGRESS' : 'COUNT PROGRESS'}
        </Text>
        <View style={styles.progressContent}>
          <View style={styles.countDisplay}>
            <Text style={styles.countText}>{count}/10</Text>
          </View>
          {role === 'counter' && (
            <TouchableOpacity
              style={styles.countButton}
              onPress={incrementCount}
              disabled={isFinished}>
              <Text style={styles.countButtonText}>COUNT</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Confetti effect */}
      {showConfetti && (
        <View style={styles.confettiContainer}>
          {confettiAnimations.map((anim, index) => {
            const translateY = anim.interpolate({
              inputRange: [0, 1],
              outputRange: [-50, 800],
            });
            const translateX = anim.interpolate({
              inputRange: [0, 1],
              outputRange: [
                (index % 2 === 0 ? -1 : 1) * (Math.random() * 100 - 50),
                (index % 2 === 0 ? -1 : 1) * (Math.random() * 150 - 75),
              ],
            });
            const rotate = anim.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', `${360 * (index % 2 === 0 ? 1 : -1)}deg`],
            });

            return (
              <Animated.View
                key={index}
                style={[
                  styles.confettiPiece,
                  {
                    left: `${(index * 5) % 100}%`,
                    transform: [
                      { translateY },
                      { translateX },
                      { rotate },
                    ],
                  },
                ]}>
                <Text style={styles.confettiEmoji}>
                  {['🎉', '✨', '🎊', '⭐', '🌟'][index % 5]}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  controlsContainer: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 10,
    gap: 8,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  controlButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.controlButton,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonActive: {
    opacity: 1,
  },
  closeButton: {
    backgroundColor: COLORS.closeButton,
  },
  controlButtonText: {
    fontSize: 24,
  },
  smallVideoContainer: {
    position: 'absolute',
    top: 50,
    right: 16,
    width: 80,
    height: 110,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#D3D3D3',
    zIndex: 10,
  },
  smallVideo: {
    flex: 1,
  },
  largeVideoFrame: {
    position: 'absolute',
    top: 180,
    left: 16,
    right: 16,
    bottom: 180,
    borderWidth: 4,
    borderColor: COLORS.videoBorder,
    borderRadius: 12,
    overflow: 'hidden',
  },
  largeVideo: {
    flex: 1,
  },
  progressContainer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: COLORS.progressBg,
    borderRadius: 12,
    padding: 16,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 12,
  },
  progressContent: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  countDisplay: {
    backgroundColor: COLORS.progressButton,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
  },
  countText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  countButton: {
    backgroundColor: COLORS.progressButton,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
  },
  countButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  confettiContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  confettiPiece: {
    position: 'absolute',
    top: 0,
  },
  confettiEmoji: {
    fontSize: 30,
  },
});

