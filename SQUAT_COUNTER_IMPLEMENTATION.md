# Squat Counter Implementation - MVP

## Overview

This document describes the squat counter implementation for the Buqni app. The current implementation provides a fully functional UI, state machine, and workout flow with **simulated pose detection**. The architecture is designed to easily integrate real ML Kit pose detection.

## What's Implemented

### ✅ Core Components

1. **SquatCounterScreen** (`src/screens/SquatCounterScreen.tsx`)

   - Camera preview using VisionCamera
   - Progress tracking UI (0/10 reps)
   - Start/Stop controls
   - Real-time status overlay
   - Confetti animation on completion
   - Database integration for workout saving

2. **Rep State Machine** (`src/utils/repStateMachine.ts`)

   - 5-state FSM: IDLE → DESCENT → BOTTOM → ASCENT → LOCKOUT
   - Velocity-based transitions
   - Depth detection (hip_y < knee_y OR knee angle ≤95°)
   - ROM tracking and validation
   - Tempo analysis (fast/ok/slow)
   - Rep validation (duration 0.8-3.0s, ROM ≥60% baseline)

3. **Pose Processing** (`src/utils/poseProcessing.ts`)

   - Exponential moving average smoothing (α=0.2)
   - Frame interpolation (up to 3 missing frames)
   - Framing validation (all key joints visible)
   - Angle calculation utilities
   - Velocity calculation

4. **Workout Database** (`src/utils/workoutDatabase.ts`)

   - Save completions to Supabase
   - Update user stats (total workouts, streak)
   - Streak calculation

5. **UI Components**
   - Confetti component with Reanimated
   - Status overlays
   - Progress card matching design spec

### ✅ Features

- Camera permissions (iOS & Android)
- 24 FPS camera preview
- Haptic feedback on rep completion
- Auto-completion at 10 reps with confetti
- Database persistence
- Streak tracking
- Navigation integration

## Current State: Simulated Pose Detection

The current implementation uses **simulated pose data** to demonstrate the full workout flow:

```typescript
// SquatCounterScreen.tsx lines 88-128
const generateSimulatedPose = (phase: number): Pose => {
  // Simulates a complete squat cycle every ~3.3 seconds
  // This allows testing of the entire state machine
};
```

### Why Simulation?

1. **Rapid Development**: Test UI/UX without ML Kit complexity
2. **Deterministic Testing**: Reliable rep counting for QA
3. **Architecture Validation**: Ensures state machine works correctly
4. **Easy Integration Path**: Clear separation of concerns

## Integrating Real ML Kit Pose Detection

### Option 1: Native Module (Recommended for Production)

Create a native module that uses ML Kit directly:

**iOS (Swift):**

```swift
import MLKitPoseDetection
import MLKitVision

@objc(PoseDetector)
class PoseDetector: NSObject {
  @objc
  func detectPose(_ imageData: Data,
                  resolve: @escaping RCTPromiseResolveBlock,
                  reject: @escaping RCTPromiseRejectBlock) {
    // Initialize ML Kit pose detector
    let options = PoseDetectorOptions()
    options.detectorMode = .stream
    let poseDetector = PoseDetector.poseDetector(options: options)

    // Convert image and detect
    let visionImage = VisionImage(buffer: imageBuffer)
    poseDetector.process(visionImage) { pose, error in
      // Convert pose to JSON and resolve
    }
  }
}
```

**Android (Kotlin):**

```kotlin
import com.google.mlkit.vision.pose.PoseDetection
import com.google.mlkit.vision.pose.PoseDetector

class PoseDetectorModule(reactContext: ReactApplicationContext)
    : ReactContextBaseJavaModule(reactContext) {

    private val detector = PoseDetection.getClient(options)

    @ReactMethod
    fun detectPose(imageUri: String, promise: Promise) {
        val image = InputImage.fromFilePath(context, Uri.parse(imageUri))
        detector.process(image)
            .addOnSuccessListener { pose ->
                // Convert pose to WritableMap and resolve
            }
    }
}
```

### Option 2: VisionCamera Frame Processor Plugin

Create a native frame processor plugin:

```typescript
// Install: vision-camera-plugin-mlkit-pose
// Or create custom plugin

import { useFrameProcessor } from 'react-native-vision-camera';
import { detectPose } from 'vision-camera-mlkit-pose';

const frameProcessor = useFrameProcessor(frame => {
  'worklet';
  const poses = detectPose(frame);
  runOnJS(handlePose)(poses[0]);
}, []);
```

### Integration Steps

1. **Install ML Kit Dependencies**

   ```bash
   # iOS
   pod 'GoogleMLKit/PoseDetection'

   # Android
   implementation 'com.google.mlkit:pose-detection:18.0.0-beta3'
   ```

2. **Replace Simulation**

   In `SquatCounterScreen.tsx`, replace:

   ```typescript
   // OLD:
   const pose = generateSimulatedPose(simulationPhase.current);

   // NEW:
   const pose = await detectPoseFromFrame(frame);
   ```

3. **Convert ML Kit Format**

   ```typescript
   function convertMLKitPose(mlkitPose: MLKitPose): Pose {
     return {
       leftShoulder: mlkitPose.landmarks[11],
       rightShoulder: mlkitPose.landmarks[12],
       leftHip: mlkitPose.landmarks[23],
       rightHip: mlkitPose.landmarks[24],
       leftKnee: mlkitPose.landmarks[25],
       rightKnee: mlkitPose.landmarks[26],
       leftAnkle: mlkitPose.landmarks[27],
       rightAnkle: mlkitPose.landmarks[28],
       score: mlkitPose.confidence,
     };
   }
   ```

4. **Update Frame Processing**

   ```typescript
   const startRealPoseDetection = () => {
     frameProcessingInterval.current = setInterval(async () => {
       if (!isActive || processingFrame.current) return;
       processingFrame.current = true;

       try {
         // Take photo or process frame
         const photo = await cameraRef.current?.takeSnapshot({
           quality: 50,
           skipMetadata: true,
         });

         // Detect pose
         const mlkitPose = await detectPose(photo.path);
         const pose = convertMLKitPose(mlkitPose);

         // Process with state machine (same as simulation)
         const smoothedPose = smoothPose(pose, Date.now());
         const repEvent = repStateMachine.process(smoothedPose);
         if (repEvent) handleRepEvent(repEvent);
       } finally {
         processingFrame.current = false;
       }
     }, 84); // Process every 2nd frame at 24fps
   };
   ```

## Performance Optimization

### Current Optimizations

- ✅ Keep screen awake during workout
- ✅ Process every 2nd frame (42ms interval @ 24fps)
- ✅ Exponential smoothing reduces jitter
- ✅ Frame interpolation handles missed detections

### TODO for Production

- [ ] Thermal throttling: reduce FPS if device hot
- [ ] Adaptive frame skipping based on pose confidence
- [ ] Background/foreground handling
- [ ] Memory management for long workouts

## Testing the Current Implementation

### Manual Testing

1. Build and run the app
2. Log in
3. From home screen, tap "START" button
4. Camera preview will appear
5. Tap "START" in progress card
6. Watch simulated reps count automatically
7. At 10 reps, confetti appears and returns home
8. Verify workout saved (streak increments)

### Simulation Behavior

- One simulated rep completes every ~3.3 seconds
- Full 10 reps takes ~33 seconds
- State transitions are visible in status overlay
- Haptic feedback triggers on each rep

## Architecture Diagram

```
┌─────────────────┐
│ SquatCounter    │
│    Screen       │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼──┐  ┌──▼────┐
│Camera│  │Pose   │ <- Currently: Simulated
│      │  │Detect │    Future: ML Kit
└───┬──┘  └──┬────┘
    │        │
    └────┬───┘
         │
    ┌────▼─────────┐
    │ Pose         │
    │ Processing   │
    │ (smoothing)  │
    └────┬─────────┘
         │
    ┌────▼─────────┐
    │ Rep State    │
    │ Machine      │
    └────┬─────────┘
         │
    ┌────▼─────────┐
    │ Rep Events   │
    │ + Haptics    │
    └────┬─────────┘
         │
    ┌────▼─────────┐
    │ UI Updates   │
    │ + Database   │
    └──────────────┘
```

## File Structure

```
src/
├── screens/
│   └── SquatCounterScreen.tsx       # Main workout screen
├── components/
│   └── Confetti.tsx                 # Confetti animation
├── utils/
│   ├── poseProcessing.ts            # Smoothing, angles, velocity
│   ├── repStateMachine.ts           # Core counting logic
│   └── workoutDatabase.ts           # Supabase integration
└── types/
    └── pose.ts                      # Type definitions
```

## Dependencies

- `react-native-vision-camera` - Camera with frame processors
- `react-native-worklets-core` - Worklet support
- `react-native-reanimated` - Animations (confetti)
- `react-native-gesture-handler` - Required by VisionCamera
- `react-native-haptic-feedback` - Haptic feedback
- `@supabase/supabase-js` - Database
- Future: ML Kit native modules

## Next Steps

1. **Integrate Real ML Kit Pose Detection**

   - Create native modules for iOS/Android
   - Or find/create VisionCamera plugin
   - Replace simulation with real detection

2. **Add Calibration Flow**

   - First 5 reps establish baseline
   - Show "Calibrating..." UI
   - Optional: allow skipping with default thresholds

3. **Enhanced Feedback**

   - ROM progress bar
   - Tempo indicator
   - Depth gauge visualization
   - Skeleton overlay on camera

4. **Performance Tuning**

   - Test on low-end devices
   - Measure battery impact
   - Optimize for thermal management
   - Profile frame processing latency

5. **Analytics & Telemetry**
   - Track accuracy metrics
   - Log false positives/negatives
   - Device-specific performance data
   - User completion rates

## Known Limitations

1. **Simulated Poses**: Not real detection - predictable timing
2. **No Skeleton Overlay**: Camera shows raw video
3. **Fixed Calibration**: No adaptive baseline
4. **No Form Feedback**: Only counts reps, doesn't judge form

## Success Metrics (Current)

✅ UI matches design spec
✅ Navigation works correctly
✅ State machine transitions properly
✅ Database integration works
✅ Confetti animates on completion
✅ Haptics trigger on rep
✅ No memory leaks or crashes

## Success Metrics (After ML Kit Integration)

- [ ] ≥95% rep counting precision
- [ ] ≥90% rep counting recall
- [ ] ≥80% depth detection agreement with human rater
- [ ] Median latency ≤120ms per frame
- [ ] Works in varied lighting conditions
- [ ] Handles different body types and clothing

## Troubleshooting

### Camera doesn't appear

- Check permissions in device settings
- Verify Info.plist / AndroidManifest.xml permissions
- Ensure VisionCamera pods installed

### Reps count too fast/slow

- Adjust simulation timing in `generateSimulatedPose`
- Tune velocity thresholds in `repStateMachine.ts`
- Modify MIN_DESCENT_DURATION, MIN_ASCENT_DURATION

### Confetti doesn't show

- Check Reanimated plugin in babel.config.js
- Verify Reanimated pods installed
- Look for animation errors in console

### Database errors

- Verify Supabase connection in `.env`
- Check user authentication
- Confirm database schema matches

## Credits

Implementation based on `2d-pose-squat-counter-impl-plan.md`
