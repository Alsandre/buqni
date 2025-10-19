import { supabase } from '../config/supabase';

/**
 * Save workout completion to database
 */
export async function saveWorkoutCompletion(userId: string): Promise<boolean> {
  try {
    const today = new Date().toISOString().split('T')[0];

    // Check if completion already exists for today
    const { data: existing } = await supabase
      .from('daily_completions')
      .select('id, workout_count')
      .eq('user_id', userId)
      .eq('date', today)
      .single();

    if (existing) {
      // Update existing completion
      const { error } = await supabase
        .from('daily_completions')
        .update({ workout_count: existing.workout_count + 1 })
        .eq('id', existing.id);

      if (error) {
        console.error('Error updating daily completion:', error);
        return false;
      }
    } else {
      // Create new completion
      const { error } = await supabase
        .from('daily_completions')
        .insert({
          user_id: userId,
          date: today,
          workout_count: 1,
        });

      if (error) {
        console.error('Error creating daily completion:', error);
        return false;
      }
    }

    // Update user profile stats
    await updateUserStats(userId);

    return true;
  } catch (error) {
    console.error('Error saving workout completion:', error);
    return false;
  }
}

/**
 * Update user profile statistics
 */
async function updateUserStats(userId: string): Promise<void> {
  try {
    // Get current profile
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('total_workouts, current_streak, longest_streak')
      .eq('id', userId)
      .single();

    if (!profile) return;

    // Increment total workouts
    const newTotalWorkouts = (profile.total_workouts || 0) + 1;

    // Calculate new streak
    const { data: completions } = await supabase
      .from('daily_completions')
      .select('date')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .limit(30);

    if (!completions) return;

    const newStreak = calculateStreakFromCompletions(completions);
    const newLongestStreak = Math.max(
      newStreak,
      profile.longest_streak || 0
    );

    // Update profile
    await supabase
      .from('user_profiles')
      .update({
        total_workouts: newTotalWorkouts,
        current_streak: newStreak,
        longest_streak: newLongestStreak,
      })
      .eq('id', userId);
  } catch (error) {
    console.error('Error updating user stats:', error);
  }
}

/**
 * Calculate current streak from completions
 */
function calculateStreakFromCompletions(
  completions: Array<{ date: string }>
): number {
  if (completions.length === 0) return 0;

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < completions.length; i++) {
    const completionDate = new Date(completions[i].date);
    completionDate.setHours(0, 0, 0, 0);

    const expectedDate = new Date(today);
    expectedDate.setDate(expectedDate.getDate() - i);
    expectedDate.setHours(0, 0, 0, 0);

    if (completionDate.getTime() === expectedDate.getTime()) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

