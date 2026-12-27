'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Crown,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  calculateMatchScore,
  type ClothingItem,
  type ItemCategory,
  type Season,
  type SkeletalType,
  type PriorityAxis,
  type FaceDetail8,
  type UserStyleProfile,
} from '@/lib/calculateMatchScore';
import { supabase } from '@/lib/supabase';
import BottomNav from '@/components/BottomNav';
import ClosetInsights from '@/components/ClosetInsights';
import WeatherOutfitCard from '@/components/WeatherOutfitCard';
import BuyAdvisor from '@/components/BuyAdvisor';
import type { WeatherInfo } from '@/lib/weather';

type ActiveTab = 'diagnosis' | 'outfits' | 'closet' | 'profile';

interface SavedItem extends ClothingItem {
  id: string;
}

const SEASON_LABELS: Record<Season, { sub: string; desc: string; dot: string }> = {
  spring: { sub: 'イエベ春', desc: '黄み・明るい・澄んだ色', dot: 'bg-amber-300' },
  summer: { sub: 'ブルベ夏', desc: '青み・明るい・柔らかい色', dot: 'bg-sky-300' },
  autumn: { sub: 'イエベ秋', desc: '黄み・深い・落ち着いた色', dot: 'bg-orange-700' },
  winter: { sub: 'ブルベ冬', desc: '青み・鮮やか・はっきりした色', dot: 'bg-indigo-900' },
};

const SKELETAL_LABELS: Record<SkeletalType, { label: string; desc: string }> = {
  straight: { label: 'ストレート', desc: 'ハリ素材・ジャストサイズが得意' },
  wave: { label: 'ウェーブ', desc: '薄手・やわらかい素材が得意' },
  natural: { label: 'ナチュラル', desc: 'ラフ・ゆったりサイズが得意' },
};

const FACE_LABELS: Record<string, string> = {
  charming_soft: 'チャーミングソフト',
  charming_hard: 'チャーミングハード',
  fresh_soft: 'フレッシュソフト',
  fresh_hard: 'フレッシュハード',
  soft_elegant: 'ソフトエレガント',
  hard_elegant: 'エレガントハード',
  cool_soft: 'クールソフト',
  cool_hard: 'クールハード',
};

const DEFAULT_ITEM = {
  display_name: 'ネイビー テーラードジャケット',
  category: 'outerwear',
  zone: 'face_frame',
  color_attributes: {
    undertone: 'cool',
    brightness: 'low',
    saturation: 'low',
  },
  material: {
    thickness: 'mid',
    stiffness: 'high',
    surface: 'smooth',
  },
  silhouette: {
    fit: 'just',
    neck_type: 'collar',
  },
  taste_tags: ['clean', 'minimal', 'classic'],
} as unknown as ClothingItem;

const INITIAL_CLOSET: SavedItem[] = [
  {
    id: 'demo-1',
    display_name: 'ネイビー ウールシャツ',
    category: 'tops',
    zone: 'face_frame',
    color_attributes: { undertone: 'cool', brightness: 'low', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'high', surface: 'smooth' },
    silhouette: { fit: 'just', neck_type: 'collar' },
    taste_tags: ['clean', 'minimal'],
  },
  {
    id: 'demo-2',
    display_name: 'チャコール スラックス',
    category: 'bottoms',
    zone: 'lower',
    color_attributes: { undertone: 'neutral', brightness: 'low', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'high', surface: 'smooth' },
    silhouette: { fit: 'just' },
    taste_tags: ['clean', 'classic'],
  },
  {
    id: 'demo-3',
    display_name: 'ホワイト オーバーサイズT',
    category: 'tops',
    zone: 'upper',
    color_attributes: { undertone: 'neutral', brightness: 'high', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'mid', surface: 'smooth' },
    silhouette: { fit: 'oversized', neck_type: 'crew_neck' },
    taste_tags: ['casual', 'natural'],
  },
  {
    id: 'demo-4',
    display_name: 'ベージュ ワイドチノ',
    category: 'bottoms',
    zone: 'lower',
    color_attributes: { undertone: 'warm', brightness: 'mid', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'mid', surface: 'rough' },
    silhouette: { fit: 'oversized' },
    taste_tags: ['casual', 'natural'],
  },
] as SavedItem[];

const CATEGORY_FILTER_TABS: Array<{ id: 'all' | ItemCategory; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'outerwear', label: 'アウター' },
  { id: 'tops', label: 'トップス' },
  { id: 'bottoms', label: 'ボトムス' },
  { id: 'shoes', label: '靴' },
  { id: 'accessory', label: '小物' },
];

export default function Home() {
  // ユーザー診断プロファイル
  const [season, setSeason] = useState<Season>('summer');
  const [upperSkeletal, setUpperSkeletal] = useState<SkeletalType>('straight');
  const [lowerSkeletal, setLowerSkeletal] = useState<SkeletalType>('straight');
  const [skinTexture, setSkinTexture] = useState<SkeletalType>('straight');
  const [thickness, setThickness] = useState<number>(0);
  const [isAdultFace, setIsAdultFace] = useState<boolean>(true);
  const [season2nd, setSeason2nd] = useState<Season | ''>('spring');
  const [priorityAxis, setPriorityAxis] = useState<PriorityAxis>('brightness');
  const [faceDetail8, setFaceDetail8] = useState<FaceDetail8>('soft_elegant');
const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

useEffect(() => {
  const saved = typeof window !== 'undefined' ? localStorage.getItem('styleos_avatar_url') : null;
  if (saved) setAvatarUrl(saved);
}, []);

const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  // まず即時プレビュー & localStorage保存（オフラインでも動く）
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || '');
    setAvatarUrl(dataUrl);
    try {
      localStorage.setItem('styleos_avatar_url', dataUrl);
    } catch {
      // 容量超過時は無視
    }
  };
  reader.readAsDataURL(file);

  // Supabase Storage が使えればアップロードして公開URLに差し替え
  try {
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `avatars/user-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('item-images').upload(path, file, { upsert: true });
    if (!error) {
      const { data } = supabase.storage.from('item-images').getPublicUrl(path);
      setAvatarUrl(data.publicUrl);
      localStorage.setItem('styleos_avatar_url', data.publicUrl);
    }
  } catch {
    // 失敗してもローカルプレビューは維持
  }
};

  // UI状態
  const [activeTab, setActiveTab] = useState<ActiveTab>('diagnosis');
  const [todayWeather, setTodayWeather] = useState<WeatherInfo | null>(null);
  const [closetFilter, setClosetFilter] = useState<'all' | ItemCategory>('all');
  const [item, setItem] = useState<ClothingItem>(DEFAULT_ITEM);
  const [closet, setCloset] = useState<SavedItem[]>(INITIAL_CLOSET);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Supabaseからクローゼットを読み込み（未設定・空の場合はデモデータを維持）
  useEffect(() => {
    const loadCloset = async () => {
      try {
        const { data, error } = await supabase
          .from('closet_items')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data && data.length > 0) {
          setCloset(
            data.map((row: Record<string, unknown>) => ({
              id: String(row.id),
              display_name: String(row.display_name ?? 'アイテム'),
              category: (row.category as ItemCategory) ?? 'tops',
              zone: (row.zone as ClothingItem['zone']) ?? 'upper',
              color_attributes:
                (row.color_attributes as ClothingItem['color_attributes']) ??
                DEFAULT_ITEM.color_attributes,
              material: (row.material as ClothingItem['material']) ?? DEFAULT_ITEM.material,
              silhouette:
                (row.silhouette as ClothingItem['silhouette']) ?? DEFAULT_ITEM.silhouette,
              taste_tags: (row.taste_tags as string[]) ?? ['clean'],
              seasons: row.seasons as ClothingItem['seasons'],
              scenes: row.scenes as ClothingItem['scenes'],
              image_url: row.image_url as string | undefined,
            }))
          );
        }
      } catch {
        // オフライン・テーブル未作成時はデモデータを使用
      }
    };
    loadCloset();
  }, []);

  const profile: UserStyleProfile = useMemo(
    () =>
      ({
        personal_color: {
          base_1st: season,
          base_2nd: season2nd || undefined,
          priority_axis: priorityAxis,
        },
        skeletal: {
          base_type: upperSkeletal,
          parts_override: {
            upper_body: upperSkeletal,
            lower_body: lowerSkeletal,
            skin_texture: skinTexture,
          },
          modifiers: {
            thickness,
          },
        },
        face_type: {
          detail_8: faceDetail8,
          generation_score: isAdultFace ? 0.75 : 0.25,
        },
      } as UserStyleProfile),
    [
      season,
      season2nd,
      priorityAxis,
      upperSkeletal,
      lowerSkeletal,
      skinTexture,
      thickness,
      faceDetail8,
      isAdultFace,
    ]
  );

  const score = useMemo(() => calculateMatchScore(profile, item), [profile, item]);

  const rankedCloset = useMemo(() => {
    return closet
      .map((saved) => ({
        item: saved,
        score: calculateMatchScore(profile, saved),
      }))
      .sort((a, b) => b.score.totalScore - a.score.totalScore);
  }, [closet, profile]);

  const filteredCloset = useMemo(() => {
    if (closetFilter === 'all') return rankedCloset;
    return rankedCloset.filter((entry) => entry.item.category === closetFilter);
  }, [rankedCloset, closetFilter]);

  const recommendedOutfits = useMemo(() => {
    const tops = rankedCloset.filter(
      (e) => e.item.category === 'tops' || e.item.category === 'outerwear'
    );
    const bottoms = rankedCloset.filter((e) => e.item.category === 'bottoms');
    const shoes = rankedCloset.filter((e) => e.item.category === 'shoes');

    const combos: Array<{
      id: string;
      top: SavedItem;
      bottom: SavedItem;
      shoe?: SavedItem;
      comboScore: number;
      weatherMatched: boolean;
    }> = [];

    for (const t of tops) {
      for (const b of bottoms) {
        let comboScore = Math.round((t.score.totalScore + b.score.totalScore) / 2);
        const weatherMatched =
          !!todayWeather && t.item.material.thickness === todayWeather.idealThickness;
        if (weatherMatched) comboScore = Math.min(100, comboScore + 4);

        combos.push({
          id: `${t.item.id}__${b.item.id}`,
          top: t.item,
          bottom: b.item,
          shoe: shoes[0]?.item,
          comboScore,
          weatherMatched,
        });
      }
    }

    return combos.sort((a, b) => b.comboScore - a.comboScore).slice(0, 3);
  }, [rankedCloset, todayWeather]);

  const matchMeta = useMemo(() => {
    if (score.totalScore >= 85) {
      return {
        label: '大正解・相性抜群',
        badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        ring: '#059669',
      };
    }
    if (score.totalScore >= 70) {
      return {
        label: 'かなり似合う',
        badge: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
        ring: '#4F46E5',
      };
    }
    if (score.totalScore >= 55) {
      return {
        label: '工夫すればアリ',
        badge: 'bg-amber-50 text-amber-700 border border-amber-200',
        ring: '#D97706',
      };
    }
    return {
      label: '見直し候補',
      badge: 'bg-rose-50 text-rose-700 border border-rose-200',
      ring: '#E11D48',
    };
  }, [score.totalScore]);

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference * (1 - Math.max(0, Math.min(100, score.totalScore)) / 100);

  const handleSaveItemToCloset = async (target: ClothingItem, file: File | null = null) => {
    let imageUrl = target.image_url;

    // 画像ファイルがあれば Supabase Storage（item-images）にアップロード
    if (file) {
      try {
        const ext = file.name.split('.').pop() || 'jpg';
        const path = `items/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('item-images')
          .upload(path, file, { upsert: true });
        if (!uploadError) {
          const { data: pub } = supabase.storage.from('item-images').getPublicUrl(path);
          imageUrl = pub.publicUrl;
        }
      } catch {
        // ストレージ未設定時はそのまま継続
      }
    }

    const newItem: SavedItem = {
      ...target,
      id: `item-${Date.now()}`,
      image_url: imageUrl,
    };

    setCloset((prev) => [newItem, ...prev]);
    setSaveNotice(`「${target.display_name}」をクローゼットに保存しました`);
    setTimeout(() => setSaveNotice(null), 3000);

    try {
      await supabase.from('closet_items').insert({
        display_name: newItem.display_name,
        category: newItem.category,
        zone: newItem.zone,
        color_attributes: newItem.color_attributes,
        material: newItem.material,
        silhouette: newItem.silhouette,
        taste_tags: newItem.taste_tags,
        seasons: newItem.seasons ?? null,
        scenes: newItem.scenes ?? null,
        image_url: newItem.image_url ?? null,
      });
    } catch {
      // テーブル未作成時でも画面状態は維持
    }
  };

  const handleRemove = async (id: string) => {
    setCloset((prev) => prev.filter((x) => x.id !== id));
    try {
      await supabase.from('closet_items').delete().eq('id', id);
    } catch {
      // デモデータ削除時は無視
    }
  };

  // breakdownの型差異を安全に吸収
  const breakdown = score.breakdown as Record<string, number> | undefined;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 pb-24">
      <header className="sticky top-0 z-20 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-stone-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-stone-900 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </span>
            <span className="font-bold tracking-tight text-stone-900">StyleOS</span>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-600">
            {SEASON_LABELS[season].sub} / {SKELETAL_LABELS[upperSkeletal].label}
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {saveNotice && (
          <div className="rounded-2xl bg-emerald-600 text-white text-xs font-semibold px-4 py-3 shadow-sm">
            {saveNotice}
          </div>
        )}

        {/* ===== タブ1：服を採点 ===== */}
        {activeTab === 'diagnosis' && (
          <div className="space-y-6">
            {/* 一番上：大型のAI買い物相談・写真診断 */}
            <BuyAdvisor
              profile={profile}
              closet={closet}
              onSaveToCloset={(analyzed, file) => handleSaveItemToCloset(analyzed, file)}
            />

            {/* 採点結果ダッシュボード */}
            <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-5 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-8">
                {/* 左：円形ゲージ */}
                <div className="flex items-center gap-5 shrink-0">
                  <div className="relative w-32 h-32 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r={radius} fill="none" stroke="#E7E5E4" strokeWidth="10" />
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke={matchMeta.ring}
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-500 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-bold tracking-tight text-stone-900">
                        {score.totalScore}
                      </span>
                      <span className="text-[11px] font-medium text-stone-400">/ 100点</span>
                    </div>
                  </div>

                  <div>
                    <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${matchMeta.badge}`}>
                      {matchMeta.label}
                    </span>
                    <h2 className="text-lg font-bold text-stone-900 mt-2">{item.display_name}</h2>
                    <p className="text-xs text-stone-500 mt-0.5">あなたとの似合い度（総合スコア）</p>
                  </div>
                </div>

                {/* 右：3軸のバー（色・形・雰囲気） */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <ScoreBar label="色" value={breakdown?.color ?? 0} max={35} color="bg-sky-500" />
                  <ScoreBar label="形" value={breakdown?.skeletal ?? breakdown?.shape ?? 0} max={35} color="bg-emerald-500" />
                  <ScoreBar label="雰囲気" value={breakdown?.face ?? breakdown?.vibe ?? 0} max={30} color="bg-indigo-500" />
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-stone-100">
                <button
                  onClick={() => handleSaveItemToCloset(item)}
                  className="w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
                >
                  <Bookmark className="w-4 h-4" />
                  この服をクローゼットに保存する
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ===== タブ2：コーデ提案 ===== */}
        {activeTab === 'outfits' && (
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500" />
                おすすめの全身コーデ TOP 3
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                クローゼットに登録されているアイテムと今日の天気から、相性の良い組み合わせを提案します。
              </p>
            </div>

            <WeatherOutfitCard onWeatherChange={setTodayWeather} />

            {recommendedOutfits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {recommendedOutfits.map((outfit, index) => (
                  <div
                    key={outfit.id}
                    className="rounded-2xl border border-stone-200/70 bg-stone-50/60 p-4 flex flex-col justify-between gap-3 hover:border-stone-300 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            index === 0
                              ? 'bg-stone-900 text-white'
                              : 'bg-white border border-stone-200 text-stone-600'
                          }`}
                        >
                          TOP {index + 1}
                        </span>
                        <span className="text-sm font-bold text-stone-900">
                          {outfit.comboScore}点
                        </span>
                      </div>

                      {outfit.weatherMatched && (
                        <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                          今日の気温にピッタリ
                        </span>
                      )}

                      <div className="space-y-1.5 text-xs">
                        <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                          <span className="text-[10px] text-stone-400">トップス・アウター</span>
                          <p className="font-semibold text-stone-900">{outfit.top.display_name}</p>
                        </div>
                        <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                          <span className="text-[10px] text-stone-400">ボトムス</span>
                          <p className="font-semibold text-stone-900">{outfit.bottom.display_name}</p>
                        </div>
                        {outfit.shoe && (
                          <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                            <span className="text-[10px] text-stone-400">靴</span>
                            <p className="font-semibold text-stone-900">{outfit.shoe.display_name}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500">
                トップスとボトムスをそれぞれ1着以上クローゼットに登録すると、自動でコーデを提案します。
              </p>
            )}
          </section>
        )}

        {/* ===== タブ3：クローゼット ===== */}
        {activeTab === 'closet' && (
          <div className="space-y-6">
            <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-500" />
                    マイ・クローゼット（似合う順）
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    アイテムをタップすると、採点タブで詳しい結果を見られます。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 bg-stone-100 p-1 rounded-full text-xs">
                  {CATEGORY_FILTER_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setClosetFilter(tab.id)}
                      className={`px-3 py-1 rounded-full font-medium transition ${
                        closetFilter === tab.id
                          ? 'bg-white text-stone-900 shadow-sm'
                          : 'text-stone-500 hover:text-stone-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredCloset.map(({ item: saved, score: savedScore }) => (
                  <div
                    key={saved.id}
                    onClick={() => {
                      setItem(saved);
                      setActiveTab('diagnosis');
                    }}
                    className="cursor-pointer group rounded-2xl border border-stone-200/80 bg-stone-50/50 hover:border-stone-400 transition overflow-hidden flex flex-col"
                  >
                    <div className="aspect-square bg-stone-100 relative overflow-hidden flex items-center justify-center">
                      {saved.image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={saved.image_url}
                          alt={saved.display_name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <span className="text-[11px] font-medium text-stone-400 px-2 text-center">
                          写真なし
                        </span>
                      )}
                      <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/95 text-stone-900 shadow-sm">
                        {savedScore.totalScore}点
                      </span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between gap-2 bg-white">
                      <p className="text-xs font-medium text-stone-900 truncate">
                        {saved.display_name}
                      </p>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(saved.id);
                        }}
                        className="text-stone-400 hover:text-rose-500 p-1 shrink-0 transition"
                        title="削除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <ClosetInsights
              items={rankedCloset.map((r) => ({ item: r.item, totalScore: r.score.totalScore }))}
              onSelectItem={(selected) => {
                setItem(selected);
                setActiveTab('diagnosis');
              }}
            />
          </div>
        )}

        {/* ===== タブ4：自分のタイプ設定 ===== */}
        {activeTab === 'profile' && (
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-stone-400" />
                自分のタイプ設定
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                設定を変えると、すべての採点・コーデ提案・買い判断にリアルタイムで反映されます。
              </p>
            </div>
                   {/* プロフィール画像の設定 */}
       <div className="flex items-center gap-4 pb-4 border-b border-stone-100">
         <label className="relative w-16 h-16 rounded-full overflow-hidden border border-stone-200 bg-stone-100 cursor-pointer shrink-0 flex items-center justify-center hover:opacity-85 transition">
           {avatarUrl ? (
             /* eslint-disable-next-line @next/next/no-img-element */
             <img src={avatarUrl} alt="プロフィール画像" className="w-full h-full object-cover" />
           ) : (
             <span className="text-xs font-medium text-stone-400">写真</span>
           )}
           <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
         </label>
         <div>
           <p className="text-sm font-bold text-stone-900">プロフィール画像</p>
           <p className="text-xs text-stone-500 mt-0.5">
             丸いアイコンをタップして好きな写真を設定できます
           </p>
         </div>
       </div>


            {/* パーソナルカラー */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-stone-800">パーソナルカラー（1stシーズン）</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['spring', 'summer', 'autumn', 'winter'] as Season[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSeason(s)}
                    className={`p-3 rounded-2xl border text-left transition space-y-1 ${
                      season === s
                        ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                        : 'bg-stone-50/60 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${SEASON_LABELS[s].dot}`} />
                      <span className="text-xs font-bold">{SEASON_LABELS[s].sub}</span>
                    </div>
                    <p
                      className={`text-[10px] ${
                        season === s ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {SEASON_LABELS[s].desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* 骨格（上半身・下半身・質感） */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">上半身の骨格</label>
                <select
                  value={upperSkeletal}
                  onChange={(e) => setUpperSkeletal(e.target.value as SkeletalType)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  {(['straight', 'wave', 'natural'] as SkeletalType[]).map((k) => (
                    <option key={k} value={k}>
                      {SKELETAL_LABELS[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">下半身の骨格</label>
                <select
                  value={lowerSkeletal}
                  onChange={(e) => setLowerSkeletal(e.target.value as SkeletalType)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  {(['straight', 'wave', 'natural'] as SkeletalType[]).map((k) => (
                    <option key={k} value={k}>
                      {SKELETAL_LABELS[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">肌の質感</label>
                <select
                  value={skinTexture}
                  onChange={(e) => setSkinTexture(e.target.value as SkeletalType)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  {(['straight', 'wave', 'natural'] as SkeletalType[]).map((k) => (
                    <option key={k} value={k}>
                      {SKELETAL_LABELS[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 顔タイプ・肉感補正 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">顔タイプ（8分類）</label>
                <select
                  value={faceDetail8}
                  onChange={(e) => setFaceDetail8(e.target.value as FaceDetail8)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  {(Object.keys(FACE_LABELS) as FaceDetail8[]).map((f) => (
                    <option key={f} value={f}>
                      {FACE_LABELS[f]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">
                  肉感・厚み補正（{thickness > 0 ? `+${thickness}` : thickness}）
                </label>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={thickness}
                  onChange={(e) => setThickness(Number(e.target.value))}
                  className="w-full accent-stone-900"
                />
                <div className="flex justify-between text-[10px] text-stone-400">
                  <span>華奢・細身 (-2)</span>
                  <span>標準 (0)</span>
                  <span>肉感・骨感強 (+2)</span>
                </div>
              </div>
            </div>

            {/* 2ndシーズン・最重要軸・世代感 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-stone-100">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">2ndシーズン</label>
                <select
                  value={season2nd}
                  onChange={(e) => setSeason2nd(e.target.value as Season | '')}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  <option value="">なし</option>
                  {(['spring', 'summer', 'autumn', 'winter'] as Season[]).map((s) => (
                    <option key={s} value={s}>
                      {SEASON_LABELS[s].sub}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">色の最重要軸</label>
                <select
                  value={priorityAxis}
                  onChange={(e) => setPriorityAxis(e.target.value as PriorityAxis)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                >
                  <option value="brightness">明るさ</option>
                  <option value="undertone">イエベ/ブルベ</option>
                  <option value="saturation">鮮やかさ</option>
                  <option value="clarity">清濁（クリア/くすみ）</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">世代感</label>
                <button
                  onClick={() => setIsAdultFace((v) => !v)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 px-3 py-2 text-xs font-medium text-stone-800 transition"
                >
                  {isAdultFace ? '大人顔（キレイめ寄り）' : '子供顔（カジュアル寄り）'}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <BottomNav activeTab={activeTab as any} onChange={setActiveTab as any} />
    </div>
  );
}

function ScoreBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-stone-700">{label}</span>
        <span className="text-stone-500">
          {value} / {max}
        </span>
      </div>
      <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
