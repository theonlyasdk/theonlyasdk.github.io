// Local-time stage & countdown calculator.
// - Before Jan 1, 2027 00:00:00 local  -> '2026' (Bye Bye 2026 countdown)
// - Jan 1 – Jan 30, 2027 (all day)     -> '2027' (Happy New Year 2027 celebration)
// - Starting Jan 31, 2027 00:00:00     -> 'comingsoon' (back to minimal Coming soon...)
// Uses Temporal API when natively available for DST-safe calendar accuracy,
// with a local wall-clock Date fallback.

const NY_DATE = '2027-01-01';
const END_DATE = '2027-01-31'; // First instant *after* January 30th
const MIDNIGHT = '00:00:00';

export class NewYearClock {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.simulatedTargetMs = null;
    this.forcedMode = this.params.get('mode'); // '2026' | '2027' | 'comingsoon' | null

    const countdownParam = Number(this.params.get('countdown'));
    if (Number.isFinite(countdownParam) && countdownParam > 0) {
      this.simulatedTargetMs = Date.now() + countdownParam * 1000;
    }

    this.hasTemporal = typeof globalThis.Temporal !== 'undefined';
    this.timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    this.nyZoned = this.hasTemporal ? this._makeZoned(NY_DATE) : null;
    this.endZoned = this.hasTemporal ? this._makeZoned(END_DATE) : null;
  }

  _makeZoned(dateStr) {
    try {
      return globalThis.Temporal.PlainDate.from(dateStr)
        .toPlainDateTime(MIDNIGHT)
        .toZonedDateTime(this.timeZone);
    } catch {
      this.hasTemporal = false;
      return null;
    }
  }

  startSimulation(secondsFromNow = 6) {
    this.forcedMode = null;
    this.simulatedTargetMs = Date.now() + secondsFromNow * 1000;
  }

  getRemainingMsTo(which = 'ny') {
    if (this.forcedMode === 'comingsoon') return which === 'end' ? -1000 : -100000;
    if (this.forcedMode === '2027') return which === 'end' ? 86400 * 1000 : -1000;
    if (this.forcedMode === '2026') {
      return which === 'end' ? 30 * 86400 * 1000 : (12 * 60 + 34) * 1000;
    }

    if (this.simulatedTargetMs !== null) {
      return which === 'ny' ? this.simulatedTargetMs - Date.now() : 30 * 86400 * 1000;
    }

    if (this.hasTemporal && this.nyZoned && this.endZoned) {
      const now = globalThis.Temporal.Now.zonedDateTimeISO(this.timeZone);
      const target = which === 'end' ? this.endZoned : this.nyZoned;
      return now.until(target, { largestUnit: 'millisecond' }).milliseconds;
    }

    const target = which === 'end'
      ? new Date(2027, 0, 31, 0, 0, 0, 0)
      : new Date(2027, 0, 1, 0, 0, 0, 0);
    return target.getTime() - Date.now();
  }

  getStage() {
    if (this.forcedMode === 'comingsoon') return 'comingsoon';
    if (this.forcedMode === '2027') return '2027';
    if (this.forcedMode === '2026') return '2026';

    if (this.simulatedTargetMs !== null) {
      return this.simulatedTargetMs - Date.now() <= 0 ? '2027' : '2026';
    }

    if (this.getRemainingMsTo('end') <= 0) return 'comingsoon';
    if (this.getRemainingMsTo('ny') <= 0) return '2027';
    return '2026';
  }

  getParts() {
    const stage = this.getStage();
    const remainingMs = this.getRemainingMsTo('ny');
    const isReached = stage !== '2026';
    const clampedMs = Math.max(0, remainingMs);

    const totalSeconds = Math.ceil(clampedMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      stage,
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
