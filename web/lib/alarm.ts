/**
 * The pattern of the breach alarm. Fast flashing can cause seizures, so there are
 * never more than 3 flashes in a second. `times` says when each flash starts, as a
 * share of the duration.
 */
export const alarmFlashes = { duration: 1700, times: [0, 0.4, 0.8] };

export const alarmFrames: Keyframe[] = [
  { opacity: 1, offset: 0 },
  { opacity: 0.25, offset: 0.2 },
  { opacity: 1, offset: 0.4 },
  { opacity: 0.25, offset: 0.6 },
  { opacity: 1, offset: 0.8 },
  { opacity: 0, offset: 1 },
];
