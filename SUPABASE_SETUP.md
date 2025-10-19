# Supabase Setup Guide

## 1. Get Your Supabase Credentials

1. Go to your Supabase project dashboard: https://app.supabase.com
2. Click on your project
3. Go to **Settings** → **API**
4. Copy the following:
   - **Project URL** (e.g., `https://xxxxx.supabase.co`)
   - **anon/public key** (starts with `eyJ...`)

## 2. Update Configuration

Open `src/config/supabase.ts` and replace:

```typescript
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
```

With your actual credentials:

```typescript
const SUPABASE_URL = 'https://xxxxx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJ...your-key...';
```

## 3. Set Up Database Tables

Run these SQL queries in your Supabase SQL Editor:

### Enable UUID Extension

```sql
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

### Create Users Table

```sql
-- This table is automatically created by Supabase Auth
-- We'll extend it with a profile table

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

### Create Workouts Table

```sql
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

### Create Daily Completions Table

```sql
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

-- Create index for fast streak queries
CREATE INDEX daily_completions_user_date_idx
  ON public.daily_completions(user_id, date DESC);
```

### Create Function to Auto-Create Profile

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

## 4. Configure Email Settings (Optional)

For email verification to work:

1. Go to **Authentication** → **Email Templates**
2. Customize the confirmation email (optional)
3. For testing, you can disable email confirmation:
   - Go to **Authentication** → **Settings**
   - Turn off "Enable email confirmations"

## 5. Test the Setup

1. Start your React Native app: `npm run ios` or `npm run android`
2. Try signing up with a test email
3. Check Supabase dashboard → **Authentication** → **Users** to see the new user

## Troubleshooting

### "Invalid API credentials"

- Double-check your `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `src/config/supabase.ts`
- Make sure there are no extra spaces or quotes

### "User already registered"

- This email is already in use
- Try a different email or reset the password

### Email not sending

- For development, you can disable email confirmation in Supabase settings
- For production, configure a custom SMTP server in Supabase

### Cannot insert into profiles table

- Make sure the trigger `on_auth_user_created` is set up correctly
- Check Supabase logs for any errors

## Next Steps

Once authentication is working:

1. Implement the Home/Lobby screen with streak display
2. Build the Solo AI workout screen with camera + ML
3. Add workout logging to Supabase after each session
