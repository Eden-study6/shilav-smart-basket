import {
  Baby,
  BadgeCheck,
  Droplets,
  Bath,
  Blocks,
  CloudSnow,
  Footprints,
  Layers,
  Moon,
  PersonStanding,
  Shirt,
  Snowflake,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { ProductCategory } from '@/lib/types';

export const CATEGORY_ICONS: Record<ProductCategory, LucideIcon> = {
  bodysuit: Shirt,
  footie: Baby,
  crawling_pants: PersonStanding,
  sleep_sack: Moon,
  feeding_set: Utensils,
  outerwear: CloudSnow,
  hat_accessories: Snowflake,
  socks_shoes: Footprints,
  bath_care: Bath,
  bedding: Layers,
  toys_development: Blocks,
  first_walk: Footprints,
  diapers: BadgeCheck,
  wipes: Droplets,
};
