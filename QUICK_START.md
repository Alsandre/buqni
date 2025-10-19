# Quick Start - Home Page Setup

## 🎯 What You Need To Do Now

### Step 1: Set Up Database (5 minutes)

**REQUIRED** - The app won't show real data without this

1. Open Supabase: https://app.supabase.com
2. Go to SQL Editor
3. Copy and run ALL SQL queries from `DATABASE_SETUP_GUIDE.md`
   - UUID extension
   - profiles table
   - workouts table
   - daily_completions table
   - auto-profile trigger
   - Create profile for existing users

### Step 2: Restart App

```bash
# Stop current metro (Ctrl+C)
npm start -- --reset-cache

# In another terminal:
npm run ios
# or
npm run android
```

### Step 3: Test the Flow

1. ✅ Login with your account
2. ✅ See HomeScreen (not the old Agora lobby)
3. ✅ Check streak shows 0
4. ✅ History list is empty
5. ✅ Click "JOIN CALL" → goes to Agora lobby
6. ✅ Click "Back to Home" → returns to HomeScreen
7. ✅ Click "START" → shows "Coming Soon" alert
8. ✅ Click "Logout" → returns to login

## ✨ What's New

### Home Screen Features:

- 📅 Current date display
- 🔥 Streak counter (starts at 0)
- 📊 Workout history (last 4 days with checkmarks)
- 💪 Two action buttons: JOIN CALL & START
- 🏠 Bottom navigation (visual only for now)

### Navigation Flow:

```
Login → Home (NEW!)
  ├─ JOIN CALL → Agora Lobby → Video Call
  ├─ START → Alert (solo mode coming soon)
  └─ Logout
```

### Protected:

All pages after login require authentication. Can't access without being logged in.

## 📋 Files Changed

**Created:**

- `src/screens/HomeScreen.tsx` - Main home page
- `src/utils/database.ts` - Supabase utilities

**Modified:**

- `App.tsx` - Navigation logic
- `src/types/index.ts` - New types

**Documentation:**

- `DATABASE_SETUP_GUIDE.md` - SQL setup instructions
- `HOME_SCREEN_IMPLEMENTATION.md` - Technical details

## 🎨 Design

Matches your mockup perfectly:

- Light purple cards
- Orange accent for streak number
- Clean, modern layout
- Responsive on all screen sizes

## 🐛 If Something's Wrong

### App crashes on login:

- Did you run ALL database SQL queries?
- Try creating profile manually (see DATABASE_SETUP_GUIDE.md Step 6)

### Stuck on loading:

- Check Supabase is accessible
- Check console for errors
- Make sure .env file has correct credentials

### Old lobby shows instead of HomeScreen:

- Clear cache and rebuild: `npm start -- --reset-cache`
- Make sure you saved all files

## ✅ Success Looks Like:

When you login, you should see:

```
┌─────────────────────────────┐
│ SUNDAY OCTOBER 19           │
│                             │
│ ┌───────────────────────┐   │
│ │ MY STREAK:      [37]  │   │  ← (yours will show 0)
│ └───────────────────────┘   │
│                             │
│ HISTORY         See all     │
│ ┌───────────────────────┐   │
│ │ OCTOBER 19        ✓   │   │
│ │ OCTOBER 18        ✓   │   │
│ │ OCTOBER 17        ✓   │   │
│ │ OCTOBER 16        ✓   │   │
│ └───────────────────────┘   │
│                             │
│ DON'T LOSE YOUR STREAK!     │
│ [JOIN CALL]  [START]        │
│                             │
│    🏠    📊    ⚙️          │
└─────────────────────────────┘
```

## 🚀 Next: Solo AI Mode

Once this is working, we'll implement the "START" button with:

- Camera + ML pose detection
- Automatic squat counting
- Progress tracking (0/10)
- Streak updates after completion

For now, it's just a placeholder with an alert.

## 📝 Questions?

- Check `HOME_SCREEN_IMPLEMENTATION.md` for technical details
- Check `DATABASE_SETUP_GUIDE.md` for database help
- All features are protected by authentication ✓
- Partner mode (JOIN CALL) still works as before ✓
