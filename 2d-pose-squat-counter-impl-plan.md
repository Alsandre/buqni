# React Native VisionCamera Squat Counter — Implementation Plan (MVP)

> Scope: On-device rep counting + depth + tempo from a single side-view camera using `react-native-vision-camera` and ML Kit Pose (no external services).

---

## 1) Goals & Non‑Goals

**Goals**

* Reliable squat **rep counting**.
* **Depth** verdict (below/at/above parallel) and **tempo** (OK / slow / fast).
* Real‑time **on‑screen progress** and haptic cues.
* Fully **on-device**, privacy-first.

**Non‑Goals (MVP)**

* Medical-grade form checks (valgus, spinal flexion) — **out**.
* Multi-person tracking, 3D pose, cloud training — **out**.

**Success criteria**

* ≥95% rep precision; ≥90% recall in controlled side‑view.
* ≥80% agreement with human rater for “below parallel.”
* Median end‑to‑end latency ≤120 ms on mid‑tier Android/iOS.

---

## 2) Architecture Overview

**App layers**

* **UI Layer (RN):** Screens, overlays, toasts, haptics, session review.
* **Frame Processor (JSI):** Pose inference + smoothing + state machine.
* **Pose Provider:** ML Kit Pose (via `react-native-google-ml-kit`) or TFLite wrapper.
* **Event Bus:** Minimal native→JS bridge for rep events/metrics.

**Data flow**
Camera Frame → Frame Processor → Keypoints → Filters → State Machine → Rep Events → JS UI.

---

## 3) Tech Stack

* **Camera:** `react-native-vision-camera`
* **Pose:** `react-native-google-ml-kit` (Pose)
* **Frame Processing:** VisionCamera Frame Processors (JSI)
* **UI/Haptics:** RN + `expo-haptics` (or platform APIs)
* **Keep Awake:** `expo-keep-awake`
* **State mgmt:** lightweight (Zustand/Redux) — optional

---

## 4) UX Flow (User‑Visible)

1. **Camera Setup (First‑Run)**: live preview + silhouette overlay; status pills (Framing/Distance/Light). CTA enabled when green.
2. **Depth Calibration (5 reps)**: collect baseline ROM + cadence.
3. **Ready**: “Auto‑start on movement.” Torch toggle.
4. **In‑Set**: big **rep count**, timer, ROM bar, tempo tag; real‑time toasts.
5. **Auto‑Stop**: stillness ≥4 s or user taps **End**.
6. **Review**: reps, avg tempo, depth pass%, best ROM; Save/Discard/Next.

---

## 5) State Machines

**Session**: `Idle → Armed → InSet → Review`

* Armed→InSet: pose present + descent pattern ≥250 ms.
* InSet→Review: stillness ≥4 s | End tapped | max set time.

**Rep**: `idle → descent → bottom → ascent → lockout`

* Descent start: hip_y ↓ with velocity threshold for ≥250 ms.
* Bottom: kneeAngle ≤95° **or** hip_y < knee_y; dwell ≥100 ms.
* Ascent: hip_y ↑, ≥250 ms.
* Lockout: |v| ≈ 0 for ≥200 ms; torso angle within ±20° of start.
* Valid rep: 0.8–3.0 s, ROM ≥ 60% baseline, sustained confidence ≥0.5.

---

## 6) Pose Processing

**Inputs**: keypoints (x,y,score) for hips/knees/ankles/shoulders.

**Smoothing**

* Exponential moving average (per‑joint) with α≈0.2.
* Interpolate ≤3 missing frames; drop frame if <2 of {hip,knee,ankle} visible per side.

**Depth**

* Below parallel if `hip_y < knee_y` at bottom **or** knee angle ≤95°.

**Tempo**

* Eccentric/Concentric durations from state timestamps; label via thresholds (e.g., ecc <250 ms ⇒ Fast).

**Framing gates**

* All of shoulders/hips/knees/ankles in frame for ≥1 s before counting.
* Single‑person heuristic: one torso; ignore extra skeletons.

---

## 7) Performance Targets & Tuning

* Camera: **720p @ 24 FPS** (drop to 15 on thermal).
* Process every **2nd** frame (effective 12 FPS) in frame processor.
* Pose inference budget ≤10 ms/frame on modern devices.
* Avoid allocations in FP; reuse arrays; precompute indices.
* Backoff: if pose confidence low for >1 s, pause heavy processing.

---

## 8) Telemetry (Local)

* Per‑rep: start/end timestamps, ROM%, depth pass, ecc/conc times.
* Per‑set: reps, avg tempo, depth pass%, dropped frames%, device model.
* Crash/thermal flags (no PII; no video stored by default).

---

## 9) Validation Plan

* Collect ~300–500 labeled reps across 20+ users, 3 environments, 2 devices.
* Metrics: rep precision/recall; depth agreement; tempo MAE.
* Hold‑out by user; report per‑device and lighting strata.

---

## 10) Edge Cases & Guards

* **Off‑frame:** pause counting, show overlay guidance.
* **Cluttered BG/Baggy clothes:** surface one‑time tip.
* **Mirrored camera:** standardize coordinate system.
* **Low light:** auto prompt torch; cap max ISO if possible.

---

## 11) Security & Privacy

* All inference **on‑device**; no video stored by default.
* Opt‑in toggle to save short clips for diagnostics.

---

## 12) Deliverables

* RN module `useSquatCounter()` hook + event types.
* Frame Processor native module with:

  * `start() / stop()`
  * `onRep(event)` callback (fires on lockout)
  * `onStatus({poseOk, guidance, romPct, tempo})`
* Screens: Setup, Calibration, Ready, In‑Set, Review.
* QA checklist and test harness (replay recorded framesets).

---

## 13) Timeline (aggressive)

**Week 1** — Foundations

* Integrate VisionCamera; permissions; preview UI.
* Add ML Kit Pose; return keypoints in FP.
* Implement smoothing + framing gates.

**Week 2** — Counting

* Rep state machine; depth rule; tempo tagging.
* Haptics, toasts, ROM bar; calibration flow.
* Basic review screen; local telemetry.

**Week 3** — Hardening

* Thermal/backoff; frame throttling.
* Edge‑case handling; validation capture tool.
* Bench tests across target devices; polish UI.

---

## 14) Tasks & Owners (sample)

* Camera & FP wiring — *Mobile*
* Pose provider bridge — *Mobile*
* State machine & math — *Mobile/Algo*
* UI/UX (screens/overlays/haptics) — *Mobile/Design*
* QA harness + labeling sheets — *QA*

---

## 15) Pseudocode (Frame Processor core)

```cpp
// Pseudocode (JSI/Native)
struct RepSM {
  enum S {IDLE, DESCENT, BOTTOM, ASCENT, LOCKOUT};
  S s = IDLE; double t0, tLast; double romMin, romMax;
  void step(Keypoints kp, double t) {
    auto hipY = avg(kp.lHip.y, kp.rHip.y);
    auto kneeY = avg(kp.lKnee.y, kp.rKnee.y);
    auto vel = ddt(hipY, t);
    switch(s){
      case IDLE: if (vel < -V_THR && seenPose()) { s=DESCENT; t0=t; romMin=hipY; romMax=hipY; } break;
      case DESCENT: romMin=min(romMin, hipY); if (isBottom(hipY,kneeY,t)) { s=BOTTOM; tLast=t; }
        break;
      case BOTTOM: if (t - tLast > 0.10 && vel > V_THR) { s=ASCENT; }
        break;
      case ASCENT: romMax=max(romMax, hipY); if (isLockout(vel,t)) { s=LOCKOUT; tLast=t; }
        break;
      case LOCKOUT:
        if (repValid(t0,t,romMin,romMax)) emitRep();
        s=IDLE; break;
    }
  }
}
```

---

## 16) Risks & Mitigations

* **Lighting/contrast issues** → torch toggle, setup gate, guidance overlay.
* **Thermal throttling** → FPS throttle, backoff when pose lost.
* **Android fragmentation** → device matrix test early (Week 2 start).
* **False counts with non‑squat motion** → cadence/ROM guards + side‑view gate.

---

## 17) Open Questions

* Target device list and minimum OS versions?
* Do we require calibration or make it optional with adaptive baseline?
* Store per‑user baselines locally or per‑session only?

---

## 18) Acceptance Checklist (MVP)

* [ ] Counts reps correctly in demo videos and live tests (≥95% precision).
* [ ] Depth verdict aligns with rater ≥80%.
* [ ] UI remains responsive (JS thread FPS ≥50) during sets.
* [ ] No crashes across device matrix; thermal under control.
* [ ] Privacy copy reviewed; no unintended media storage.
