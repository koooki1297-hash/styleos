'use client';

import { Sparkles, Shirt, Layers, User } from 'lucide-react';

export type TabKey = 'diagnosis' | 'closet' | 'outfits' | 'profile';

interface BottomNavProps {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}

const TABS: Array<{ id: TabKey; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'diagnosis', label: '診断', Icon: Sparkles },
  { id: 'closet', label: 'クローゼット', Icon: Shirt },
  { id: 'outfits', label: 'コーデ', Icon: Layers },
  { id: 'profile', label: 'プロフィール', Icon: User },
];

export default function BottomNav({ activeTab, onChange }: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200/80">
      <div className="max-w-5xl mx-auto grid grid-cols-4 h-16">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`flex flex-col items-center justify-center gap-1 transition ${
                active ? 'text-stone-900' : 'text-stone-400 hover:text-stone-700'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
              <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
