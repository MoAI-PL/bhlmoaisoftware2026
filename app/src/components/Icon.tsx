// Ikona z design systemu (T05): nazwa z shared/design/labels.ts → komponent lucide-react.
// Importujemy tylko potrzebne ikony, więc do paczki nie trafia cała biblioteka.
import type { IconName } from '@moai/shared';
import {
  Ban,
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
  Pill,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  TriangleAlert,
  Truck,
  Users,
  Utensils,
  Waves,
  Wifi,
  WifiOff,
  Zap,
  ZapOff,
  type LucideIcon,
} from 'lucide-react';

// Record wymusza, żeby każda nazwa z ICON_NAMES miała swoją ikonę.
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
};

interface IconProps {
  name: IconName;
  /** Tekst dla czytnika ekranu; bez niego ikona jest dekoracyjna (obok i tak jest etykieta). */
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
