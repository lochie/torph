export type EquationMotion = "glide" | "arc" | "balance" | "simplify";
const move = (x: number, y: number) => `translate(${x}px,${y}px)`;

export function trajectory(
  variant: EquationMotion,
  x: number,
  y: number,
  height: number,
) {
  const frames: Keyframe[] = [{ transform: move(x, y) }, { transform: "none" }];
  if (variant === "arc" && Math.abs(x) > 1) {
    const lift = Math.min(height * 0.86, Math.abs(x) * 0.69) * Math.sign(x);
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      frames.splice(i, 0, {
        transform: move(x * (1 - t), y * (1 - t) + lift * 4 * t * (1 - t)),
      });
    }
  }
  if (variant === "balance") {
    const dy = Math.sign(x) * height * 0.4;
    frames.splice(
      1,
      0,
      { transform: move(x, y + dy), offset: 0.2 },
      { transform: move(0, dy), offset: 0.74 },
    );
  }
  const crossing = Math.abs(x) > height * 0.6 && Math.abs(y) < height * 0.4;
  if (variant === "glide" && crossing) {
    const lift = Math.sign(x) * height * 0.32;
    frames.splice(
      1,
      0,
      { transform: move(0.8 * x, 0.8 * y + lift), offset: 0.2 },
      { transform: move(0.2 * x, 0.2 * y + lift), offset: 0.8 },
    );
  }
  if (variant === "simplify") {
    const lift = crossing ? Math.sign(x) * height * 0.37 : 0;
    frames.splice(1, 0, {
      transform: move(x * 0.5, y * 0.5 + lift) + " scale(.66)",
      offset: 0.5,
    });
  }
  return frames;
}
