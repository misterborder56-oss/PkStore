export interface FixedStepClockOptions {
  /** Duration of each simulation update, in seconds. Defaults to 1/60. */
  fixedDeltaSeconds?: number;
  /** Maximum number of updates performed during one render frame. */
  maxSubSteps?: number;
  /** Prevents a long pause from causing an unbounded catch-up loop. */
  maxFrameDeltaSeconds?: number;
}

export interface AdvanceResult {
  steps: number;
  interpolationAlpha: number;
  droppedTimeSeconds: number;
}

/** Fixed-timestep clock independent of rendering and browser APIs. */
export class FixedStepClock {
  public readonly fixedDeltaSeconds: number;
  public readonly maxSubSteps: number;
  public readonly maxFrameDeltaSeconds: number;

  private accumulatorSeconds = 0;
  private simulatedSeconds = 0;
  private timeScaleValue = 1;
  private pausedValue = false;

  public constructor(options: FixedStepClockOptions = {}) {
    this.fixedDeltaSeconds = options.fixedDeltaSeconds ?? 1 / 60;
    this.maxSubSteps = options.maxSubSteps ?? 8;
    this.maxFrameDeltaSeconds = options.maxFrameDeltaSeconds ?? 0.25;

    if (!Number.isFinite(this.fixedDeltaSeconds) || this.fixedDeltaSeconds <= 0) {
      throw new RangeError("fixedDeltaSeconds must be a finite number greater than zero.");
    }
    if (!Number.isInteger(this.maxSubSteps) || this.maxSubSteps < 1) {
      throw new RangeError("maxSubSteps must be a positive integer.");
    }
    if (!Number.isFinite(this.maxFrameDeltaSeconds) || this.maxFrameDeltaSeconds <= 0) {
      throw new RangeError("maxFrameDeltaSeconds must be a finite number greater than zero.");
    }
  }

  public get isPaused(): boolean {
    return this.pausedValue;
  }

  public get timeScale(): number {
    return this.timeScaleValue;
  }

  public get elapsedSimulationSeconds(): number {
    return this.simulatedSeconds;
  }

  public get interpolationAlpha(): number {
    return this.accumulatorSeconds / this.fixedDeltaSeconds;
  }

  public pause(): void {
    this.pausedValue = true;
  }

  public resume(): void {
    this.pausedValue = false;
  }

  public setTimeScale(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0) {
      throw new RangeError("Time scale must be a finite number greater than zero.");
    }
    this.timeScaleValue = scale;
  }

  /** Advances the simulation by zero or more fixed updates and reports discarded lag. */
  public advance(
    frameDeltaSeconds: number,
    update: (fixedDeltaSeconds: number) => void,
  ): AdvanceResult {
    if (!Number.isFinite(frameDeltaSeconds) || frameDeltaSeconds < 0) {
      throw new RangeError("Frame delta must be a finite, non-negative number.");
    }
    if (this.pausedValue || frameDeltaSeconds === 0) {
      return {
        steps: 0,
        interpolationAlpha: this.interpolationAlpha,
        droppedTimeSeconds: 0,
      };
    }

    const acceptedFrameDelta = Math.min(frameDeltaSeconds, this.maxFrameDeltaSeconds);
    let droppedTimeSeconds = frameDeltaSeconds - acceptedFrameDelta;
    this.accumulatorSeconds += acceptedFrameDelta * this.timeScaleValue;

    let steps = 0;
    while (
      this.accumulatorSeconds + Number.EPSILON >= this.fixedDeltaSeconds &&
      steps < this.maxSubSteps
    ) {
      update(this.fixedDeltaSeconds);
      this.accumulatorSeconds = Math.max(0, this.accumulatorSeconds - this.fixedDeltaSeconds);
      this.simulatedSeconds += this.fixedDeltaSeconds;
      steps += 1;
    }

    if (this.accumulatorSeconds >= this.fixedDeltaSeconds) {
      const remainingFraction = this.accumulatorSeconds % this.fixedDeltaSeconds;
      droppedTimeSeconds += this.accumulatorSeconds - remainingFraction;
      this.accumulatorSeconds = remainingFraction;
    }

    return {
      steps,
      interpolationAlpha: this.interpolationAlpha,
      droppedTimeSeconds,
    };
  }

  /** Performs one update even while paused, for editor-style single stepping. */
  public stepOnce(update: (fixedDeltaSeconds: number) => void): void {
    update(this.fixedDeltaSeconds);
    this.simulatedSeconds += this.fixedDeltaSeconds;
  }

  public reset(): void {
    this.accumulatorSeconds = 0;
    this.simulatedSeconds = 0;
  }
}
