import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import { SquatCounterScreenProps, RepEvent, Pose } from '../types';
import {
  smoothPose,
  resetPoseProcessing,
  checkFraming,
} from '../utils/poseProcessing';
import RepStateMachine from '../utils/repStateMachine';
import { saveWorkoutCompletion } from '../utils/workoutDatabase';
import { supabase } from '../config/supabase';
import Confetti from '../components/Confetti';
import PoseDetector, { VisionPoseData } from '../native/PoseDetector';

const { width, height } = Dimensions.get('window');
const CAMERA_HEIGHT = height * 0.7;
const TARGET_REPS = 10;

const COLORS = {
  background: '#F5F7FA',
  cardBg: '#B8C7E6',
  progressBg: '#C5CEDB',
  buttonBg: '#F5D3C5',
  textDark: '#2C3E50',
  white: '#FFFFFF',
  red: '#FF6B6B',
};

export default function SquatCounterScreen({ onClose }: SquatCounterScreenProps) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front'); // Use front camera for selfie mode
  const cameraRef = useRef<Camera>(null);
  
  const [repCount, setRepCount] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [framingStatus, setFramingStatus] = useState('Position yourself');
  const [showConfetti, setShowConfetti] = useState(false);

  const repStateMachine = useRef(new RepStateMachine(false)).current;
  const frameProcessingInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const processingFrame = useRef(false);

  // Convert Vision framework pose to our Pose interface
  const convertVisionPoseToPose = (visionPose: VisionPoseData): Pose => {
    return {
      leftShoulder: visionPose.leftShoulder,
      rightShoulder: visionPose.rightShoulder,
      leftHip: visionPose.leftHip,
      rightHip: visionPose.rightHip,
      leftKnee: visionPose.leftKnee,
      rightKnee: visionPose.rightKnee,
      leftAnkle: visionPose.leftAnkle,
      rightAnkle: visionPose.rightAnkle,
      score: visionPose.score,
    };
  };

  const handleWorkoutComplete = useCallback(async () => {
    setShowConfetti(true);
    setIsActive(false);

    // Save workout to database
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await saveWorkoutCompletion(user.id);
      }
    } catch (error) {
      console.error('Error saving workout:', error);
    }

    // Return to home after delay
    setTimeout(() => {
      onClose();
    }, 3000);
  }, [onClose]);

  // Handle rep events
  const handleRepEvent = useCallback((event: RepEvent) => {
    console.log('Rep completed:', event);
    
    // Haptic feedback
    ReactNativeHapticFeedback.trigger('notificationSuccess', {
      enableVibrateFallback: true,
      ignoreAndroidSystemSettings: false,
    });

    setRepCount(event.repNumber);

    // Check if workout complete
    if (event.repNumber >= TARGET_REPS) {
      handleWorkoutComplete();
    }
  }, [handleWorkoutComplete]);

  const startRealPoseDetection = useCallback(() => {
    frameProcessingInterval.current = setInterval(async () => {
      if (!isActive || processingFrame.current || !cameraRef.current) return;
      
      processingFrame.current = true;
      
      try {
        // Capture photo from camera
        const photo = await cameraRef.current.takePhoto({
          flash: 'off',
        });
        
        // Detect pose using native Vision framework
        const visionPose = await PoseDetector.detectPose(photo.path);
        
        if (!visionPose) {
          // No pose detected
          setFramingStatus('No person detected');
          processingFrame.current = false;
          return;
        }
        
        // Convert to our Pose format
        const pose = convertVisionPoseToPose(visionPose);
        
        // Smooth and process pose
        const smoothedPose = smoothPose(pose, Date.now());
        
        // Check framing
        const framing = checkFraming(smoothedPose);
        if (!framing.isFramed) {
          setFramingStatus(framing.guidance || 'Adjust position');
        } else {
          setFramingStatus('Good position');
          
          // Process with state machine
          const repEvent = repStateMachine.process(smoothedPose);
          if (repEvent) {
            handleRepEvent(repEvent);
          }
          
          // Update state display
          const state = repStateMachine.getState();
          if (state !== 'idle') {
            setFramingStatus(`State: ${state}`);
          }
        }
        
      } catch (error) {
        console.error('Pose detection error:', error);
        setFramingStatus('Detection error');
      } finally {
        processingFrame.current = false;
      }
    }, 84); // ~12 FPS (every 2nd frame at 24fps)
  }, [isActive, repStateMachine, handleRepEvent]);

  const stopPoseDetection = useCallback(() => {
    if (frameProcessingInterval.current) {
      clearInterval(frameProcessingInterval.current);
      frameProcessingInterval.current = null;
    }
  }, []);

  const handleStartStop = useCallback(() => {
    if (isActive) {
      // Stop workout
      setIsActive(false);
      repStateMachine.reset();
      resetPoseProcessing();
      setRepCount(0);
    } else {
      // Start workout
      setIsActive(true);
      repStateMachine.reset();
      resetPoseProcessing();
      setRepCount(0);
    }
  }, [isActive, repStateMachine]);

  // Initialize and cleanup
  useEffect(() => {
    return () => {
      resetPoseProcessing();
      repStateMachine.reset();
      if (frameProcessingInterval.current) {
        clearInterval(frameProcessingInterval.current);
      }
    };
  }, [repStateMachine]);

  // Start/stop pose detection when active changes
  useEffect(() => {
    if (isActive) {
      startRealPoseDetection();
    } else {
      stopPoseDetection();
    }
    return () => {
      stopPoseDetection();
    };
  }, [isActive, startRealPoseDetection, stopPoseDetection]);

  // Request camera permission
  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  // Show permission screen
  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <Text style={styles.permissionText}>Camera permission required</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.container}>
        <Text style={styles.permissionText}>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera Preview */}
      <View style={styles.cameraContainer}>
        <Camera
          ref={cameraRef}
          style={styles.camera}
          device={device}
          isActive={true}
          photo={true}
          video={false}
          fps={24}
        />

        {/* Top Buttons */}
        <View style={styles.topButtons}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuButton}>
            <Text style={styles.menuButtonText}>⋯</Text>
          </TouchableOpacity>
        </View>

        {/* Status Overlay */}
        <View style={styles.statusOverlay}>
          {isActive ? (
            <>
              <Text style={styles.statusText}>
                {repStateMachine.getState().toUpperCase()}
              </Text>
              <Text style={styles.instructionText}>
                Rep {repCount}/{TARGET_REPS}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.statusText}>{framingStatus}</Text>
              <Text style={styles.instructionText}>
                Press START to begin workout
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Progress Card */}
      <View style={styles.progressContainer}>
        <View style={styles.progressCard}>
          <Text style={styles.progressTitle}>MY PROGRESS</Text>
          <View style={styles.progressContent}>
            <View style={styles.counterBox}>
              <Text style={styles.counterText}>
                {repCount}/{TARGET_REPS}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleStartStop}>
              <Text style={styles.actionButtonText}>
                {isActive ? 'STOP' : 'START'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Confetti */}
      {showConfetti && <Confetti />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  cameraContainer: {
    width: width,
    height: CAMERA_HEIGHT,
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: {
    width: '100%',
    height: '100%',
  },
  topButtons: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  closeButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.red,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: 'bold',
  },
  menuButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.progressBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuButtonText: {
    color: COLORS.textDark,
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: -5,
  },
  statusOverlay: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 20,
    borderRadius: 12,
  },
  statusText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  instructionText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    textAlign: 'center',
  },
  progressContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  progressCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  progressTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  progressContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  counterBox: {
    flex: 1,
    backgroundColor: COLORS.buttonBg,
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  actionButton: {
    flex: 1,
    backgroundColor: COLORS.buttonBg,
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textDark,
    letterSpacing: 0.5,
  },
  permissionText: {
    fontSize: 18,
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    backgroundColor: COLORS.cardBg,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignSelf: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
});

