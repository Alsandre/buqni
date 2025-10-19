// Pose detection types for squat counting

export interface Keypoint {
  x: number;
  y: number;
  score: number; // Confidence score 0-1
}

export interface Pose {
  leftShoulder: Keypoint;
  rightShoulder: Keypoint;
  leftHip: Keypoint;
  rightHip: Keypoint;
  leftKnee: Keypoint;
  rightKnee: Keypoint;
  leftAnkle: Keypoint;
  rightAnkle: Keypoint;
  score: number; // Overall pose confidence
}

export interface SmoothedPose extends Pose {
  timestamp: number;
}

export type RepState = 'idle' | 'descent' | 'bottom' | 'ascent' | 'lockout';

export interface RepData {
  state: RepState;
  startTime: number;
  bottomTime?: number;
  lockoutTime?: number;
  romMin: number;
  romMax: number;
  depthReached: boolean;
  eccentricDuration?: number;
  concentricDuration?: number;
}

export interface RepEvent {
  repNumber: number;
  duration: number;
  romPercent: number;
  depthReached: boolean;
  tempo: 'fast' | 'ok' | 'slow';
}

export interface FramingStatus {
  isFramed: boolean;
  missingJoints: string[];
  guidance?: string;
}

export interface PoseProcessingResult {
  pose: SmoothedPose | null;
  framing: FramingStatus;
  hipY: number;
  kneeY: number;
  kneeAngle: number;
  velocity: number;
}

