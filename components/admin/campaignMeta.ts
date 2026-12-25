import { Baby, CalendarSync, Flame, Snowflake, type LucideIcon } from 'lucide-react';
import type { Campaign, CampaignType } from '@/lib/types';

/** Icon and panel colour per campaign type. */
export const TYPE_META: Record<CampaignType, { icon: LucideIcon; tone: string }> = {
  growth_milestone: { icon: Baby, tone: 'bg-stone' },
  season_shift: { icon: CalendarSync, tone: 'bg-stone' },
  cold_snap: { icon: Snowflake, tone: 'bg-stone' },
  heatwave: { icon: Flame, tone: 'bg-cream' },
};

export const STATUS_META: Record<Campaign['status'], { label: string; className: string }> = {
  pending_approval: { label: 'מחכה להחלטה', className: 'bg-brand text-white' },
  approved: { label: 'אושר, מחכה לשליחה', className: 'bg-stone text-ink' },
  rejected: { label: 'נדחה', className: 'bg-cream text-ink' },
  sent: { label: 'סומן כנשלח', className: 'bg-stone text-ink' },
};
