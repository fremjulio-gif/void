/**
 * Weather alerts in force for Loire-Atlantique, worded as the iPhone widget words them.
 * Source: Météo-France through EUMETNET - MeteoAlarm, a feed browsers cannot read themselves.
 */
const FEED = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-france';
const AREA = 'Loire-Atlantique';
const COLOURS = { 2: 'jaune', 3: 'orange', 4: 'rouge' };
const KINDS = {
  1: 'vent',
  2: 'neige et verglas',
  3: 'orages',
  4: 'brouillard',
  5: 'canicule',
  6: 'grand froid',
  7: 'vagues-submersion',
  8: 'feux de forêt',
  9: 'avalanches',
  10: 'pluie',
  12: 'inondation',
  13: 'pluie et inondation'
};
const BULLETIN_MS = 15 * 60 * 1000;

/** One line per kind of alert, the most serious first. */
export function activeAlerts(feed, now = Date.now()) {
  const ours = feed.warnings.flatMap(({ alert }) =>
    (alert.info || [])
      .filter((i) => i.language?.startsWith('fr') && i.area?.some((a) => a.areaDesc === AREA))
      .map((i) => {
        const value = (name) => parseInt(i.parameter?.find((p) => p.valueName === name)?.value, 10);
        return { sent: Date.parse(alert.sent), level: value('awareness_level'), kind: value('awareness_type'), until: i.expires };
      })
  );
  // Each bulletin repeats every alert and drops the ones that are over: only the last one counts
  const last = Math.max(...ours.map((a) => a.sent));
  const byKind = new Map();
  ours
    .filter((a) => last - a.sent < BULLETIN_MS && COLOURS[a.level] && KINDS[a.kind] && Date.parse(a.until) > now)
    .forEach((a) => {
      const known = byKind.get(a.kind);
      if (!known || a.level > known.level) byKind.set(a.kind, a);
    });
  return [...byKind.values()]
    .sort((a, b) => b.level - a.level)
    .map((a) => ({ text: `Alerte ${COLOURS[a.level]} pour ${KINDS[a.kind]}`, until: a.until }));
}

export default async function handler(request, response) {
  try {
    const feed = await fetch(FEED);
    if (!feed.ok) throw new Error(`MeteoAlarm ${feed.status}`);
    response.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
    response.status(200).json(activeAlerts(await feed.json()));
  } catch {
    response.status(502).json([]); // the widget then shows the sky, as without an alert
  }
}
