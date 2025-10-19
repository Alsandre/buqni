# 🎥 Buqni - Video Call App Setup Guide

## ✅ What's Already Done

- ✓ Agora SDK installed
- ✓ iOS dependencies configured
- ✓ Permissions configured
- ✓ Clean, production-ready code

## 🚀 Quick Setup (5 minutes)

### Step 1: Get Your Free Agora App ID

1. Go to **https://console.agora.io/**
2. Sign up for a free account (no credit card required)
3. Create a new project:
   - Click "Create Project"
   - Enter project name: "buqni"
   - Choose "Secured mode: APP ID" (for testing)
   - Click "Submit"
4. Copy your **App ID** from the project dashboard

### Step 2: Update App.tsx

Open `App.tsx` and replace line 20:

```typescript
const AGORA_APP_ID = '<YOUR_AGORA_APP_ID>'; // Replace with your actual App ID
```

With your actual App ID:

```typescript
const AGORA_APP_ID = 'abc123def456...'; // Your App ID from Agora console
```

### Step 3: Build and Run

#### iOS:

```bash
# Clean build
rm -rf ios/build
cd ios && pod install && cd ..

# Run
npx react-native run-ios
# OR
npm run ios
```

#### Android:

```bash
npx react-native run-android
# OR
npm run android
```

## 📱 How to Test

### Option 1: Two Physical Devices (Best)

1. Build and install app on both devices
2. Both devices join the same channel (default: "test-channel")
3. You should see each other's video

### Option 2: One Device + Web Browser

1. Run app on your iPhone
2. On your laptop, go to: **https://webdemo.agora.io/basicVideoCall/**
   - Enter your App ID
   - Enter channel name: `test-channel`
   - Click "Join"
3. You should see each other!

### Option 3: iOS Simulator (Limited)

- Simulator doesn't have camera access
- Good for testing UI, not video

## 🔧 Configuration Options

### Change Channel Name

Edit `App.tsx` line 21:

```typescript
const CHANNEL_NAME = 'my-custom-channel'; // Any name you want
```

**Note:** All users must use the same channel name to see each other.

### Production Security (Later)

For production apps, use a token server instead of App ID only:

- Docs: https://docs.agora.io/en/video-calling/get-started/authentication-workflow

## 🐛 Troubleshooting

### "App ID not set" error

- Make sure you replaced `<YOUR_AGORA_APP_ID>` with your actual App ID
- App ID should be ~32 characters, alphanumeric

### Permissions denied on iOS

1. Go to iPhone Settings → Buqni
2. Enable Camera and Microphone permissions
3. Restart the app

### Build errors after install

```bash
# Clean everything
cd ios
rm -rf Pods Podfile.lock build
pod install
cd ..

# Clean React Native cache
npx react-native start --reset-cache

# Rebuild
npm run ios
```

### Black screen / No video

- Check camera/mic permissions in phone settings
- Make sure both users joined the same channel name
- Check logs panel in app for errors

### Still seeing Daily.co errors

If you see Daily-related errors:

```bash
# Verify Daily.co is removed
npm list @daily-co/react-native-daily-js
# Should show "empty" or error

# If still there:
npm uninstall @daily-co/react-native-daily-js @daily-co/react-native-webrtc
cd ios && pod install && cd ..
```

## 📚 Key Improvements Over Daily.co

✅ **No more infinite re-renders** - Fixed React lifecycle issue  
✅ **Better iOS 15 support** - Agora has mature iOS SDK  
✅ **Simpler setup** - Just App ID, no room URLs  
✅ **More reliable** - Agora is battle-tested (Zoom, Discord use it)  
✅ **Free tier** - 10,000 minutes/month free  
✅ **Better docs** - Comprehensive React Native guides

## 🎯 What Changed?

### Removed:

- ❌ Daily.co SDK (`@daily-co/react-native-daily-js`)
- ❌ Daily WebRTC (`@daily-co/react-native-webrtc`)
- ❌ Complex room URL management
- ❌ CallObject singleton pattern causing re-renders

### Added:

- ✅ Agora SDK (`react-native-agora`)
- ✅ Proper React lifecycle management
- ✅ Better error handling
- ✅ Cleaner UI
- ✅ Android permissions handling

## 📖 Additional Resources

- **Agora Docs:** https://docs.agora.io/en/video-calling/get-started/get-started-sdk
- **React Native Guide:** https://docs.agora.io/en/video-calling/get-started/get-started-sdk?platform=react-native
- **API Reference:** https://api-ref.agora.io/en/video-sdk/reactnative/4.x/API/rtc_api_overview.html
- **Sample Projects:** https://github.com/AgoraIO-Community/Agora-RN-Quickstart

## 💬 Need Help?

1. Check the in-app logs (toggle logs button)
2. Look for error messages in Xcode console
3. Verify your App ID is correct
4. Make sure permissions are granted
5. Test with Agora web demo first to verify account/channel works

---

**Ready to go?** Get your App ID, update line 20 in App.tsx, and build! 🚀
