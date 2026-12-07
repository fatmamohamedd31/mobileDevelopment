import { useEffect, useState } from 'react';
import { Linking, Share } from 'react-native';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault } from '../services/locationService';
import { findBestSlot, peopleAhead } from '../utils/queueAnalytics';
import { walkingMinutes } from '../utils/geo';
import { AppError, toAppError } from '../errors/AppError';
import type { Branch, Slot } from '../models/types';
export function useBranchDetailsViewModel(branchId: string | null) {
 const { branches: repo } = useRepos();
 const [branch, setBranch] = useState<Branch | null>(null);
 const [slots, setSlots] = useState<Slot[]>([]);
 const [walkMin, setWalkMin] = useState<number | null>(null);
 const [error, setError] = useState<string | null>(null);
 const [loading, setLoading] = useState(true);
 useEffect(() => {
 if (!branchId) { setError('No branch selected.'); setLoading(false); return; }
 let alive = true;
 (async () => {
 try {
 const b = await repo.getById(branchId);
 if (!b) throw new AppError('UNKNOWN', undefined, 'This branch is no longer available.');
 const dayIndex = (new Date().getDay() + 6) % 7;
 if (!alive) return;
 setBranch(b); setSlots(repo.slotsFor(b.id, dayIndex));
 const { coords } = await getCoordinatesOrDefault();
 const route = await repo.walking(coords, b.location); // Google Routes API
 if (alive) setWalkMin(route?.minutes ?? walkingMinutes(b.distanceKm)); // offline estimate
 } catch (e) { if (alive) setError(toAppError(e).message); }
 finally { if (alive) setLoading(false); }
 })();
 return () => { alive = false; };
 }, [branchId, repo]);
 const best = findBestSlot(slots);
 const share = async () => {
 if (!branch) return;
 try { await Share.share({ message: `${branch.name} – about ${branch.waitMin} min wait right now.
${branch.address}` }); }
 catch (e) { setError('Could not open the share sheet.'); }
 };
 const openDirections = async () => {
 if (!branch) return;
 const { latitude, longitude } = branch.location;
 const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
 try { if (await Linking.canOpenURL(url)) await Linking.openURL(url); else setError('No app can open directions.'); }
 catch { setError('Could not open Google Maps.'); }
 };
 return { branch, slots, best, walkMin, people: branch ? peopleAhead(branch.waitMin) : 0, loading, error, share,
openDirections };
}

