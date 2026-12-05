import { useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { averageWait, findBestSlot } from '../utils/queueAnalytics';
export type Period = 'Today' | 'This week';
export function useQueueTrendsViewModel(branchId: string) {
 const { branches: repo } = useRepos();
 const [period, setPeriod] = useState<Period>('Today');
 const [branchName, setBranchName] = useState('');
 useEffect(() => { repo.getById(branchId).then(b => setBranchName(b?.name ?? '')).catch(() =>
setBranchName('')); }, [repo, branchId]);
 return useMemo(() => {
 const today = (new Date().getDay() + 6) % 7;
 const hourly = repo.slotsFor(branchId, today);
 // weekly = average wait of each weekday's slots
 const daily = Array.from({ length: 7 }, (_, d) => averageWait(repo.slotsFor(branchId, d)));
 const values = period === 'Today' ? hourly.map(s => s.wait) : daily;
 const labels = period === 'Today' ? hourly.map(s => s.time.replace(':00 ', '').toLowerCase()) : ['M', 'T',
'W', 'T', 'F', 'S', 'S'];
 const peak = Math.max(...values);
 const quiet = Math.min(...values);
 const bestHour = findBestSlot(hourly);
 return {
 period, setPeriod, values, labels, average: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
 peak, quiet, peakIndex: values.indexOf(peak), quietIndex: values.indexOf(quiet),
 peakLabel: labels[values.indexOf(peak)], quietLabel: labels[values.indexOf(quiet)], bestHour, branchName,
 };
 }, [repo, branchId, period, branchName]);
}