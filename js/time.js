// Local-midnight target & countdown calculator.
// Uses Temporal API when natively available for DST-safe calendar accuracy,
// with a safe local wall-clock fallback for browsers without Temporal.

const TARGET_DATE = '2027-01-01';
const TARGET_TIME = '00:00:00';

/**
 * Returns the remaining milliseconds until Jan 1, 2027 00:00:00 local time
 * (or a simulated countdown offset when requested).
 */
export class NewYearClock {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.simulatedTargetMs = null;
    this.forcedMode = this.params.get('mode'); // '2026' | '2027' | null

    const countdownParam = Number(this.params.get('countdown'));
    if (Number.isFinite(countdownParam) && countdownParam > 0) {
      this.simulatedTargetMs = Date.now() + countdownParam * 1000;
    }

    this.hasTemporal = typeof globalThis.Temporal !== 'undefined';
    this.timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    this.targetZoned = this.hasTemporal ? this._createTemporalTarget() : null;
  }

  _createTemporalTarget() {
    try {
      return globalThis.Temporal.PlainDate.from(TARGET_DATE)
        .toPlainDateTime(TARGET_TIME)
        .toZonedDateTime(this.timeZone);
    } catch {
      this.hasTemporal = false;
      return null;
    }
  }

  startSimulation(secondsFromNow = 10) {
    this.forcedMode = null;
    this.simulatedTargetMs = Date.now() + secondsFromNow * 1000;
  }

  clearSimulation() {
    this.simulatedTargetMs = null;
    this.forcedMode = null;
  }

  getRemainingMs() {
    if (this.forcedMode === '2027') return -1000;
    if (this.forcedMode === '2026') {
      // Hold a tasteful preview clock at 00:12:34 when explicitly forced to 2026.
      return (12 * 60 + 34) * 1000;
    }

    if (this.simulatedTargetMs !== null) {
      return this.simulatedTargetMs - Date.now();
    }

    if (this.hasTemporal && this.targetZoned) {
      const now = globalThis.Temporal.Now.zonedDateTimeISO(this.timeZone);
      const dur = now.until(this.targetZoned, { largestUnit: 'millisecond' });
      return dur.milliseconds;
    }

    // Fallback local wall-clock midnight: Jan 1, 2027 00:00:00 local time.
    const target = new Date(2027, 0, 1, 0, 0, 0, 0);
    return target.getTime() - Date.now();
  }

  getParts() {
    const remainingMs = this.getRemainingMs();
    const isReached = remainingMs <= 0;
    const clampedMs = Math.max(0, remainingMs);

    // Use ceil on seconds so "1" stays visible for the final full second before 0.
    const totalSeconds = Math.ceil(clampedMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      isReached,
      remainingMs,
      totalSeconds,
      days,
      hours,
      minutes,
      seconds,
      timeZone: this.timeZone,
    };
  }
}

export function pad2(n) {
  return String(Math.max(0, n)).padStart(2, '0');
}
