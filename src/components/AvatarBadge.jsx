import React from 'react';
import { Crown, Flame, Rocket, Shield, Sparkles, Star, User as UserIcon, Zap } from 'lucide-react';

export const AVATAR_PRESETS = [
  { id: 'avatar-1', label: 'Rocket', bg: 'bg-slate-700', Icon: Rocket },
  { id: 'avatar-2', label: 'Star', bg: 'bg-emerald-700', Icon: Star },
  { id: 'avatar-3', label: 'Flame', bg: 'bg-rose-700', Icon: Flame },
  { id: 'avatar-4', label: 'Zap', bg: 'bg-violet-700', Icon: Zap },
  { id: 'avatar-5', label: 'Shield', bg: 'bg-sky-800', Icon: Shield },
  { id: 'avatar-6', label: 'Sparkles', bg: 'bg-amber-700', Icon: Sparkles },
  { id: 'avatar-crown', label: 'Golden Crown', bg: 'bg-amber-500', Icon: Crown },
];

export default function AvatarBadge({ avatar = 'avatar-1', username = 'U', size = 'md' }) {
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-20 h-20 text-2xl',
  };
  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-8 h-8',
    xl: 'w-10 h-10',
  };

  if (avatar && (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('data:'))) {
    return (
      <img
        src={avatar}
        alt={username}
        className={`${sizes[size]} rounded-xl object-cover ring-2 ring-white/20 shrink-0`}
      />
    );
  }

  const preset = AVATAR_PRESETS.find((a) => a.id === avatar) || AVATAR_PRESETS[0];
  const Icon = preset?.Icon || UserIcon;

  return (
    <div
      className={`${sizes[size]} rounded-lg ${preset.bg} text-white flex items-center justify-center font-semibold shrink-0`}
      title={username}
    >
      <Icon className={iconSizes[size]} />
    </div>
  );
}
