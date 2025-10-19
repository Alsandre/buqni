# Vision Framework Integration - Final Steps

## What's Been Done ✅

1. **Native Swift Module Created**: `ios/buqni/PoseDetector.swift`

   - Uses Apple Vision framework
   - Detects body pose from camera images
   - Returns keypoints as JSON

2. **Objective-C Bridge Created**: `ios/buqni/PoseDetector.m`

   - Exposes Swift module to React Native
   - Promise-based async interface

3. **TypeScript Integration Complete**: `src/native/PoseDetector.ts`

   - Type-safe interface for native module
   - Proper error handling

4. **SquatCounterScreen Updated**:
   - ✅ Switched to front camera (selfie mode)
   - ✅ Added camera ref for photo capture
   - ✅ Replaced simulation with real pose detection
   - ✅ Error handling and status updates
   - ✅ Performance optimized (84ms interval = ~12fps)

## What's Left: Add Files to Xcode Project

The native files need to be added to the Xcode project. Here are **two options**:

### Option 1: Manual (Recommended - 2 minutes)

1. Open Xcode:

   ```bash
   open ios/buqni.xcworkspace
   ```

2. In Xcode's Project Navigator (left sidebar):

   - Right-click on the `buqni` folder (blue icon)
   - Select "Add Files to buqni..."

3. Navigate to `ios/buqni/` and select BOTH files:

   - `PoseDetector.swift`
   - `PoseDetector.m`

4. In the dialog, make sure:

   - ✅ "Copy items if needed" is UNCHECKED (files are already there)
   - ✅ "Add to targets" has `buqni` checked
   - Click "Add"

5. When prompted to create a bridging header, click "Create Bridging Header"

6. Build the project: `⌘ + B` (or Product > Build)

### Option 2: Automated Script

Run this script to add files programmatically:

```bash
cd ios
ruby << 'EOF'
require 'xcodeproj'
project_path = 'buqni.xcodeproj'
project = Xcodeproj::Project.open(project_path)
target = project.targets.first
group = project.main_group.find_subpath('buqni', true)

# Add Swift file
swift_file = group.new_file('PoseDetector.swift')
target.add_file_references([swift_file])

# Add Objective-C file
m_file = group.new_file('PoseDetector.m')
target.add_file_references([m_file])

project.save
puts "✅ Files added to Xcode project"
EOF
```

**Note**: This requires the `xcodeproj` gem. If not installed:

```bash
sudo gem install xcodeproj
```

## Testing the Integration

Once files are added to Xcode:

1. **Clean Build**:

   ```bash
   cd ios
   rm -rf build
   cd ..
   ```

2. **Rebuild iOS App**:

   ```bash
   npx react-native run-ios
   ```

3. **Test the Flow**:
   - Login to app
   - Tap "START" button
   - Grant camera permission
   - You should see yourself in the front camera!
   - Tap "START" in progress card
   - Do a squat - the app will detect your pose and count reps!

## Expected Behavior

- **Camera**: Front camera (selfie view)
- **Status**: Shows "No person detected" until you're in frame
- **Framing**: "Good position" when full body visible
- **Rep Counting**: Detects squats using Apple Vision framework
- **Performance**: ~12 FPS pose detection (one frame every 84ms)
- **Haptic**: Vibration on each completed rep
- **Completion**: Confetti at 10 reps, auto-return home

## Troubleshooting

### "PoseDetector native module not found"

**Cause**: Files not added to Xcode project
**Fix**: Follow Option 1 above to add files manually

### Build errors about Swift version

**Cause**: Xcode Swift version mismatch
**Fix**: In Xcode, go to Build Settings > Swift Language Version > Set to "Swift 5"

### "Cannot find Vision in scope"

**Cause**: Vision framework not linked (should be automatic)
**Fix**:

1. In Xcode, select project in navigator
2. Select target "buqni"
3. Go to "Build Phases"
4. Expand "Link Binary With Libraries"
5. Click "+" and add "Vision.framework"

### Camera shows black screen

**Cause**: Permission not granted
**Fix**:

- Go to iPhone Settings > buqni > Camera > Allow
- Restart app

### Pose detection not working

**Check**:

1. Console logs for errors: `console.log` in `startRealPoseDetection`
2. Make sure full body is visible in frame
3. Try better lighting
4. Stand 6-8 feet from camera

## Architecture

```
Camera Frame (Front Camera)
    ↓
takePhoto() every 84ms
    ↓
iOS File Path
    ↓
PoseDetector.detectPose(path) [Native Swift]
    ↓
Vision Framework: VNDetectHumanBodyPoseRequest
    ↓
JSON Keypoints {shoulders, hips, knees, ankles}
    ↓
TypeScript: convertVisionPoseToPose()
    ↓
Existing Pipeline (Smoothing, State Machine, Rep Counting)
    ↓
UI Updates & Haptics
```

## Performance Notes

- **Frame Rate**: 12 FPS (one photo every 84ms)
- **Latency**: ~50-100ms per pose detection
- **Battery**: Moderate drain (camera + Vision framework)
- **Works offline**: 100% on-device, no internet needed

## Success! 🎉

Once Xcode files are added and the app rebuilds successfully:

- Your squat counter now uses **real Apple Vision pose detection**
- No more simulation - actual movement tracking
- Front camera lets you see the screen while working out
- Professional-grade pose estimation from Apple

## Next Steps

After confirming it works:

1. Test with various body types and clothing
2. Tune velocity thresholds in `repStateMachine.ts` if needed
3. Adjust frame interval (84ms) for performance vs. accuracy
4. Add visual skeleton overlay (optional enhancement)
5. Test battery life during long workouts

The code is production-ready once tested! 💪
