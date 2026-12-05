/**
 * Scheduling & overlap-detection helpers (Owner: Tuân - 24127579).
 */
export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function isValidTime(hhmm) {
  return typeof hhmm === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm);
}

export function slotsOverlap(startA, endA, startB, endB) {
  return timeToMinutes(startA) < timeToMinutes(endB) &&
    timeToMinutes(startB) < timeToMinutes(endA);
}

export function generateTimeSlots(windowStart, windowEnd, duration) {
  const start = timeToMinutes(windowStart);
  const end = timeToMinutes(windowEnd);

  const slots = [];

  for (let current = start; current + duration <= end; current += duration) {
    const slotEnd = current + duration;

    slots.push({
      startTime: `${String(Math.floor(current / 60)).padStart(2, '0')}:${String(current % 60).padStart(2, '0')}`,
      endTime: `${String(Math.floor(slotEnd / 60)).padStart(2, '0')}:${String(slotEnd % 60).padStart(2, '0')}`
    });
  }

  return slots;
}

export function isValidSlotDuration(duration) {
  return [15, 20, 30].includes(duration);
}

export function isAvailable(availabilitySlots, startTime, endTime) {
  const targetSlot = `${startTime}-${endTime}`;

  return Array.isArray(availabilitySlots) &&
    availabilitySlots.includes(targetSlot);
}