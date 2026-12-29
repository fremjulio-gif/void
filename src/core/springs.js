/**
 * iOS springs for CSS and the Web Animations API. A spring is described the way
 * Apple does it (response in seconds, damping fraction) and sampled into linear().
 */
const FALLBACK = 'cubic-bezier(0.32, 0.72, 0, 1)';
const supported = typeof CSS !== 'undefined' && CSS.supports('animation-timing-function', 'linear(0, 1)');
const cache = new Map();

export function spring(response, damping = 1) {
  const key = `${response} ${damping}`;
  let curve = cache.get(key);
  if (curve) return curve;

  const w = (2 * Math.PI) / response;
  const z = Math.min(1, damping);
  const wd = w * Math.sqrt(1 - z * z);
  const settle = z < 1 ? Math.log(500) / (z * w) : 8.6 / w;
  const at = (t) =>
    z < 1
      ? 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
      : 1 - Math.exp(-w * t) * (1 + w * t);

  const points = [];
  for (let i = 0; i <= 60; i += 1) points.push(i === 60 ? 1 : Number(at((i / 60) * settle).toFixed(4)));
  curve = { duration: Math.round(settle * 1000), easing: supported ? `linear(${points.join(',')})` : FALLBACK };
  cache.set(key, curve);
  return curve;
}

/** The same springs for the :active and keyframe rules of the stylesheet. */
export function installSpringVariables(root = document.documentElement) {
  [
    ['press', 0.26, 0.82],
    ['release', 0.42, 0.55],
    ['pop', 0.34, 0.56]
  ].forEach(([name, response, damping]) => {
    const { duration, easing } = spring(response, damping);
    root.style.setProperty(`--spring-${name}`, easing);
    root.style.setProperty(`--spring-${name}-ms`, `${duration}ms`);
  });
}
