export const HOUR_HEIGHT = 48;
export const DAY_HEIGHT = HOUR_HEIGHT * 24;
export function taskGeometry(start: number, end: number) {
  return {
    top: (start * HOUR_HEIGHT) / 60,
    height: Math.max(20, ((end - start) * HOUR_HEIGHT) / 60),
  };
}
