# Database Setup Guide - REQUIRED STEP

## Overview

You need to run these SQL queries in your Supabase SQL Editor to create the database tables for the home page to work.

## How to Access SQL Editor

1. Go to https://app.supabase.com
2. Select your project
3. Click on "SQL Editor" in the left sidebar
4. Click "New query"

## Step 1: Enable UUID Extension

```sql
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

Click "Run" or press Cmd/Ctrl + Enter

## Step 2: Create Profiles Table

```sql
-- User profiles table (extends auth.users)
CREATE TABLE public.profiles (
  id uuid REFERENCES auth.users(id) PRIMARY KEY,
  first_name text,
  last_name text,
  total_workouts int DEFAULT 0,
  current_streak int DEFAULT 0,
  longest_streak int DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create policy: Users can view their own profile
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Create policy: Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- Create policy: Users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);
```

## Step 3: Create Workouts Table

```sql
-- Workouts tracking table
CREATE TABLE public.workouts (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  workout_type text CHECK (workout_type IN ('solo', 'partner')) NOT NULL,
  completed_at timestamp with time zone DEFAULT now(),
  reps int NOT NULL,
  duration_seconds int,
  avg_tempo_seconds decimal,
  depth_pass_percentage decimal,
  rep_data jsonb
);

-- Enable Row Level Security
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;

-- Create policy: Users can view their own workouts
CREATE POLICY "Users can view own workouts"
  ON public.workouts
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create policy: Users can insert their own workouts
CREATE POLICY "Users can insert own workouts"
  ON public.workouts
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX workouts_user_id_idx ON public.workouts(user_id, completed_at DESC);
```

## Step 4: Create Daily Completions Table

```sql
-- Daily completions for streak tracking
CREATE TABLE public.daily_completions (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  date date NOT NULL,
  workout_count int DEFAULT 1,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id, date)
);

-- Enable Row Level Security
ALTER TABLE public.daily_completions ENABLE ROW LEVEL SECURITY;

-- Create policy: Users can view their own completions
CREATE POLICY "Users can view own completions"
  ON public.daily_completions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create policy: Users can insert their own completions
CREATE POLICY "Users can insert own completions"
  ON public.daily_completions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create policy: Users can update their own completions
CREATE POLICY "Users can update own completions"
  ON public.daily_completions
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create index for fast streak queries
CREATE INDEX daily_completions_user_date_idx
  ON public.daily_completions(user_id, date DESC);
```

## Step 5: Create Auto-Profile Trigger

```sql
-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name'
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call function on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

## Step 6: Create Profile for Your Existing User

Since you already registered before creating the tables, run this to create your profile:

```sql
-- Replace 'YOUR_USER_ID' with your actual user ID
-- You can find your user ID in Authentication > Users in Supabase dashboard

INSERT INTO public.profiles (id, first_name, last_name, total_workouts, current_streak, longest_streak)
SELECT
  id,
  raw_user_meta_data->>'first_name' as first_name,
  raw_user_meta_data->>'last_name' as last_name,
  0,
  0,
  0
FROM auth.users
WHERE email = 'your.email@example.com';  -- Replace with your actual email
```

OR you can just run this to create profiles for ALL existing users:

```sql
-- Create profiles for all existing users who don't have one
INSERT INTO public.profiles (id, first_name, last_name, total_workouts, current_streak, longest_streak)
SELECT
  u.id,
  u.raw_user_meta_data->>'first_name' as first_name,
  u.raw_user_meta_data->>'last_name' as last_name,
  0,
  0,
  0
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
WHERE p.id IS NULL;
```

## Verification

After running all queries, verify in Supabase:

1. Go to "Table Editor"
2. You should see:

   - ✅ `profiles` table
   - ✅ `workouts` table
   - ✅ `daily_completions` table

3. Check your profile:
   - Click on `profiles` table
   - You should see your user record with streak 0

## Testing the App

After database setup:

1. Restart your app (Metro bundler)
2. Login
3. You should see the Home screen with:
   - Current date at top
   - "MY STREAK: 0" card
   - Empty history list
   - "DON'T LOSE YOUR STREAK!" section
   - "JOIN CALL" and "START" buttons

## Troubleshooting

### "Cannot read properties of null"

- Run the Step 6 query to create your profile
- Restart the app

### "Row Level Security policy violation"

- Make sure all RLS policies were created (Step 2, 3, 4)
- Check that you're logged in

### Profile not showing first/last name

- The trigger only works for NEW users
- Use the Step 6 query to manually create profile with metadata

## Next Steps

Once database is set up and home page is working:

- "JOIN CALL" will navigate to the Agora partner mode (already working)
- "START" will show "Coming soon" alert (solo AI mode - next phase)
- Logout works from the home screen
- After completing workouts, streak will automatically update
