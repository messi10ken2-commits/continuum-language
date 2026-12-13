// Fractions of the on-screen stick's mechanical travel, independent of viewport size.
const DEAD_ZONE = 0.14;
const RUN_ENTER = 0.82;
const RUN_EXIT = 0.68;

export const idleWorldStick = Object.freeze({ x: 0, z: 0, dx: 0, dz: 0, run: false });

export function worldStickAt(offsetX, offsetY, travel, wasRunning = false) {
  if (!(travel > 0) || !Number.isFinite(offsetX) || !Number.isFinite(offsetY)) return idleWorldStick;
  const distance = Math.hypot(offsetX, offsetY);
  const pull = Math.min(1, distance / travel);
  if (pull <= DEAD_ZONE) return idleWorldStick;
  const magnitude = (pull - DEAD_ZONE) / (1 - DEAD_ZONE);
  const x = offsetX / distance, z = offsetY / distance;
  return {
    x: x * magnitude, z: z * magnitude,
    dx: x * pull * travel, dz: z * pull * travel,
    run: pull >= (wasRunning ? RUN_EXIT : RUN_ENTER),
  };
}
