import {
  Bitcoin,
  Box,
  BrainCircuit,
  Coins,
  Folder,
  Server,
  type LucideIcon,
} from 'lucide-react';

/** Anahtarlar paneldeki "Simge" seçenekleridir. */
const ICONS: Record<string, LucideIcon> = {
  blocks: Box,
  bitcoin: Bitcoin,
  coins: Coins,
  brain: BrainCircuit,
  cpu: Server,
  folder: Folder,
};

export function BlogCategoryIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  const Icon = ICONS[icon] || Folder;
  return <Icon className={className} strokeWidth={1.6} aria-hidden="true" />;
}
