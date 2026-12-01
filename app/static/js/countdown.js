// Countdown to departure: Sunday 17 Jan 2027, SV 817 departs 10:00 WIB.
// The target is fixed as an absolute instant (10:00 WIB = 03:00 UTC),
// so the countdown is the same regardless of the phone's timezone.
// Kept as a small ES module so it can be unit-tested in Node.
export function countdownTarget() {
  return new Date("2027-01-17T10:00:00+07:00");
}

// Whole days / hours / minutes / seconds remaining from `now` until
// `target`. Parts are clamped at zero once the target has passed.
export function countdownParts(target, now = new Date()) {
  const totalSeconds = Math.max(0, Math.floor((target - now) / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
  };
}
