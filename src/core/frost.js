/**
 * Glass over the lock wallpaper without a live backdrop blur, so it can bounce:
 * each button shows its own piece of an already blurred copy of the wallpaper.
 * x, y: where the button sits on the 375×812 screen.
 */
export const frost = (x, y) =>
  `background-image: url('./wallpaper-glass.jpg'); background-size: 375px 812px; background-position: ${-x}px ${-y}px`;
