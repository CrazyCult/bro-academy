import {
  Coins, Dumbbell, Landmark, ListOrdered, Package, Scale, Target, TrendingUp, Truck, Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ToolIcon } from '@/lib/tools/registry';

export const TOOL_ICONS: Record<ToolIcon, LucideIcon> = {
  dumbbell: Dumbbell,
  'list-ordered': ListOrdered,
  'trending-up': TrendingUp,
  package: Package,
  truck: Truck,
  scale: Scale,
  coins: Coins,
  target: Target,
  zap: Zap,
  landmark: Landmark,
};

export function ToolGlyph({ icon, size = 20, className }: { icon: ToolIcon; size?: number; className?: string }) {
  const I = TOOL_ICONS[icon];
  return <I size={size} aria-hidden="true" className={className} />;
}
