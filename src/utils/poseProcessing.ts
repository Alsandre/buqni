import { Keypoint, Pose, SmoothedPose, FramingStatus } from '../types/pose';

// Smoothing alpha for exponential moving average
const SMOOTHING_ALPHA = 0.2;
const MIN_CONFIDENCE = 0.5;
const FRAME_INTERPOLATION_LIMIT = 3;

// Store previous poses for smoothing and interpolation
let previousPose: SmoothedPose | null = null;
let missedFrameCount = 0;

/**
 * Exponential moving average for keypoint smoothing
 */
function smoothKeypoint(current: Keypoint, previous: Keypoint | null): Keypoint {
  if (!previous) return current;
  
  return {
    x: SMOOTHING_ALPHA * current.x + (1 - SMOOTHING_ALPHA) * previous.x,
    y: SMOOTHING_ALPHA * current.y + (1 - SMOOTHING_ALPHA) * previous.y,
    score: current.score,
  };
}

/**
 * Smooth entire pose using exponential moving average
 */
export function smoothPose(currentPose: Pose, timestamp: number): SmoothedPose {
  if (!previousPose) {
    const smoothed = { ...currentPose, timestamp };
    previousPose = smoothed;
    return smoothed;
  }

  const smoothed: SmoothedPose = {
    leftShoulder: smoothKeypoint(currentPose.leftShoulder, previousPose.leftShoulder),
    rightShoulder: smoothKeypoint(currentPose.rightShoulder, previousPose.rightShoulder),
    leftHip: smoothKeypoint(currentPose.leftHip, previousPose.leftHip),
    rightHip: smoothKeypoint(currentPose.rightHip, previousPose.rightHip),
    leftKnee: smoothKeypoint(currentPose.leftKnee, previousPose.leftKnee),
    rightKnee: smoothKeypoint(currentPose.rightKnee, previousPose.rightKnee),
    leftAnkle: smoothKeypoint(currentPose.leftAnkle, previousPose.leftAnkle),
    rightAnkle: smoothKeypoint(currentPose.rightAnkle, previousPose.rightAnkle),
    score: currentPose.score,
    timestamp,
  };

  previousPose = smoothed;
  missedFrameCount = 0;
  return smoothed;
}

/**
 * Interpolate pose when frame is missing
 */
export function interpolatePose(): SmoothedPose | null {
  if (!previousPose) return null;
  
  missedFrameCount++;
  
  if (missedFrameCount > FRAME_INTERPOLATION_LIMIT) {
    previousPose = null;
    return null;
  }
  
  // Return previous pose with updated timestamp
  return { ...previousPose, timestamp: Date.now() };
}

/**
 * Check if all required keypoints are visible with sufficient confidence
 */
export function checkFraming(pose: SmoothedPose): FramingStatus {
  const requiredKeypoints = [
    { name: 'Left Shoulder', keypoint: pose.leftShoulder },
    { name: 'Right Shoulder', keypoint: pose.rightShoulder },
    { name: 'Left Hip', keypoint: pose.leftHip },
    { name: 'Right Hip', keypoint: pose.rightHip },
    { name: 'Left Knee', keypoint: pose.leftKnee },
    { name: 'Right Knee', keypoint: pose.rightKnee },
    { name: 'Left Ankle', keypoint: pose.leftAnkle },
    { name: 'Right Ankle', keypoint: pose.rightAnkle },
  ];

  const missingJoints: string[] = [];

  for (const { name, keypoint } of requiredKeypoints) {
    if (keypoint.score < MIN_CONFIDENCE) {
      missingJoints.push(name);
    }
  }

  const isFramed = missingJoints.length === 0;
  let guidance: string | undefined;

  if (!isFramed) {
    if (missingJoints.length > 4) {
      guidance = 'Step back - show full body';
    } else if (missingJoints.some(j => j.includes('Ankle'))) {
      guidance = 'Show your feet';
    } else if (missingJoints.some(j => j.includes('Shoulder'))) {
      guidance = 'Show your shoulders';
    } else {
      guidance = 'Adjust position';
    }
  }

  return { isFramed, missingJoints, guidance };
}

/**
 * Calculate angle between three points (in degrees)
 * Used for knee angle calculation
 */
export function calculateAngle(
  point1: Keypoint,
  vertex: Keypoint,
  point3: Keypoint
): number {
  const radians =
    Math.atan2(point3.y - vertex.y, point3.x - vertex.x) -
    Math.atan2(point1.y - vertex.y, point1.x - vertex.x);
  let angle = Math.abs((radians * 180.0) / Math.PI);

  if (angle > 180.0) {
    angle = 360.0 - angle;
  }

  return angle;
}

/**
 * Calculate average Y position of hips
 */
export function getAverageHipY(pose: SmoothedPose): number {
  return (pose.leftHip.y + pose.rightHip.y) / 2;
}

/**
 * Calculate average Y position of knees
 */
export function getAverageKneeY(pose: SmoothedPose): number {
  return (pose.leftKnee.y + pose.rightKnee.y) / 2;
}

/**
 * Calculate knee angle (average of both knees)
 */
export function getKneeAngle(pose: SmoothedPose): number {
  const leftAngle = calculateAngle(
    pose.leftHip,
    pose.leftKnee,
    pose.leftAnkle
  );
  const rightAngle = calculateAngle(
    pose.rightHip,
    pose.rightKnee,
    pose.rightAnkle
  );
  return (leftAngle + rightAngle) / 2;
}

/**
 * Calculate velocity of hip movement (pixels/ms)
 * Returns negative for downward movement, positive for upward
 */
export function calculateHipVelocity(
  currentPose: SmoothedPose,
  previousPose: SmoothedPose | null
): number {
  if (!previousPose) return 0;

  const timeDelta = currentPose.timestamp - previousPose.timestamp;
  if (timeDelta === 0) return 0;

  const currentHipY = getAverageHipY(currentPose);
  const previousHipY = getAverageHipY(previousPose);

  // Positive velocity = moving down in screen coordinates
  // Negative velocity = moving up
  return (currentHipY - previousHipY) / timeDelta;
}

/**
 * Reset smoothing state (call when starting new workout)
 */
export function resetPoseProcessing(): void {
  previousPose = null;
  missedFrameCount = 0;
}

/**
 * Get previous pose for velocity calculations
 */
export function getPreviousPose(): SmoothedPose | null {
  return previousPose;
}

