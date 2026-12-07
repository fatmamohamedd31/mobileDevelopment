/* Web version of the branch map: an OpenStreetMap embed (no key, no billing). */
import { createElement } from 'react';
import type { LatLng } from '../../../utils/maps';

export const MAP_HEIGHT = 190;

export default function BranchMap({ branch, user, name }: { branch: LatLng; user: LatLng | null; name: string }) {
  const points = user ? [branch, user] : [branch];
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const pad = Math.max((Math.max(...lats) - Math.min(...lats)) * 0.6, 0.004);
  const w = Math.min(...lngs) - pad;
  const s = Math.min(...lats) - pad;
  const e = Math.max(...lngs) + pad;
  const n = Math.max(...lats) + pad;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${w},${s},${e},${n}&layer=mapnik&marker=${branch.latitude},${branch.longitude}`;
  return createElement('iframe', {
    src,
    title: `Map showing ${name}`,
    style: { border: 0, width: '100%', height: MAP_HEIGHT, display: 'block' },
    loading: 'lazy',
  });
}
