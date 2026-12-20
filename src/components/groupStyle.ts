import type { GroupId } from '../game/types';

/** Farben der Takte: 7,5 Minuten orange, 10 Minuten gelb, 15 Minuten grün. */
export const GROUP_STYLE: Record<
  GroupId,
  { pill: string; title: string; number: string; frame: string; toggle: string }
> = {
  fast: {
    pill: 'bg-orange-100 text-orange-700',
    title: 'text-orange-700',
    number: 'text-orange-600',
    frame: 'border-orange-300 bg-orange-50/60',
    toggle: 'bg-orange-500 text-white shadow-sm',
  },
  main: {
    pill: 'bg-yellow-100 text-yellow-800',
    title: 'text-yellow-800',
    number: 'text-yellow-700',
    frame: 'border-yellow-300 bg-yellow-50/70',
    toggle: 'bg-yellow-400 text-yellow-950 shadow-sm',
  },
  slow: {
    pill: 'bg-green-100 text-green-700',
    title: 'text-green-700',
    number: 'text-green-600',
    frame: 'border-green-300 bg-green-50/60',
    toggle: 'bg-green-500 text-white shadow-sm',
  },
};
