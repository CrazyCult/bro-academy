import {
  ArrowLeftRight, BatteryCharging, CalendarClock, Coins, Crosshair, Dumbbell, Factory, Gavel, Landmark, ListOrdered, Package, PieChart, Scale, Swords, Target, TrendingUp, Truck, Wrench, Zap,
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
  wrench: Wrench,
  factory: Factory,
  'arrow-left-right': ArrowLeftRight,
  'battery-charging': BatteryCharging,
  swords: Swords,
  crosshair: Crosshair,
  'pie-chart': PieChart,
  gavel: Gavel,
  'calendar-clock': CalendarClock,
};

export function ToolGlyph({ icon, size = 20, className }: { icon: ToolIcon; size?: number; className?: string }) {
  const I = TOOL_ICONS[icon];
  return <I size={size} aria-hidden="true" className={className} />;
}
