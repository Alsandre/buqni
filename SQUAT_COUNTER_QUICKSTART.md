# Squat Counter - Quick Start Guide

## Prerequisites

- Node.js ≥20
- React Native development environment set up
- iOS: Xcode, CocoaPods
- Android: Android Studio, SDK
- Supabase account with database configured

## Installation

1. **Install Dependencies**

   ```bash
   npm install
   ```

2. **iOS Setup**

   ```bash
   cd ios && pod install && cd ..
   ```

3. **Environment Variables**

   Ensure `.env` file has Supabase credentials:

   ```
   SUPABASE_URL=your_supabase_url
   SUPABASE_ANON_KEY=your_anon_key
   ```

## Running the App

### iOS

```bash
npm run ios
```

### Android

```bash
npm run android
```

## Using the Squat Counter

1. **Login/Sign Up**

   - Create an account or login
   - This is required for workout tracking

2. **Navigate to Squat Counter**

   - From home screen, tap "START" button
   - This launches the squat counter

3. **Grant Camera Permission**

   - Allow camera access when prompted
   - This is required for workout tracking

4. **Start Workout**

   - Camera preview will appear
   - Tap "START" button in the progress card
   - Simulated squats will begin counting automatically

5. **Watch Progress**

   - Counter shows current rep: 0/10, 1/10, etc.
   - Status overlay shows current state (IDLE, DESCENT, BOTTOM, ASCENT, LOCKOUT)
   - Haptic feedback on each completed rep

6. **Complete Workout**
   - At 10 reps, confetti animation appears
   - Workout automatically saves to database
   - Returns to home screen after 3 seconds
   - Your streak will be updated

## Testing Without a Device

The squat counter uses **simulated pose detection** for MVP testing. This means:

- ✅ You can test the entire flow without doing actual squats
- ✅ Reps count automatically (one every ~3.3 seconds)
- ✅ All features work: haptics, confetti, database saving
- ✅ Perfect for UI/UX testing and QA

## What Gets Saved

Each workout completion saves:

- Date of workout
- Increments total workout count
- Updates current streak
- Updates longest streak

Check your home screen to see updated stats!

## Troubleshooting

### "Camera permission required"

- Go to Settings > Buqni > Allow Camera
- Restart the app

### Reps not counting

- Make sure you pressed "START" button
- Check console for errors
- Simulated reps count automatically, no actual movement needed

### Confetti not appearing

- Check that all pods are installed: `cd ios && pod install`
- Verify Reanimated plugin in babel.config.js
- Clean build: `cd ios && rm -rf build && cd ..`

### Database errors

- Verify `.env` has correct Supabase credentials
- Check that you're logged in
- Verify `daily_completions` and `user_profiles` tables exist in Supabase

### Build errors

```bash
# iOS: Clean and rebuild
cd ios
rm -rf build Pods Podfile.lock
pod install
cd ..
npm run ios

# Android: Clean
cd android
./gradlew clean
cd ..
npm run android
```

## Development

### File Structure

```
src/
├── screens/
│   └── SquatCounterScreen.tsx       # Main workout screen
├── components/
│   └── Confetti.tsx                 # Confetti animation
├── utils/
│   ├── poseProcessing.ts            # Pose smoothing & angles
│   ├── repStateMachine.ts           # Rep counting logic
│   └── workoutDatabase.ts           # Supabase integration
└── types/
    └── pose.ts                      # Type definitions
```

### Making Changes

**Adjust Rep Count Target:**

```typescript
// src/screens/SquatCounterScreen.tsx
const TARGET_REPS = 10; // Change to any number
```

**Adjust Rep Speed (for simulation):**

```typescript
// src/screens/SquatCounterScreen.tsx
// In startSimulation(), change interval:
}, 42); // Lower = faster reps, Higher = slower reps
```

**Adjust Rep Validation:**

```typescript
// src/utils/repStateMachine.ts
const MIN_REP_DURATION = 800; // Minimum rep time (ms)
const MAX_REP_DURATION = 3000; // Maximum rep time (ms)
const MIN_ROM_PERCENT = 60; // Minimum range of motion %
```

**Adjust Depth Detection:**

```typescript
// src/utils/repStateMachine.ts
const DEPTH_KNEE_ANGLE = 95; // degrees for "below parallel"
```

## Next Steps

See `SQUAT_COUNTER_IMPLEMENTATION.md` for:

- Detailed architecture explanation
- How to integrate real ML Kit pose detection
- Performance optimization strategies
- Production deployment checklist

## Demo Mode

The current implementation is in "demo mode" with simulated poses:

- Perfect for stakeholder demos
- No need to do actual squats
- Consistent, predictable behavior
- Easy to test edge cases

When ready for production, follow the ML Kit integration guide in the implementation doc.

## Support

For issues or questions:

1. Check `SQUAT_COUNTER_IMPLEMENTATION.md`
2. Review console logs for errors
3. Verify all dependencies are installed
4. Try clean build

Happy counting! 💪
