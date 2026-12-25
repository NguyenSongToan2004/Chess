import React from 'react';
import { EMOTE_ITEMS } from '../engine/constants';

interface EmoteBarProps {
  onSendEmote: (icon: string, label: string) => void;
}

export const EmoteBar: React.FC<EmoteBarProps> = ({ onSendEmote }) => {
  return (
    <div className="w-full max-w-[680px] flex items-center justify-center gap-1 pt-1 flex-wrap">
      {EMOTE_ITEMS.map((item) => (
        <button
          key={item.icon}
          type="button"
          onClick={() => onSendEmote(item.icon, item.label)}
          className="px-2 py-1 rounded-lg bg-stone-900/70 hover:bg-amber-500/20 hover:scale-110 border border-stone-800 text-sm transition"
          title={item.label}
        >
          {item.icon}
        </button>
      ))}
    </div>
  );
};
