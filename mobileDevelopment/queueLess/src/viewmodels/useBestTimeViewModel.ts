import { useMemo, useState } from 'react'; 
import { useRepos } from '../context/AppProvider'; 
import { BRANCH_NAMES } from '../models/types'; 
import { averageWait, findBestSlot } from '../utils/queueAnalytics'; 
  
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; 
  
export function useBestTimeViewModel() { 
  const { branches: repo } = useRepos(); 
  const [branch, setBranch] = useState<string>(BRANCH_NAMES[0]); 
  const [dayIndex, setDayIndex] = useState((new Date().getDay() + 6) % 7); 
  
  return useMemo(() => { 
    const slots = repo.slotsFor(`branch:${branch}`, dayIndex); 
    const days = DAY_LABELS.map((label, i) => { 
      const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + i); 
      return { label, date: d.getDate(), avg: averageWait(repo.slotsFor(`branch:${branch}`, i)) }; 
    }); 
    const quietestDay = days.reduce((b, d) => (d.avg < b.avg ? d : b)); 
    return { branch, setBranch, branches: BRANCH_NAMES, dayIndex, setDayIndex, days, slots, best: 
findBestSlot(slots), quietestDay }; 
  }, [repo, branch, dayIndex]); 
} 