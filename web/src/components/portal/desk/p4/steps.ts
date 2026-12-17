export type StepLike = {
  key?: string;
  status?: string;
};

export function completedStepCount(steps: readonly StepLike[]): number {
  return steps.filter((step) => step.status === "completed").length;
}

export function nextPendingStep<T extends StepLike>(steps: readonly T[]): T | null {
  return steps.find((step) => step.status !== "completed") ?? null;
}

export function stepBarState(steps: readonly StepLike[]): { completed: number; total: number; nextKey: string | null } {
  const next = nextPendingStep(steps);
  return {
    completed: completedStepCount(steps),
    total: steps.length,
    nextKey: typeof next?.key === "string" ? next.key : null,
  };
}
