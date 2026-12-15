export const importedHandling = {
  ferrari: { mass: 1485, length: 4.25, width: 1.96, height: 1.14, grip: 1.11, steering: 1.74 },
  gemera: { mass: 1850, length: 4.65, width: 2.02, height: 1.22, grip: 1.07, steering: 1.49 },
  diablo: { mass: 1490, length: 4.38, width: 1.99, height: 1.12, grip: 1.02, steering: 1.53 },
  scania: { mass: 13200, length: 10.6, width: 2.5, height: 3.35, grip: .83, steering: .79 },
  eagle: { rotationSpeed: .60, sink: 3.5, climb: 15, turn: 1.08 },
  globemaster: { rotationSpeed: .53, sink: 2.2, climb: 7, turn: .62 }
};

export function importedFlightLift(tuning, speedRatio, throttle, descending) {
  if (descending) return -Math.max(5, tuning.climb * .6);
  const lift = Math.max(0, speedRatio - tuning.rotationSpeed) / (1 - tuning.rotationSpeed);
  return throttle > 0 ? lift * (tuning.climb + tuning.sink) - tuning.sink : -tuning.sink;
}
