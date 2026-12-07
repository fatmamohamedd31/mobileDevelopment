import type { Branch, Category, SortOrder } from '../models/types';
export type SearchCriteria = {
 query: string;
 category: 'All' | Category | 'Banks' | 'Clinics';
 maxDistanceKm: number;
 maxWaitMin: number;
 sort: SortOrder;
};
const norm = (c: SearchCriteria['category']): Category | 'All' =>
 c === 'Banks' ? 'Bank' : c === 'Clinics' ? 'Clinic' : c;
/** Pure filter + sort. Never mutates the input array (the original screen sorted in place). */
export function filterBranches(branches: Branch[], c: SearchCriteria): Branch[] {
 const q = c.query.trim().toLowerCase();
 const cat = norm(c.category);
 const out = branches.filter(b =>
 (!q || `${b.name} ${b.category} ${b.address}`.toLowerCase().includes(q)) &&
 (cat === 'All' || b.category === cat) &&
 b.distanceKm <= c.maxDistanceKm && b.waitMin <= c.maxWaitMin);
 if (c.sort === 'Shortest wait') return [...out].sort((a, b) => a.waitMin - b.waitMin);
 if (c.sort === 'Nearest') return [...out].sort((a, b) => a.distanceKm - b.distanceKm);
 return out;
}
