import { IRtcEngine } from 'react-native-agora';

export type UserRole = 'exerciser' | 'counter';

export interface CallScreenProps {
  role: UserRole;
  remoteUid: number;
  localUid: number;
  engine: IRtcEngine;
  onLeave: () => void;
}

export interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  total_workouts: number;
  current_streak: number;
  longest_streak: number;
}

export interface DailyCompletion {
  id: string;
  user_id: string;
  date: string;
  workout_count: number;
}

export interface HomeScreenProps {
  onJoinCall: () => void;
  onStartSolo: () => void;
  onLogout: () => void;
}

export interface SquatCounterScreenProps {
  onClose: () => void;
}

// Re-export pose types
export * from './pose';

