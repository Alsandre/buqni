import { supabase } from '../config/supabase';
import { UserProfile, DailyCompletion } from '../types';

/**
 * Fetch user profile with streak information
 */
export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in fetchUserProfile:', error);
    return null;
  }
}

/**
 * Fetch workout history for the last N days
 */
export async function fetchWorkoutHistory(
  userId: string,
  days: number = 7
): Promise<DailyCompletion[]> {
  try {
    // Calculate date N days ago
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('daily_completions')
      .select('*')
      .eq('user_id', userId)
      .gte('date', startDateStr)
      .order('date', { ascending: false });

    if (error) {
      console.error('Error fetching workout history:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in fetchWorkoutHistory:', error);
    return [];
  }
}

/**
 * Calculate current streak from daily completions
 * Streak = consecutive days with workouts, including today
 */
export function calculateStreak(completions: DailyCompletion[]): number {
  if (completions.length === 0) return 0;

  // Sort by date descending (most recent first)
  const sorted = [...completions].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let checkDate = new Date(today);

  for (const completion of sorted) {
    const completionDate = new Date(completion.date);
    completionDate.setHours(0, 0, 0, 0);

    // Check if this completion is for the date we're checking
    if (completionDate.getTime() === checkDate.getTime()) {
      streak++;
      // Move to previous day
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (completionDate.getTime() < checkDate.getTime()) {
      // Gap in streak, we're done
      break;
    }
  }

  return streak;
}

/**
 * Initialize user profile if it doesn't exist
 * This is a fallback in case the trigger didn't fire
 */
export async function initializeUserProfile(userId: string): Promise<void> {
  try {
    // Check if profile exists
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (existingProfile) {
      return; // Profile already exists
    }

    // Get user metadata from auth
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) return;

    // Create profile
    const { error } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        first_name: user.user_metadata?.first_name || '',
        last_name: user.user_metadata?.last_name || '',
        total_workouts: 0,
        current_streak: 0,
        longest_streak: 0,
      });

    if (error) {
      console.error('Error creating user profile:', error);
    }
  } catch (error) {
    console.error('Error in initializeUserProfile:', error);
  }
}

/**
 * Get last N days with completion status
 * Returns array of {date: string, completed: boolean}
 */
export function getLastDaysWithStatus(
  completions: DailyCompletion[],
  days: number = 7
): Array<{ date: Date; dateStr: string; completed: boolean }> {
  const result: Array<{ date: Date; dateStr: string; completed: boolean }> = [];
  const completionDates = new Set(completions.map(c => c.date));
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < days; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    result.push({
      date,
      dateStr,
      completed: completionDates.has(dateStr),
    });
  }

  return result;
}

