import { useState } from 'react';
import {
  Coffee,
  Croissant,
  Flame,
  Salad,
  Sunrise,
  Utensils,
} from 'lucide-react';
import { MenuCategory } from '../types';

interface FoodVisualProps {
  name: string;
  category: MenuCategory;
  imageUrl?: string;
  className?: string;
}

const CATEGORY_VISUALS: Record<
  MenuCategory,
  {
    bg: string;
    iconColor: string;
    Icon: typeof Utensils;
  }
> = {
  'Hot Bowls': {
    bg: 'bg-[#EEF5F4] dark:bg-[#132624]',
    iconColor: 'text-[#0F766E] dark:text-[#2DD4BF]',
    Icon: Utensils,
  },
  Grill: {
    bg: 'bg-[#F7F1EB] dark:bg-[#271F17]',
    iconColor: 'text-[#9A5B25] dark:text-[#E5A970]',
    Icon: Flame,
  },
  Breakfast: {
    bg: 'bg-[#F7F4EA] dark:bg-[#262216]',
    iconColor: 'text-[#9B7523] dark:text-[#E3C16E]',
    Icon: Sunrise,
  },
  'Bakery & Flatbread': {
    bg: 'bg-[#F4F0F2] dark:bg-[#241E22]',
    iconColor: 'text-[#7C4F60] dark:text-[#D1A2B4]',
    Icon: Croissant,
  },
  Beverages: {
    bg: 'bg-[#EEF3F6] dark:bg-[#16222B]',
    iconColor: 'text-[#2B627E] dark:text-[#7BB8D8]',
    Icon: Coffee,
  },
  'Salads & Sides': {
    bg: 'bg-[#EFF5F0] dark:bg-[#16241B]',
    iconColor: 'text-[#2D6E48] dark:text-[#7AC698]',
    Icon: Salad,
  },
};

export function FoodVisual({
  name,
  category,
  imageUrl,
  className = '',
}: FoodVisualProps) {
  const [failed, setFailed] = useState(false);
  const style = CATEGORY_VISUALS[category];
  const IconComponent = style.Icon;

  if (!imageUrl || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden ${style.bg} ${className}`}
        aria-label={name}
      >
        <IconComponent className={`h-7 w-7 opacity-85 ${style.iconColor}`} strokeWidth={1.6} />
        <span className="mt-2 px-3 text-center text-[11px] font-medium tracking-wide text-[#525B68] dark:text-[#94A3B8] truncate max-w-full">
          {category}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#ECEEF0] dark:bg-[#1A2430] ${className}`}>
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}
