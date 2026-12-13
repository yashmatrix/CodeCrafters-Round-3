import type { ReactNode } from 'react';
import { BadgeCheck, MessageCircleQuestion, SquareDashed } from 'lucide-react';
import type { Status } from '../types';

export function statusIcon(status: Status, size = 18): ReactNode {
  if (status === 'Confirmed') return <BadgeCheck size={size} strokeWidth={1.75} />;
  if (status === 'Missing') return <SquareDashed size={size} strokeWidth={1.75} />;
  return <MessageCircleQuestion size={size} strokeWidth={1.75} />;
}

export const statusTone = (status: Status) => status.toLowerCase() as 'confirmed' | 'unclear' | 'missing';
