import type { ComponentProps } from 'react';
import { BranchCard, green, muted } from '../ui';
import type { Branch } from '../models/types';

type CardBranch = ComponentProps<typeof BranchCard>['branch'];

const ICON = {
  Bank: 'bank',
  Clinic: 'hospital-building',
  Government: 'office-building',
} as const;

export const toCardBranch = (b: Branch): CardBranch => {
  const busy = b.waitMin > 20;
  return {
    name: b.name,
    category: `${b.category} · ${b.address.split(',')[0]}`,
    wait: String(b.waitMin),
    distance: `${b.distanceKm.toFixed(1)} km`,
    status: !b.openNow ? 'Closed' : busy ? 'Busy' : 'Open',
    color: !b.openNow ? muted : busy ? '#C47A57' : green,
    icon: ICON[b.category],
  } as CardBranch;
};