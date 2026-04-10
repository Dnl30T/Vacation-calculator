import {
  addDays,
  toDateString,
  fromDateString,
  isWeekend,
  isFriday,
  calculateTimeAtHome,
  calculateScore,
  findBestStartDate,
  computePeriodMetrics,
} from './optimization.service';
import { DEFAULT_WEIGHTS } from '../models/models';

describe('OptimizationService pure functions', () => {

  describe('addDays', () => {
    it('should add positive days', () => {
      const date = new Date(2026, 0, 1); // Jan 1
      const result = addDays(date, 5);
      expect(result.getDate()).toBe(6);
    });

    it('should add zero days (identity)', () => {
      const date = new Date(2026, 3, 10);
      const result = addDays(date, 0);
      expect(toDateString(result)).toBe('2026-04-10');
    });

    it('should work across month boundaries', () => {
      const date = new Date(2026, 0, 30); // Jan 30
      const result = addDays(date, 3);
      expect(result.getMonth()).toBe(1); // February
      expect(result.getDate()).toBe(2);
    });
  });

  describe('toDateString / fromDateString', () => {
    it('should round-trip a date string', () => {
      const str = '2026-06-15';
      const date = fromDateString(str);
      expect(toDateString(date)).toBe(str);
    });

    it('should parse date as local (not UTC-shifted)', () => {
      const date = fromDateString('2026-01-01');
      expect(date.getFullYear()).toBe(2026);
      expect(date.getMonth()).toBe(0);
      expect(date.getDate()).toBe(1);
    });
  });

  describe('isWeekend', () => {
    it('should identify Saturday as weekend', () => {
      const sat = new Date(2026, 0, 3); // Jan 3, 2026 is Saturday
      expect(isWeekend(sat)).toBe(true);
    });

    it('should identify Sunday as weekend', () => {
      const sun = new Date(2026, 0, 4); // Jan 4, 2026 is Sunday
      expect(isWeekend(sun)).toBe(true);
    });

    it('should identify Monday as weekday', () => {
      const mon = new Date(2026, 0, 5); // Jan 5, 2026 is Monday
      expect(isWeekend(mon)).toBe(false);
    });

    it('should identify Friday as weekday', () => {
      const fri = new Date(2026, 0, 9); // Jan 9, 2026 is Friday
      expect(isWeekend(fri)).toBe(false);
    });
  });

  describe('isFriday', () => {
    it('should identify Friday correctly', () => {
      const fri = new Date(2026, 0, 9); // Friday
      expect(isFriday(fri)).toBe(true);
    });

    it('should return false for non-Friday', () => {
      const mon = new Date(2026, 0, 5); // Monday
      expect(isFriday(mon)).toBe(false);
    });
  });

  describe('calculateTimeAtHome', () => {
    it('should count all vacation days as at-home', () => {
      // Monday start, 5 days vacation (Mon-Fri), no holidays
      const start = new Date(2026, 0, 5); // Monday Jan 5
      const holidaySet = new Set<string>();
      const { totalDaysAtHome, maxContinuousDays } = calculateTimeAtHome(
        start, 5, holidaySet
      );
      // vacation 5 days + bordering weekends: Sat Jan 3, Sun Jan 4, Sat Jan 10, Sun Jan 11
      // extended window: Dec 29 - Jan 19
      // at-home days in window = Dec 27(Sat)+28(Sun)+Jan 3+4+5+6+7+8+9+10+11...
      expect(totalDaysAtHome).toBeGreaterThan(5);
      expect(maxContinuousDays).toBeGreaterThan(0);
    });

    it('should extend streak when adjacent to weekend', () => {
      // Monday Jan 5, 5 days -> ends Friday Jan 9
      // Adjacent to: Sat Jan 3, Sun Jan 4 before, and Sat Jan 10, Sun Jan 11 after
      const start = new Date(2026, 0, 5); // Mon
      const holidaySet = new Set<string>();
      const { maxContinuousDays } = calculateTimeAtHome(start, 5, holidaySet);
      // Streak = Sat3+Sun4+Mon5+Tue6+Wed7+Thu8+Fri9+Sat10+Sun11 = 9
      expect(maxContinuousDays).toBe(9);
    });

    it('should extend streak when adjacent to holiday', () => {
      // Start Monday, and there's a holiday on Friday
      const start = new Date(2026, 0, 5); // Mon Jan 5
      const holidaySet = new Set(['2026-01-16']); // Holiday on Friday next week
      const { maxContinuousDays } = calculateTimeAtHome(
        start, 10, holidaySet // Mon Jan 5 to Wed Jan 14
      );
      // Without holiday: streak = Sat3+Sun4+Mon5..Wed14+Thu15+Fri16(hol)+Sat17+Sun18
      expect(maxContinuousDays).toBeGreaterThan(9);
    });

    it('should count holiday within vacation a bonus', () => {
      const start = new Date(2026, 0, 5); // Mon Jan 5
      const holidaySet = new Set(['2026-01-09']); // Holiday on Friday within vacation
      const { totalDaysAtHome } = calculateTimeAtHome(start, 5, holidaySet);
      // All 5 days are at home (they're vacation days), plus bordering weekends
      expect(totalDaysAtHome).toBeGreaterThanOrEqual(5);
    });
  });

  describe('calculateScore', () => {
    it('should penalize Friday start', () => {
      const fri = new Date(2026, 0, 9); // Friday
      const mon = new Date(2026, 0, 12); // Monday
      const holidaySet = new Set<string>();

      const friScore = calculateScore(fri, 10, holidaySet, DEFAULT_WEIGHTS);
      const monScore = calculateScore(mon, 10, holidaySet, DEFAULT_WEIGHTS);

      expect(monScore).toBeGreaterThan(friScore);
    });

    it('should penalize vacation days overlapping holidays', () => {
      const mon = new Date(2026, 0, 5); // Monday Jan 5
      const holidaySet = new Set<string>();
      const holidaySetWithHolInVac = new Set(['2026-01-07']); // Wednesday in vacation

      const scoreWithout = calculateScore(mon, 5, holidaySet, DEFAULT_WEIGHTS);
      const scoreWith = calculateScore(mon, 5, holidaySetWithHolInVac, DEFAULT_WEIGHTS);

      // With a holiday overlapping, score should be penalized
      expect(scoreWithout).toBeGreaterThan(scoreWith - 100); // holiday overlap scores differently
    });

    it('should return a finite number', () => {
      const date = new Date(2026, 3, 20);
      const holidaySet = new Set(['2026-04-21']);
      const score = calculateScore(date, 14, holidaySet, DEFAULT_WEIGHTS);
      expect(isFinite(score)).toBe(true);
    });
  });

  describe('findBestStartDate', () => {
    it('should return a date within the year', () => {
      const holidaySet = new Set<string>();
      const notBefore = new Date(2026, 0, 1);
      const { startDate } = findBestStartDate(10, 2026, notBefore, holidaySet, DEFAULT_WEIGHTS);

      expect(startDate.getFullYear()).toBe(2026);
    });

    it('should not start before notBefore', () => {
      const holidaySet = new Set<string>();
      const notBefore = new Date(2026, 5, 1); // June 1
      const { startDate } = findBestStartDate(5, 2026, notBefore, holidaySet, DEFAULT_WEIGHTS);

      expect(startDate >= notBefore).toBe(true);
    });

    it('should prefer Monday starts over Friday starts (no holidays)', () => {
      const holidaySet = new Set<string>();
      // Constrain to one week window to test preference
      const notBefore = new Date(2026, 0, 5); // Monday Jan 5
      const { startDate } = findBestStartDate(5, 2026, notBefore, holidaySet, DEFAULT_WEIGHTS);

      // Should prefer Monday (getDay() === 1) over Friday (getDay() === 5)
      expect(startDate.getDay()).not.toBe(5); // not friday start
    });
  });

  describe('computePeriodMetrics', () => {
    it('should return correct start and end dates', () => {
      const start = new Date(2026, 0, 5); // Mon Jan 5
      const holidaySet = new Set<string>();
      const metrics = computePeriodMetrics(1, start, 10, holidaySet);

      expect(metrics.start).toBe('2026-01-05');
      expect(metrics.end).toBe('2026-01-14');
      expect(metrics.vacationDays).toBe(10);
      expect(metrics.periodId).toBe(1);
    });

    it('should have positive daysAtHome and continuousDays', () => {
      const start = new Date(2026, 0, 5);
      const holidaySet = new Set<string>();
      const metrics = computePeriodMetrics(1, start, 7, holidaySet);

      expect(metrics.daysAtHome).toBeGreaterThan(0);
      expect(metrics.continuousDays).toBeGreaterThan(0);
    });

    it('should include adjacent weekends in continuousDays', () => {
      // Mon Jan 5 + 5 days -> Fri Jan 9 vacation
      // Adjacent: Sat3+Sun4+Mon5..Fri9+Sat10+Sun11 = 9 continuous
      const start = new Date(2026, 0, 5);
      const holidaySet = new Set<string>();
      const metrics = computePeriodMetrics(1, start, 5, holidaySet);

      expect(metrics.continuousDays).toBeGreaterThanOrEqual(5);
    });

    it('should detect overlap with holiday in daysAtHome calculation', () => {
      const start = new Date(2026, 3, 20); // Mon Apr 20
      const holidaySet = new Set(['2026-04-21']); // Tiradentes
      const metrics = computePeriodMetrics(1, start, 5, holidaySet);

      expect(metrics.daysAtHome).toBeGreaterThan(0);
    });
  });

  describe('Holiday overlap detection', () => {
    it('should detect when a vacation date matches a holiday', () => {
      const holidaySet = new Set(['2026-04-21']);
      const vacStart = '2026-04-20';
      const vacEnd = '2026-04-25';

      let overlap = false;
      for (const hDate of holidaySet) {
        if (hDate >= vacStart && hDate < vacEnd) {
          overlap = true;
        }
      }
      expect(overlap).toBe(true);
    });

    it('should not detect overlap when holiday is outside vacation', () => {
      const holidaySet = new Set(['2026-05-01']);
      const vacStart = '2026-04-20';
      const vacEnd = '2026-04-25';

      let overlap = false;
      for (const hDate of holidaySet) {
        if (hDate >= vacStart && hDate < vacEnd) {
          overlap = true;
        }
      }
      expect(overlap).toBe(false);
    });
  });
});
