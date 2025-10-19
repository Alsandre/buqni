import { NativeModules } from 'react-native';

interface Keypoint {
  x: number;
  y: number;
  score: number;
}

interface VisionPoseData {
  leftShoulder: Keypoint;
  rightShoulder: Keypoint;
  leftHip: Keypoint;
  rightHip: Keypoint;
  leftKnee: Keypoint;
  rightKnee: Keypoint;
  leftAnkle: Keypoint;
  rightAnkle: Keypoint;
  score: number;
}

interface PoseDetectorModule {
  detectPose(imagePath: string): Promise<VisionPoseData | null>;
}

const { PoseDetector } = NativeModules;

if (!PoseDetector) {
  console.error('PoseDetector native module not found. Make sure it is linked properly.');
}

export default PoseDetector as PoseDetectorModule;
export type { VisionPoseData, Keypoint };

