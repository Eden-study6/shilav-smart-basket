import {
  Baby,
  CalendarSync,
  Flame,
  HeartHandshake,
  Snowflake,
  type LucideIcon,
} from 'lucide-react';
import type { Campaign, CampaignType } from '@/lib/types';

/** Icon and panel colour per campaign type. */
export const TYPE_META: Record<CampaignType, { icon: LucideIcon; tone: string }> = {
  growth_milestone: { icon: Baby, tone: 'bg-mint' },
  season_shift: { icon: CalendarSync, tone: 'bg-[#dbe7ee]' },
  replenishment: { icon: HeartHandshake, tone: 'bg-blush' },
  cold_snap: { icon: Snowflake, tone: 'bg-[#dbe7ee]' },
  heatwave: { icon: Flame, tone: 'bg-sand' },
};

export const STATUS_META: Record<Campaign['status'], { label: string; className: string }> = {
  pending_approval: { label: 'מחכה להחלטה', className: 'bg-brand text-white' },
  approved: { label: 'אושר, מחכה לשליחה', className: 'bg-mint text-ink' },
  rejected: { label: 'נדחה', className: 'bg-sand text-ink' },
  sent: { label: 'סומן כנשלח', className: 'bg-mint text-ink' },
};
