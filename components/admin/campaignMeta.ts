import { Baby, CalendarSync, Flame, Snowflake, type LucideIcon } from 'lucide-react';
import type { Campaign, CampaignType } from '@/lib/types';

/** Icon and panel colour per campaign type. */
export const TYPE_META: Record<CampaignType, { icon: LucideIcon; tone: string }> = {
  growth_milestone: { icon: Baby, tone: 'bg-quiet-tint' },
  season_shift: { icon: CalendarSync, tone: 'bg-quiet-tint' },
  cold_snap: { icon: Snowflake, tone: 'bg-quiet-tint' },
  heatwave: { icon: Flame, tone: 'bg-muted' },
};

export const STATUS_META: Record<Campaign['status'], { label: string; className: string }> = {
  pending_approval: { label: 'מחכה להחלטה', className: 'bg-brand text-white' },
  approved: { label: 'אושר, מחכה לשליחה', className: 'bg-quiet-tint text-ink' },
  rejected: { label: 'נדחה', className: 'bg-muted text-ink' },
  sent: { label: 'סומן כנשלח', className: 'bg-quiet-tint text-ink' },
};
