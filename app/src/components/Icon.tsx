import type { IconName } from '@moai/shared';
import {
  Activity,
  Ambulance,
  Ban,
  BatteryLow,
  BatteryCharging,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  Construction,
  DoorClosed,
  Droplet,
  Flame,
  GlassWater,
  HandHelping,
  HeartPulse,
  Hospital,
  House,
  Info,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Plug,
  Pill,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  TriangleAlert,
  Truck,
  User,
  Users,
  Utensils,
  Waves,
  Wind,
  Wifi,
  WifiOff,
  Zap,
  ZapOff,
  type LucideIcon,
} from 'lucide-react';

// Record wymusza ikonę dla każdej nazwy z ICON_NAMES
const ICONS: Record<IconName, LucideIcon> = {
  house: House,
  'hand-helping': HandHelping,
  'shield-alert': ShieldAlert,
  droplet: Droplet,
  zap: Zap,
  'battery-charging': BatteryCharging,
  pill: Pill,
  hospital: Hospital,
  utensils: Utensils,
  'circle-check': CircleCheck,
  'triangle-alert': TriangleAlert,
  'circle-x': CircleX,
  'circle-help': CircleHelp,
  'heart-pulse': HeartPulse,
  flame: Flame,
  'door-closed': DoorClosed,
  waves: Waves,
  'glass-water': GlassWater,
  'zap-off': ZapOff,
  construction: Construction,
  info: Info,
  clock: Clock,
  truck: Truck,
  ban: Ban,
  wifi: Wifi,
  'wifi-off': WifiOff,
  'refresh-cw': RefreshCw,
  'qr-code': QrCode,
  'message-square': MessageSquare,
  'map-pin': MapPin,
  send: Send,
  users: Users,
  wind: Wind,
  activity: Activity,
  plug: Plug,
  'battery-low': BatteryLow,
  phone: Phone,
  ambulance: Ambulance,
  user: User,
  navigation: Navigation,
};

interface IconProps {
  name: IconName;
  /** bez title ikona jest dekoracyjna, bo obok zawsze jest tekst */
  title?: string;
  className?: string;
}

export function Icon({ name, title, className = 'icon' }: IconProps) {
  const Component = ICONS[name];
  return (
    <Component
      className={className}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
    />
  );
}
