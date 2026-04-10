import { Injectable } from '@angular/core';
import {
  DistributionResult,
  EfficiencyMetrics,
  Holiday,
  OptimizationResult,
  OptimizationWeights,
  OptimizedPeriod,
  VacationDistribution,
  VacationPeriod,
  DEFAULT_WEIGHTS,
} from '../models/models';

/**
 * Pure helper functions for date manipulation.
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function toDateString(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function fromDateString(dateStr: string): Date {
  // Parse as local date to avoid UTC offset issues
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function isFriday(date: Date): boolean {
  return date.getDay() === 5;
}

export function isSaturdayOrSunday(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

/**
 * Generate all dates in a range [start, end) exclusive of end.
 */
export function dateRange(start: Date, days: number): Date[] {
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}

/**
 * Count vacation days that are NOT already holidays or weekends
 * (i.e., days actually "spent" from the vacation balance).
 */
export function countEffectiveVacationDays(
  startDate: Date,
  vacationDays: number,
  holidaySet: Set<string>
): number {
  let effective = 0;
  for (let i = 0; i < vacationDays; i++) {
    const d = addDays(startDate, i);
    if (!isWeekend(d) && !holidaySet.has(toDateString(d))) {
      effective++;
    }
  }
  return effective;
}

/**
 * Calculate total consecutive days at home starting before/during/after vacation block.
 * "At home" means: weekend OR holiday OR vacation day.
 */
export function calculateTimeAtHome(
  vacationStart: Date,
  vacationDays: number,
  holidaySet: Set<string>
): { totalDaysAtHome: number; maxContinuousDays: number } {
  // Extend window: look 7 days before and 7 days after to capture bordering weekends/holidays
  const windowStart = addDays(vacationStart, -7);
  const windowEnd = addDays(vacationStart, vacationDays + 7);

  let totalDaysAtHome = 0;
  let maxContinuousDays = 0;
  let currentStreak = 0;
  let inVacationBlock = false;
  let vacationBlockStreak = 0;

  const vacationStartStr = toDateString(vacationStart);
  const vacationEndStr = toDateString(addDays(vacationStart, vacationDays));

  let current = new Date(windowStart);

  while (current < windowEnd) {
    const dateStr = toDateString(current);
    const isVacationDay = dateStr >= vacationStartStr && dateStr < vacationEndStr;
    const isHol = holidaySet.has(dateStr);
    const isWkEnd = isWeekend(current);

    const isAtHome = isVacationDay || isHol || isWkEnd;

    if (isAtHome) {
      currentStreak++;
      if (isVacationDay || isHol || isWkEnd) {
        if (!inVacationBlock && isVacationDay) {
          inVacationBlock = true;
        }
      }
      if (inVacationBlock || (currentStreak > 0 && isVacationDay)) {
        vacationBlockStreak = currentStreak;
      }
    } else {
      if (currentStreak > maxContinuousDays) {
        maxContinuousDays = currentStreak;
      }
      currentStreak = 0;
      inVacationBlock = false;
      vacationBlockStreak = 0;
    }

    current = addDays(current, 1);
  }

  if (currentStreak > maxContinuousDays) {
    maxContinuousDays = currentStreak;
  }

  // Count actual at-home days only within the vacation window including extended borders
  const extStart = addDays(vacationStart, -7);
  const extEnd = addDays(vacationStart, vacationDays + 7);
  let d = new Date(extStart);
  while (d < extEnd) {
    const ds = toDateString(d);
    const isVacDay = ds >= vacationStartStr && ds < vacationEndStr;
    if (isVacDay || holidaySet.has(ds) || isWeekend(d)) {
      totalDaysAtHome++;
    }
    d = addDays(d, 1);
  }

  return { totalDaysAtHome, maxContinuousDays };
}

/**
 * Calculate the score for placing a vacation period at a given start date.
 * Higher score = better placement.
 */
export function calculateScore(
  vacationStart: Date,
  vacationDays: number,
  holidaySet: Set<string>,
  weights: OptimizationWeights
): number {
  const { totalDaysAtHome, maxContinuousDays } = calculateTimeAtHome(
    vacationStart,
    vacationDays,
    holidaySet
  );

  let penalty = 0;

  // Penalize starting on Friday, Saturday, or Sunday (wastes weekend)
  if (isFriday(vacationStart)) {
    penalty += weights.fridayStartPenalty;
  }

  // Penalize vacation days that overlap with holidays (wasted vacation days)
  const vacEnd = toDateString(addDays(vacationStart, vacationDays));
  const vacStartStr = toDateString(vacationStart);
  for (const hDate of holidaySet) {
    if (hDate >= vacStartStr && hDate < vacEnd) {
      penalty += weights.holidayOverlapPenalty;
    }
  }

  return (
    weights.totalTimeWeight * totalDaysAtHome +
    weights.continuityWeight * maxContinuousDays -
    penalty
  );
}

/**
 * Find the optimal start date for a vacation period given constraints.
 */
export function findBestStartDate(
  periodDays: number,
  year: number,
  notBefore: Date,
  holidaySet: Set<string>,
  weights: OptimizationWeights
): { startDate: Date; score: number } {
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31);

  const searchStart = notBefore > yearStart ? notBefore : yearStart;

  let bestScore = -Infinity;
  let bestDate = searchStart;

  let current = new Date(searchStart);

  while (current <= yearEnd) {
    // Ensure vacation fits within the year
    const vacEnd = addDays(current, periodDays - 1);
    if (vacEnd > yearEnd) break;

    const score = calculateScore(current, periodDays, holidaySet, weights);

    if (score > bestScore) {
      bestScore = score;
      bestDate = new Date(current);
    }

    current = addDays(current, 1);
  }

  return { startDate: bestDate, score: bestScore };
}

/**
 * Calculate concrete metrics for a placed vacation period.
 */
export function computePeriodMetrics(
  periodId: number,
  startDate: Date,
  vacationDays: number,
  holidaySet: Set<string>
): OptimizedPeriod {
  const endDate = addDays(startDate, vacationDays - 1);

  // Total home days including bordering weekends/holidays (extended window)
  const extendedStart = addDays(startDate, -3);
  const extendedEnd = addDays(endDate, 3);
  let totalAtHome = 0;
  let maxStreak = 0;
  let streak = 0;
  const startStr = toDateString(startDate);
  const afterEndStr = toDateString(addDays(endDate, 1));

  let d = new Date(extendedStart);
  while (d <= extendedEnd) {
    const ds = toDateString(d);
    const isVac = ds >= startStr && ds < afterEndStr;
    const isHol = holidaySet.has(ds);
    const isWkEnd = isWeekend(d);

    if (isVac || isHol || isWkEnd) {
      streak++;
      totalAtHome++;
      if (streak > maxStreak) maxStreak = streak;
    } else {
      streak = 0;
    }
    d = addDays(d, 1);
  }

  // Count vacation days that are actual working days (real "cost" to the user)
  let effectiveVacationDays = 0;
  for (let i = 0; i < vacationDays; i++) {
    const vd = addDays(startDate, i);
    if (!isWeekend(vd) && !holidaySet.has(toDateString(vd))) {
      effectiveVacationDays++;
    }
  }

  return {
    periodId,
    start: toDateString(startDate),
    end: toDateString(endDate),
    daysAtHome: totalAtHome,
    continuousDays: maxStreak,
    vacationDays,
    effectiveVacationDays,
  };
}

/**
 * Compute overall efficiency metrics across all placed vacation periods.
 * Score 0–100: how well vacation days were leveraged for maximum rest.
 * Normalization: 1.0× → 0%, 2.0× → 40%, 3.5× → 100%.
 */
export function computeEfficiency(
  results: OptimizedPeriod[],
  totalDaysAtHome: number
): EfficiencyMetrics {
  const effectiveVacationDays = results.reduce(
    (sum, r) => sum + r.effectiveVacationDays,
    0
  );
  const bonusDays = Math.max(0, totalDaysAtHome - effectiveVacationDays);
  const multiplier =
    effectiveVacationDays > 0
      ? Number.parseFloat((totalDaysAtHome / effectiveVacationDays).toFixed(2))
      : 1;
  const score = Math.min(
    100,
    Math.max(0, Math.round(((multiplier - 1) / 2.5) * 100))
  );
  return { effectiveVacationDays, bonusDays, multiplier, score };
}

@Injectable({ providedIn: 'root' })
export class OptimizationService {
  /**
   * Optimize vacation periods for a given year.
   * Periods are placed sequentially (in order), each one after the previous ends.
   */
  optimize(
    periods: VacationPeriod[],
    holidays: Holiday[],
    year: number,
    weights: OptimizationWeights = DEFAULT_WEIGHTS
  ): OptimizationResult {
    const holidaySet = new Set(holidays.map((h) => h.date));
    const results: OptimizedPeriod[] = [];

    // Never schedule in the past — enforce a minimum 30-day lead time from today.
    const earliest30Days = addDays(new Date(), 30);
    const yearStart = new Date(year, 0, 1);
    let notBefore = earliest30Days > yearStart ? earliest30Days : yearStart;

    for (const period of periods) {
      const { startDate } = findBestStartDate(
        period.days,
        year,
        notBefore,
        holidaySet,
        weights
      );

      const metrics = computePeriodMetrics(
        period.id,
        startDate,
        period.days,
        holidaySet
      );

      results.push(metrics);

      // Next period must start the day after this one ends
      notBefore = addDays(fromDateString(metrics.end), 1);
    }

    const totalDaysAtHome = results.reduce((sum, r) => sum + r.daysAtHome, 0);
    const totalContinuousDays = results.reduce(
      (sum, r) => sum + r.continuousDays,
      0
    );

    const efficiency = computeEfficiency(results, totalDaysAtHome);

    return { periods: results, totalDaysAtHome, totalContinuousDays, efficiency };
  }

  exportData(
    holidays: Holiday[],
    periods: VacationPeriod[],
    result: OptimizationResult | null
  ): string {
    return JSON.stringify({ holidays, periods, result }, null, 2);
  }

  /**
   * Evaluate every distribution and return all results sorted by efficiency score (best first).
   */
  optimizeDistributions(
    distributions: VacationDistribution[],
    holidays: Holiday[],
    year: number,
    weights: OptimizationWeights = DEFAULT_WEIGHTS
  ): DistributionResult[] {
    return distributions
      .map((dist) => {
        const periods: VacationPeriod[] = dist.splits.map((days, i) => ({
          id: i + 1,
          days,
        }));
        const result = this.optimize(periods, holidays, year, weights);
        return { distribution: dist, result };
      })
      .sort((a, b) => b.result.efficiency.score - a.result.efficiency.score);
  }

  importData(json: string): {
    holidays: Omit<Holiday, 'id'>[];
    periods: VacationPeriod[];
  } {
    const data = JSON.parse(json);
    return {
      holidays: data.holidays ?? [],
      periods: data.periods ?? [],
    };
  }
}
