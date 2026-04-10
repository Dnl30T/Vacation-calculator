export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
}

export interface VacationPeriod {
  id: number;
  days: number;
}

/**
 * One possible distribution of total vacation days across N periods.
 * e.g. { splits: [14, 6] } means "14 days in period 1, 6 days in period 2"
 */
export interface VacationDistribution {
  id: string;
  /** Days per period in order */
  splits: number[];
}

/**
 * Result of evaluating a single distribution against the calendar.
 * Extends OptimizationResult with the source distribution.
 */
export interface DistributionResult {
  distribution: VacationDistribution;
  result: OptimizationResult;
}

export interface OptimizedPeriod {
  periodId: number;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  daysAtHome: number;
  continuousDays: number;
  vacationDays: number;
  /** Working days actually consumed (excludes weekends & holidays inside vacation) */
  effectiveVacationDays: number;
}

/** Measures how well vacation days were positioned to maximize rest. */
export interface EfficiencyMetrics {
  /** Total working days consumed across all periods */
  effectiveVacationDays: number;
  /** Extra home days earned from adjacent weekends/holidays */
  bonusDays: number;
  /** Ratio of total home days to effective vacation days (e.g. 2.5 = "2.5× return") */
  multiplier: number;
  /** Normalized score 0–100 (100 = perfectly placed next to holidays/weekends) */
  score: number;
}

export interface OptimizationResult {
  periods: OptimizedPeriod[];
  totalDaysAtHome: number;
  totalContinuousDays: number;
  efficiency: EfficiencyMetrics;
}

export interface OptimizationWeights {
  totalTimeWeight: number;
  continuityWeight: number;
  fridayStartPenalty: number;
  holidayOverlapPenalty: number;
}

export const DEFAULT_WEIGHTS: OptimizationWeights = {
  totalTimeWeight: 1,
  continuityWeight: 2,
  fridayStartPenalty: 5,
  holidayOverlapPenalty: 3,
};

export type DayType = 'weekday' | 'weekend' | 'holiday' | 'vacation' | 'vacation-holiday' | 'vacation-weekend';

