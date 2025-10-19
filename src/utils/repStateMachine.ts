import { RepState, RepData, RepEvent, SmoothedPose } from '../types/pose';
import {
  getAverageHipY,
  getAverageKneeY,
  getKneeAngle,
  calculateHipVelocity,
  getPreviousPose,
} from './poseProcessing';

// Velocity thresholds (pixels/ms)
const DESCENT_VELOCITY_THRESHOLD = 0.15; // Moving down
const ASCENT_VELOCITY_THRESHOLD = -0.15; // Moving up

// Timing constraints (ms)
const MIN_DESCENT_DURATION = 250;
const MIN_ASCENT_DURATION = 250;
const MIN_BOTTOM_DWELL = 100;
const MIN_LOCKOUT_DWELL = 200;

// Depth detection
const DEPTH_KNEE_ANGLE = 95; // degrees
const MIN_ROM_PERCENT = 60; // Minimum % of baseline ROM

// Rep duration constraints (ms)
const MIN_REP_DURATION = 800;
const MAX_REP_DURATION = 3000;

// Tempo thresholds (ms)
const FAST_ECCENTRIC = 250;
const SLOW_ECCENTRIC = 800;
const FAST_CONCENTRIC = 250;
const SLOW_CONCENTRIC = 800;

class RepStateMachine {
  private state: RepState = 'idle';
  private repData: RepData | null = null;
  private repCount = 0;
  private baselineROM: number | null = null;
  private calibrationReps: number[] = [];
  private isCalibrating = false;

  constructor(enableCalibration = false) {
    this.isCalibrating = enableCalibration;
  }

  /**
   * Process a pose and update state machine
   */
  process(pose: SmoothedPose): RepEvent | null {
    const hipY = getAverageHipY(pose);
    const kneeY = getAverageKneeY(pose);
    const kneeAngle = getKneeAngle(pose);
    const velocity = calculateHipVelocity(pose, getPreviousPose());
    const now = pose.timestamp;

    switch (this.state) {
      case 'idle':
        return this.handleIdle(hipY, kneeY, velocity, now);
      
      case 'descent':
        return this.handleDescent(hipY, kneeY, kneeAngle, velocity, now);
      
      case 'bottom':
        return this.handleBottom(hipY, velocity, now);
      
      case 'ascent':
        return this.handleAscent(hipY, velocity, now);
      
      case 'lockout':
        return this.handleLockout(velocity, now);
    }

    return null;
  }

  private handleIdle(
    hipY: number,
    kneeY: number,
    velocity: number,
    now: number
  ): RepEvent | null {
    // Start descent when hips move down with sufficient velocity
    if (velocity > DESCENT_VELOCITY_THRESHOLD) {
      this.state = 'descent';
      this.repData = {
        state: 'descent',
        startTime: now,
        romMin: hipY,
        romMax: hipY,
        depthReached: false,
      };
    }
    return null;
  }

  private handleDescent(
    hipY: number,
    kneeY: number,
    kneeAngle: number,
    velocity: number,
    now: number
  ): RepEvent | null {
    if (!this.repData) return null;

    // Update ROM min
    this.repData.romMin = Math.min(this.repData.romMin, hipY);

    // Check descent duration
    const descentDuration = now - this.repData.startTime;
    
    // Transition to bottom when:
    // 1. Sufficient descent duration
    // 2. Hip below knee OR knee angle <= 95°
    // 3. Velocity is slowing down
    if (descentDuration >= MIN_DESCENT_DURATION) {
      const belowParallel = hipY > kneeY || kneeAngle <= DEPTH_KNEE_ANGLE;
      
      if (belowParallel && velocity < DESCENT_VELOCITY_THRESHOLD * 0.5) {
        this.state = 'bottom';
        this.repData.state = 'bottom';
        this.repData.bottomTime = now;
        this.repData.depthReached = belowParallel;
        this.repData.eccentricDuration = descentDuration;
      }
    }

    return null;
  }

  private handleBottom(
    hipY: number,
    velocity: number,
    now: number
  ): RepEvent | null {
    if (!this.repData || !this.repData.bottomTime) return null;

    // Update ROM (might go slightly lower)
    this.repData.romMin = Math.min(this.repData.romMin, hipY);

    const dwellTime = now - this.repData.bottomTime;

    // Transition to ascent when moving up
    if (dwellTime >= MIN_BOTTOM_DWELL && velocity < ASCENT_VELOCITY_THRESHOLD) {
      this.state = 'ascent';
      this.repData.state = 'ascent';
    }

    return null;
  }

  private handleAscent(
    hipY: number,
    velocity: number,
    now: number
  ): RepEvent | null {
    if (!this.repData || !this.repData.bottomTime) return null;

    // Update ROM max
    this.repData.romMax = Math.max(this.repData.romMax, hipY);

    const ascentDuration = now - this.repData.bottomTime;

    // Transition to lockout when velocity approaches zero
    if (ascentDuration >= MIN_ASCENT_DURATION && Math.abs(velocity) < 0.05) {
      this.state = 'lockout';
      this.repData.state = 'lockout';
      this.repData.lockoutTime = now;
      this.repData.concentricDuration = ascentDuration;
    }

    return null;
  }

  private handleLockout(velocity: number, now: number): RepEvent | null {
    if (!this.repData || !this.repData.lockoutTime) return null;

    const lockoutDuration = now - this.repData.lockoutTime;

    // Validate rep after sufficient lockout time
    if (lockoutDuration >= MIN_LOCKOUT_DWELL) {
      const repEvent = this.validateAndEmitRep(now);
      
      // Reset to idle
      this.state = 'idle';
      this.repData = null;

      return repEvent;
    }

    return null;
  }

  private validateAndEmitRep(now: number): RepEvent | null {
    if (!this.repData) return null;

    // Check rep duration
    const duration = now - this.repData.startTime;
    if (duration < MIN_REP_DURATION || duration > MAX_REP_DURATION) {
      console.log(`Invalid rep: duration ${duration}ms out of range`);
      return null;
    }

    // Calculate ROM
    const rom = Math.abs(this.repData.romMax - this.repData.romMin);
    
    // Check ROM against baseline (if calibrated)
    if (this.baselineROM !== null) {
      const romPercent = (rom / this.baselineROM) * 100;
      if (romPercent < MIN_ROM_PERCENT) {
        console.log(`Invalid rep: ROM ${romPercent.toFixed(1)}% below threshold`);
        return null;
      }
    }

    // Valid rep!
    this.repCount++;

    // Update calibration
    if (this.isCalibrating && this.calibrationReps.length < 5) {
      this.calibrationReps.push(rom);
      if (this.calibrationReps.length === 5) {
        this.baselineROM = this.calibrationReps.reduce((a, b) => a + b, 0) / 5;
        this.isCalibrating = false;
        console.log(`Calibration complete: baseline ROM = ${this.baselineROM.toFixed(1)}`);
      }
    } else if (this.baselineROM === null) {
      // Use first rep as baseline if not calibrating
      this.baselineROM = rom;
    }

    // Calculate tempo
    const tempo = this.calculateTempo();

    // Calculate ROM percentage
    const romPercent = this.baselineROM ? (rom / this.baselineROM) * 100 : 100;

    return {
      repNumber: this.repCount,
      duration,
      romPercent,
      depthReached: this.repData.depthReached,
      tempo,
    };
  }

  private calculateTempo(): 'fast' | 'ok' | 'slow' {
    if (!this.repData?.eccentricDuration || !this.repData?.concentricDuration) {
      return 'ok';
    }

    const { eccentricDuration, concentricDuration } = this.repData;

    // Consider both eccentric and concentric for overall tempo
    if (
      eccentricDuration < FAST_ECCENTRIC ||
      concentricDuration < FAST_CONCENTRIC
    ) {
      return 'fast';
    }

    if (
      eccentricDuration > SLOW_ECCENTRIC ||
      concentricDuration > SLOW_CONCENTRIC
    ) {
      return 'slow';
    }

    return 'ok';
  }

  /**
   * Get current state
   */
  getState(): RepState {
    return this.state;
  }

  /**
   * Get rep count
   */
  getRepCount(): number {
    return this.repCount;
  }

  /**
   * Check if still calibrating
   */
  isCalibrated(): boolean {
    return !this.isCalibrating || this.calibrationReps.length === 5;
  }

  /**
   * Get calibration progress
   */
  getCalibrationProgress(): number {
    return this.isCalibrating ? this.calibrationReps.length : 5;
  }

  /**
   * Reset state machine
   */
  reset(): void {
    this.state = 'idle';
    this.repData = null;
    this.repCount = 0;
    this.baselineROM = null;
    this.calibrationReps = [];
  }
}

export default RepStateMachine;

