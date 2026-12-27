'use client';

type TabKey = 'diagnosis' | 'closet' | 'outfits' | 'profile';

export default function BottomNav({
  activeTab,
  onChange,
}: {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  const items: { key: TabKey; label: string; icon: string }[] = [
    { key: 'diagnosis', label: '診断', icon: '✨' },
    { key: 'closet', label: 'クローゼット', icon: '👕' },
    { key: 'outfits', label: 'コーデ', icon: '🪞' },
    { key: 'profile', label: 'プロフィール', icon: '👤' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-t border-gray-200 pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto grid grid-cols-4 h-16">
        {items.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              className={`tap-scale flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-indigo-700' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
