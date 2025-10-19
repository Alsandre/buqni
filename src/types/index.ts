import { IRtcEngine } from 'react-native-agora';

export type UserRole = 'exerciser' | 'counter';

export interface CallScreenProps {
  role: UserRole;
  remoteUid: number;
  localUid: number;
  engine: IRtcEngine;
  onLeave: () => void;
}

