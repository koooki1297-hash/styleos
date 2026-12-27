'use client';
import BuyAdvisor from '@/components/BuyAdvisor';
import WeatherOutfitCard from '@/components/WeatherOutfitCard';
import type { WeatherInfo } from '@/lib/weather';
import ClosetInsights from '@/components/ClosetInsights';
import DiagnosisWizard, { type WizardResult } from '@/components/DiagnosisWizard';
import { supabase } from '@/lib/supabase';
import { useState, useMemo, useEffect } from 'react';
import {
  calculateMatchScore,
  type UserStyleProfile,
  type ClothingItem,
  type Season,
  type SkeletalType,
  type PriorityAxis,
  type FaceDetail8,
} from '@/lib/calculateMatchScore';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Shirt,
  SlidersHorizontal,
  Bookmark,
  Trash2,
  Crown,
  Palette,
  User,
  Ruler,
  Lightbulb,
  Layers,
  Heart,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';

interface ClosetItem extends ClothingItem {
  id: string;
}

type ActiveTab = 'check' | 'outfits' | 'closet' | 'profile';

const PRESET_ITEMS: ClothingItem[] = [
  {
    display_name: 'ハリ感・白オックスフォードシャツ',
    category: 'tops',
    zone: 'upper',
    color_attributes: { undertone: 'cool', brightness: 'high', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'high', surface: 'smooth' },
    silhouette: { fit: 'just', neck_type: 'collar' },
    taste_tags: ['clean', 'classic'],
  },
  {
    display_name: 'オーバーサイズ・リネンシャツ',
    category: 'tops',
    zone: 'upper',
    color_attributes: { undertone: 'warm', brightness: 'mid', saturation: 'low' },
    material: { thickness: 'thin', stiffness: 'soft', surface: 'rough' },
    silhouette: { fit: 'oversized', neck_type: 'collar' },
    taste_tags: ['casual', 'natural'],
  },
  {
    display_name: '黒スラックス（センタープレス）',
    category: 'bottoms',
    zone: 'lower',
    color_attributes: { undertone: 'cool', brightness: 'low', saturation: 'low' },
    material: { thickness: 'mid', stiffness: 'high', surface: 'smooth' },
    silhouette: { fit: 'just' },
    taste_tags: ['clean', 'minimal'],
  },
  {
    display_name: 'とろみ・ネイビーニット',
    category: 'tops',
    zone: 'upper',
    color_attributes: { undertone: 'cool', brightness: 'low', saturation: 'mid' },
    material: { thickness: 'thin', stiffness: 'soft', surface: 'smooth' },
    silhouette: { fit: 'just', neck_type: 'v_neck' },
    taste_tags: ['clean', 'classic'],
  },
  {
    display_name: 'ベージュ・ワイドチノパンツ',
    category: 'bottoms',
    zone: 'lower',
    color_attributes: { undertone: 'warm', brightness: 'mid', saturation: 'low' },
    material: { thickness: 'thick', stiffness: 'mid', surface: 'rough' },
    silhouette: { fit: 'oversized' },
    taste_tags: ['casual', 'natural'],
  },
];

const SEASON_LABELS: Record<
  Season,
  { label: string; sub: string; desc: string; dot: string }
> = {
  spring: {
    label: '春 (Spring)',
    sub: 'イエベ春',
    desc: '黄み・明るく澄んだ色',
    dot: 'bg-amber-300',
  },
  summer: {
    label: '夏 (Summer)',
    sub: 'ブルベ夏',
    desc: '青み・明るくやわらかい色',
    dot: 'bg-sky-300',
  },
  autumn: {
    label: '秋 (Autumn)',
    sub: 'イエベ秋',
    desc: '黄み・深くて落ち着いた色',
    dot: 'bg-orange-700',
  },
  winter: {
    label: '冬 (Winter)',
    sub: 'ブルベ冬',
    desc: '青み・ハッキリ鮮やかな色',
    dot: 'bg-indigo-900',
  },
};

const SKELETAL_LABELS: Record<SkeletalType, { label: string; desc: string }> = {
  straight: { label: 'ストレート', desc: 'ハリ素材・ジャストサイズが得意' },
  wave: { label: 'ウェーブ', desc: '薄手・やわらかい素材が得意' },
  natural: { label: 'ナチュラル', desc: 'ラフ・ゆったりサイズが得意' },
};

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

  // UI状態
  const [activeTab, setActiveTab] = useState<ActiveTab>('check');
  const [todayWeather, setTodayWeather] = useState<WeatherInfo | null>(null);
  const [showAdvancedProfile, setShowAdvancedProfile] = useState(false);

  // テスト対象の服
  const [item, setItem] = useState<ClothingItem>(PRESET_ITEMS[0]);

  // クローゼット
  const [closet, setCloset] = useState<ClosetItem[]>(
    PRESET_ITEMS.map((p, idx) => ({ ...p, id: `init-${idx}` }))
  );
  const [toast, setToast] = useState<string | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [closetFilter, setClosetFilter] = useState<'all' | 'upper' | 'lower'>('all');
  const [favoriteOutfits, setFavoriteOutfits] = useState<string[]>([]);

  // 1. 初回表示時にブラウザ保存データ（LocalStorage）を読み込む
  useEffect(() => {
    try {
      const savedProfile = window.localStorage.getItem('styleos_profile');
      if (savedProfile) {
        const p = JSON.parse(savedProfile);
        if (p.season) setSeason(p.season);
        if (p.season2nd !== undefined) setSeason2nd(p.season2nd);
        if (p.priorityAxis) setPriorityAxis(p.priorityAxis);
        if (p.upperSkeletal) setUpperSkeletal(p.upperSkeletal);
        if (p.lowerSkeletal) setLowerSkeletal(p.lowerSkeletal);
        if (p.skinTexture) setSkinTexture(p.skinTexture);
        if (typeof p.thickness === 'number') setThickness(p.thickness);
        if (typeof p.isAdultFace === 'boolean') setIsAdultFace(p.isAdultFace);
        if (p.faceDetail8) setFaceDetail8(p.faceDetail8);
      }

      const savedCloset = window.localStorage.getItem('styleos_closet');
      if (savedCloset) {
        const c = JSON.parse(savedCloset);
        if (Array.isArray(c) && c.length > 0) setCloset(c);
      }

      const savedFavs = window.localStorage.getItem('styleos_fav_outfits');
      if (savedFavs) {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) setFavoriteOutfits(parsed);
      }
    } catch (e) {
      console.error('LocalStorage load error:', e);
    } finally {
      setTimeout(() => setIsLoaded(true), 0);
    }
  }, []);

  // 2. プロファイル自動保存（LocalStorage）
  useEffect(() => {
    if (!isLoaded) return;
    window.localStorage.setItem(
      'styleos_profile',
      JSON.stringify({
        season,
        season2nd,
        priorityAxis,
        upperSkeletal,
        lowerSkeletal,
        skinTexture,
        thickness,
        isAdultFace,
        faceDetail8,
      })
    );
  }, [
    isLoaded,
    season,
    season2nd,
    priorityAxis,
    upperSkeletal,
    lowerSkeletal,
    skinTexture,
    thickness,
    isAdultFace,
    faceDetail8,
  ]);

  // 3. クローゼット自動保存（LocalStorage）
  useEffect(() => {
    if (!isLoaded) return;
    window.localStorage.setItem('styleos_closet', JSON.stringify(closet));
  }, [isLoaded, closet]);

  // 4. お気に入りコーデ自動保存（LocalStorage）
  useEffect(() => {
    if (!isLoaded) return;
    window.localStorage.setItem('styleos_fav_outfits', JSON.stringify(favoriteOutfits));
  }, [isLoaded, favoriteOutfits]);

  const USER_KEY = 'default_user';

  // 5. Supabase から最新データを読み込む
  useEffect(() => {
    const loadFromSupabase = async () => {
      try {
        const { data: profileRow } = await supabase
          .from('style_profiles')
          .select('profile, favorite_outfits')
          .eq('user_key', USER_KEY)
          .maybeSingle();

        if (profileRow?.profile) {
          const p = profileRow.profile;
          if (p.season) setSeason(p.season);
          if (p.season2nd !== undefined) setSeason2nd(p.season2nd);
          if (p.priorityAxis) setPriorityAxis(p.priorityAxis);
          if (p.upperSkeletal) setUpperSkeletal(p.upperSkeletal);
          if (p.lowerSkeletal) setLowerSkeletal(p.lowerSkeletal);
          if (p.skinTexture) setSkinTexture(p.skinTexture);
          if (typeof p.thickness === 'number') setThickness(p.thickness);
          if (typeof p.isAdultFace === 'boolean') setIsAdultFace(p.isAdultFace);
          if (p.faceDetail8) setFaceDetail8(p.faceDetail8);
        }

        if (Array.isArray(profileRow?.favorite_outfits)) {
          setFavoriteOutfits(profileRow.favorite_outfits);
        }

        const { data: closetRows } = await supabase
          .from('closet_items')
          .select('id, item_data')
          .eq('user_key', USER_KEY)
          .order('created_at', { ascending: false });

        if (closetRows && closetRows.length > 0) {
          setCloset(
            closetRows.map((row) => ({
              ...(row.item_data as ClothingItem),
              id: row.id,
            }))
          );
        }
      } catch (e) {
        console.error('Supabase load error:', e);
      }
    };

    loadFromSupabase();
  }, []);

  // 6. Supabase へ自動保存
  useEffect(() => {
    if (!isLoaded) return;
    supabase
      .from('style_profiles')
      .upsert({
        user_key: USER_KEY,
        profile: {
          season,
          season2nd,
          priorityAxis,
          upperSkeletal,
          lowerSkeletal,
          skinTexture,
          thickness,
          isAdultFace,
          faceDetail8,
        },
        favorite_outfits: favoriteOutfits,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => {
        if (error) console.error('Supabase profile save error:', error);
      });
  }, [
    isLoaded,
    season,
    season2nd,
    priorityAxis,
    upperSkeletal,
    lowerSkeletal,
    skinTexture,
    thickness,
    isAdultFace,
    faceDetail8,
    favoriteOutfits,
  ]);

  const toggleFavoriteOutfit = (outfitId: string) => {
    setFavoriteOutfits((prev) =>
      prev.includes(outfitId)
        ? prev.filter((id) => id !== outfitId)
        : [...prev, outfitId]
    );
  };

  const handleWizardComplete = (res: WizardResult) => {
    setSeason(res.season);
    setSeason2nd(res.season2nd);
    setPriorityAxis(res.priorityAxis);
    setUpperSkeletal(res.upperSkeletal);
    setLowerSkeletal(res.lowerSkeletal);
    setSkinTexture(res.skinTexture);
    setThickness(res.thickness);
    setIsAdultFace(res.isAdultFace);
    setFaceDetail8(res.faceDetail8);
    showToast('診断結果を反映しました！');
    setActiveTab('check');
  };

  const profile: UserStyleProfile = useMemo(
    () => ({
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
          bone_presence: 0,
          center_of_gravity: 'mid',
        },
      },
      face_type: {
        base_4: isAdultFace ? 'elegant' : 'fresh',
        detail_8: faceDetail8,
        generation_score: isAdultFace ? 0.8 : 0.3,
        shape_score: 0.5,
        impact_level:
          faceDetail8.includes('hard') ||
          faceDetail8 === 'active_cute' ||
          faceDetail8 === 'elegant' ||
          faceDetail8 === 'cool'
            ? 'hard'
            : 'soft',
      },
    }),
    [
      season,
      season2nd,
      priorityAxis,
      upperSkeletal,
      lowerSkeletal,
      skinTexture,
      thickness,
      isAdultFace,
      faceDetail8,
    ]
  );

  const result = useMemo(() => calculateMatchScore(profile, item), [profile, item]);

  const rankedCloset = useMemo(() => {
    return closet
      .map((c) => ({ item: c, score: calculateMatchScore(profile, c) }))
      .sort((a, b) => b.score.totalScore - a.score.totalScore);
  }, [closet, profile]);

  const filteredCloset = useMemo(() => {
    if (closetFilter === 'all') return rankedCloset;
    if (closetFilter === 'upper') {
      return rankedCloset.filter(
        (c) => c.item.zone === 'upper' || c.item.zone === 'face_frame'
      );
    }
    return rankedCloset.filter((c) => c.item.zone === 'lower');
  }, [rankedCloset, closetFilter]);

  const recommendedOutfits = useMemo(() => {
    const tops = closet.filter((c) => c.zone === 'upper' || c.zone === 'face_frame');
    const bottoms = closet.filter((c) => c.zone === 'lower');
    const combos: {
      id: string;
      top: ClosetItem;
      bottom: ClosetItem;
      score: number;
      comment: string;
    }[] = [];

    for (const top of tops) {
      for (const bottom of bottoms) {
        const topScore = calculateMatchScore(profile, top).totalScore;
        const bottomScore = calculateMatchScore(profile, bottom).totalScore;
        let comboScore = Math.round(topScore * 0.55 + bottomScore * 0.45);
        let comment = '上下のバランスが取れた好相性な組み合わせです。';

        if (top.silhouette.fit === 'oversized' && bottom.silhouette.fit === 'just') {
          comboScore += 4;
          comment = '上ゆったり×下スッキリの「Yライン」でスタイルアップ効果大！';
        } else if (top.silhouette.fit === 'just' && bottom.silhouette.fit === 'just') {
          comboScore += 3;
          comment = '王道の「Iライン」で清潔感と縦長効果が出せる組み合わせです。';
        } else if (top.silhouette.fit === 'just' && bottom.silhouette.fit === 'oversized') {
          comboScore += 4;
          comment = '上コンパクト×下ワイドの「Aライン」で今っぽく脚長に見えます。';
        }

        const bothClean =
          top.taste_tags.includes('clean') && bottom.taste_tags.includes('clean');
        const bothCasual =
          top.taste_tags.includes('casual') && bottom.taste_tags.includes('casual');
        if (bothClean) {
          comboScore += 2;
        } else if (bothCasual) {
          comboScore += 1;
        }

        combos.push({
          id: `${top.id}-${bottom.id}`,
          top,
          bottom,
          score: Math.min(100, comboScore),
          comment,
        });
      }
    }

    return combos.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [closet, profile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleAddToCloset = async () => {
    const newItem: ClosetItem = {
      ...item,
      id: `item-${Date.now()}`,
    };
    setCloset((prev) => [newItem, ...prev]);
    showToast('クローゼットに保存しました');

    const { error } = await supabase.from('closet_items').insert({
      id: newItem.id,
      user_key: USER_KEY,
      item_data: item,
    });
    if (error) console.error('Supabase insert error:', error);
  };

  const handleRemove = async (id: string) => {
    setCloset((prev) => prev.filter((c) => c.id !== id));

    const { error } = await supabase.from('closet_items').delete().eq('id', id);
    if (error) console.error('Supabase delete error:', error);
  };

  const matchMeta =
    result.totalScore >= 80
      ? {
          badge: 'とても似合う！',
          color: 'text-emerald-700',
          bg: 'bg-emerald-50 border-emerald-200',
          ring: '#059669',
          bar: 'bg-emerald-500',
        }
      : result.totalScore >= 60
      ? {
          badge: 'まずまず相性◎',
          color: 'text-amber-700',
          bg: 'bg-amber-50 border-amber-200',
          ring: '#D97706',
          bar: 'bg-amber-500',
        }
      : {
          badge: '着こなしに工夫が必要',
          color: 'text-rose-700',
          bg: 'bg-rose-50 border-rose-200',
          ring: '#E11D48',
          bar: 'bg-rose-500',
        };

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (result.totalScore / 100) * circumference;

  const navItems: { key: ActiveTab; label: string; icon: typeof Shirt }[] = [
    { key: 'check', label: '服を採点', icon: Shirt },
    { key: 'outfits', label: 'コーデ提案', icon: Layers },
    { key: 'closet', label: 'クローゼット', icon: Crown },
    { key: 'profile', label: '自分のタイプ', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-stone-900 font-sans pb-24 sm:pb-12">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 bg-[#F7F6F2]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-lg leading-none block">
                StyleOS
              </span>
              <span className="text-[10px] text-stone-500 block mt-0.5">
                似合う服が3秒でわかる
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {toast && (
              <span className="fixed top-20 left-1/2 -translate-x-1/2 sm:static sm:translate-x-0 z-50 text-xs font-medium bg-stone-900 text-white px-4 py-2 rounded-full shadow-lg">
                {toast}
              </span>
            )}
            <button
              onClick={() => setIsWizardOpen(true)}
              className="text-xs font-medium px-3.5 py-2 rounded-full bg-stone-900 text-white hover:bg-stone-800 transition flex items-center gap-1.5 shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              30秒で診断
            </button>
          </div>
        </div>

        {/* PC・タブレット用タブバー */}
        <div className="hidden sm:block border-t border-stone-200/60 bg-white/60">
          <div className="max-w-5xl mx-auto px-5 flex gap-2 py-2">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-full text-xs font-medium flex items-center gap-2 transition ${
                    active
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-5 py-6 space-y-6">
        {/* 現在の自分のタイプ表示バー（全タブ共通・迷子防止） */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-stone-200/80 rounded-2xl px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-stone-600">
            <span className="font-semibold text-stone-900">現在のあなた：</span>
            <span className="inline-flex items-center gap-1.5 bg-stone-100 px-2.5 py-1 rounded-full">
              <span className={`w-2 h-2 rounded-full ${SEASON_LABELS[season].dot}`} />
              {SEASON_LABELS[season].sub}
            </span>
            <span className="bg-stone-100 px-2.5 py-1 rounded-full">
              骨格：{SKELETAL_LABELS[upperSkeletal].label}
            </span>
            <span className="bg-stone-100 px-2.5 py-1 rounded-full">
              {isAdultFace ? '大人顔（キレイめ）' : '子供顔（カジュアル）'}
            </span>
          </div>
          {activeTab !== 'profile' && (
            <button
              onClick={() => setActiveTab('profile')}
              className="text-stone-500 hover:text-stone-900 font-medium underline underline-offset-2"
            >
              タイプを変更する
            </button>
          )}
        </div>

        {/* ===== タブ1：服を採点 ===== */}
        {activeTab === 'check' && (
          <div className="space-y-6">
            {/* 採点結果ダッシュボード */}
            <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-5 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-8">
                {/* 左：円形ゲージ */}
                <div className="flex items-center gap-5 shrink-0">
                  <div className="relative w-32 h-32 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke="#E7E5E4"
                        strokeWidth="10"
                      />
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
                        {result.totalScore}
                      </span>
                      <span className="text-[10px] text-stone-400">点 / 100</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span
                      className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${matchMeta.bg} ${matchMeta.color}`}
                    >
                      {matchMeta.badge}
                    </span>
                    <h1 className="text-lg sm:text-xl font-semibold text-stone-900 leading-snug max-w-[240px]">
                      {item.display_name}
                    </h1>
                    <p className="text-xs text-stone-500">
                      {item.zone === 'lower' ? 'ボトムス' : 'トップス'} ・{' '}
                      {item.silhouette.fit === 'just'
                        ? 'ジャストサイズ'
                        : item.silhouette.fit === 'oversized'
                        ? 'ゆったり'
                        : 'タイト'}
                    </p>
                  </div>
                </div>

                {/* 右：3つの評価バー（専門用語を日常語に翻訳） */}
                <div className="flex-1 grid grid-cols-1 gap-4 lg:border-l lg:border-stone-100 lg:pl-8">
                  <ScoreBar
                    icon={<Palette className="w-3.5 h-3.5 text-stone-400" />}
                    label="色（顔色がきれいに見えるか）"
                    value={result.breakdown.color}
                    max={30}
                    barClass={matchMeta.bar}
                  />
                  <ScoreBar
                    icon={<Ruler className="w-3.5 h-3.5 text-stone-400" />}
                    label="形・素材（スタイルが良く見えるか）"
                    value={result.breakdown.skeletal}
                    max={40}
                    barClass={matchMeta.bar}
                  />
                  <ScoreBar
                    icon={<User className="w-3.5 h-3.5 text-stone-400" />}
                    label="雰囲気（顔の印象に合っているか）"
                    value={result.breakdown.faceType}
                    max={30}
                    barClass={matchMeta.bar}
                  />
                </div>
              </div>

              {/* 結論1行アドバイス */}
              <div className="mt-6 rounded-2xl bg-stone-900 text-stone-50 px-5 py-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-amber-300 mb-0.5">
                    ひとことアドバイス
                  </p>
                  <p className="text-sm leading-relaxed text-stone-100">
                    {result.synthesisTip}
                  </p>
                </div>
              </div>

              {/* 理由・注意点 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-5 border-t border-stone-100">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    似合うポイント
                  </h3>
                  {result.reasons.length > 0 ? (
                    <ul className="space-y-1.5">
                      {result.reasons.map((r, i) => (
                        <li
                          key={i}
                          className="text-sm text-stone-700 bg-emerald-50/60 border border-emerald-100 px-3.5 py-2 rounded-xl"
                        >
                          {r}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-stone-400">特筆すべき加点ポイントはありません</p>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    気をつけるポイント
                  </h3>
                  {result.warnings.length > 0 ? (
                    <ul className="space-y-1.5">
                      {result.warnings.map((w, i) => (
                        <li
                          key={i}
                          className="text-sm text-stone-700 bg-rose-50/60 border border-rose-100 px-3.5 py-2 rounded-xl"
                        >
                          {w}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-stone-400">大きなマイナス要素はありません</p>
                  )}
                </div>
              </div>
            </section>

            {/* 服の特徴を入力・選択 */}
            <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-stone-400" />
                  採点したい服を選ぶ・入力する
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  下の例をタップして試すか、自分の服の特徴を選んでスコアを確認できます。
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {PRESET_ITEMS.map((preset) => (
                  <button
                    key={preset.display_name}
                    onClick={() => setItem(preset)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition ${
                      item.display_name === preset.display_name
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {preset.display_name}
                  </button>
                ))}
              </div>

              <div className="space-y-4 text-sm pt-3 border-t border-stone-100">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1.5">
                    服の名前
                  </label>
                  <input
                    type="text"
                    value={item.display_name}
                    onChange={(e) => setItem({ ...item, display_name: e.target.value })}
                    className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">
                      着る場所
                    </label>
                    <select
                      value={item.zone}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          zone: e.target.value as ClothingItem['zone'],
                          category: e.target.value === 'lower' ? 'bottoms' : 'tops',
                        })
                      }
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50"
                    >
                      <option value="upper">上半身（トップス・アウター）</option>
                      <option value="lower">下半身（パンツ・スカート）</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">
                      サイズ感
                    </label>
                    <select
                      value={item.silhouette.fit}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          silhouette: {
                            ...item.silhouette,
                            fit: e.target.value as 'tight' | 'just' | 'oversized',
                          },
                        })
                      }
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50"
                    >
                      <option value="tight">タイト（ぴたっと）</option>
                      <option value="just">ジャスト（ちょうどいい）</option>
                      <option value="oversized">オーバーサイズ（ゆったり）</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">
                      色の印象
                    </label>
                    <select
                      value={item.color_attributes.undertone}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          color_attributes: {
                            ...item.color_attributes,
                            undertone: e.target.value as 'warm' | 'cool' | 'neutral',
                          },
                        })
                      }
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50"
                    >
                      <option value="warm">あたたかい色（黄み・イエベ）</option>
                      <option value="cool">クールな色（青み・ブルベ）</option>
                      <option value="neutral">どちらでもない（白・黒・グレー等）</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">
                      生地のかたさ
                    </label>
                    <select
                      value={item.material.stiffness}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          material: {
                            ...item.material,
                            stiffness: e.target.value as 'soft' | 'mid' | 'high',
                          },
                        })
                      }
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50"
                    >
                      <option value="high">ハリあり・しっかり硬め</option>
                      <option value="mid">普通</option>
                      <option value="soft">柔らかい・てろっとした生地</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-2">
                    服の雰囲気
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setItem({ ...item, taste_tags: ['clean', 'classic'] })}
                      className={`py-2.5 rounded-xl border text-xs font-medium transition ${
                        item.taste_tags.includes('clean')
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50/60 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      キレイめ・シンプル
                    </button>
                    <button
                      onClick={() => setItem({ ...item, taste_tags: ['casual', 'natural'] })}
                      className={`py-2.5 rounded-xl border text-xs font-medium transition ${
                        item.taste_tags.includes('casual')
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50/60 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      カジュアル・ラフ
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleAddToCloset}
                  className="w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <Bookmark className="w-4 h-4" />
                  この服をクローゼットに保存する
                </button>
              </div>
            </section>

            <BuyAdvisor profile={profile} closet={closet} />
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
                クローゼットに登録されているトップスとボトムスから、相性の良い組み合わせを自動で計算しています。
              </p>
            </div>

            <WeatherOutfitCard onWeatherChange={setTodayWeather} />

            {recommendedOutfits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {recommendedOutfits.map((outfit, index) => (
                  <div
                    key={outfit.id}
                    className="rounded-2xl border border-stone-200/70 bg-stone-50/50 p-4 flex flex-col justify-between gap-3 hover:border-stone-400 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            index === 0
                              ? 'bg-stone-900 text-amber-300'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          NO.{index + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-stone-900">
                            {outfit.score}
                            <span className="text-[10px] font-normal text-stone-400 ml-0.5">
                              点
                            </span>
                          </span>
                          <button
                            onClick={() => toggleFavoriteOutfit(outfit.id)}
                            className={`p-1.5 rounded-full border transition ${
                              favoriteOutfits.includes(outfit.id)
                                ? 'bg-rose-50 border-rose-200 text-rose-500'
                                : 'bg-white border-stone-200 text-stone-400 hover:text-rose-500'
                            }`}
                            title="お気に入り保存"
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                favoriteOutfits.includes(outfit.id) ? 'fill-rose-500' : ''
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="bg-white rounded-xl p-2.5 border border-stone-100">
                          <span className="text-[10px] text-stone-400 block">トップス</span>
                          <span className="font-medium text-stone-800">
                            {outfit.top.display_name}
                          </span>
                        </div>
                        <div className="bg-white rounded-xl p-2.5 border border-stone-100">
                          <span className="text-[10px] text-stone-400 block">ボトムス</span>
                          <span className="font-medium text-stone-800">
                            {outfit.bottom.display_name}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed pt-2 border-t border-stone-200/60">
                      {outfit.comment}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 space-y-3">
                <p className="text-sm text-stone-500">
                  トップスとボトムスを1着ずつ以上登録すると、おすすめコーデが表示されます。
                </p>
                <button
                  onClick={() => setActiveTab('check')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-full bg-stone-900 text-white"
                >
                  服を登録しにいく
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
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
                  アイテムをタップすると、詳しい採点結果を見られます。
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-full text-xs">
                {[
                  { id: 'all', label: 'すべて' },
                  { id: 'upper', label: 'トップス' },
                  { id: 'lower', label: 'ボトムス' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setClosetFilter(tab.id as 'all' | 'upper' | 'lower')}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredCloset.map(({ item: saved, score }, index) => (
                <div
                  key={saved.id}
                  onClick={() => {
                    setItem(saved);
                    setActiveTab('check');
                  }}
                  className="group flex items-center justify-between p-4 rounded-2xl border border-stone-100 bg-stone-50/60 hover:bg-white hover:border-stone-300 hover:shadow-sm cursor-pointer transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                        index === 0
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-stone-200/80 text-stone-600'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-stone-900 text-sm truncate">
                        {saved.display_name}
                      </p>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {saved.zone === 'lower' ? 'ボトムス' : 'トップス'} ・{' '}
                        {saved.silhouette.fit === 'just'
                          ? 'ジャスト'
                          : saved.silhouette.fit === 'oversized'
                          ? 'ゆったり'
                          : 'タイト'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-2">
                    <div className="text-right">
                      <span
                        className={`text-lg font-bold ${
                          score.totalScore >= 80
                            ? 'text-emerald-600'
                            : score.totalScore >= 60
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {score.totalScore}
                      </span>
                      <span className="text-[10px] text-stone-400 ml-0.5">点</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(saved.id);
                      }}
                      className="text-stone-400 hover:text-rose-500 p-1.5 transition"
                      title="削除"
                    >
                      <Trash2 className="w-4 h-4" />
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
                setActiveTab('check');
              }}
            />
          </div>
        )}

        {/* ===== タブ4：自分のタイプ設定 ===== */}
        {activeTab === 'profile' && (
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-stone-400" />
                  自分のタイプを設定
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  分からない場合は、右上の「30秒で診断」を使うのがかんたんです。
                </p>
              </div>
            </div>

            {/* かんたんモード：基本の3つ */}
            <div className="space-y-5 text-sm">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">
                  ① 色（肌がきれいに見える色 / パーソナルカラー）
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">
                  ② 形・素材（スタイルが良く見える服 / 骨格）
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['straight', 'wave', 'natural'] as SkeletalType[]).map((type) => (
                    <button
                      key={type}
                      onClick={() => {
                        setUpperSkeletal(type);
                        setLowerSkeletal(type);
                        setSkinTexture(type);
                      }}
                      className={`p-3 rounded-2xl border text-left transition space-y-1 ${
                        upperSkeletal === type
                          ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                          : 'bg-stone-50/60 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <span className="text-xs font-bold block">
                        {SKELETAL_LABELS[type].label}
                      </span>
                      <span
                        className={`text-[10px] block ${
                          upperSkeletal === type ? 'text-stone-300' : 'text-stone-500'
                        }`}
                      >
                        {SKELETAL_LABELS[type].desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">
                  ③ 雰囲気（顔の印象に合うテイスト / 顔タイプ）
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setIsAdultFace(false)}
                    className={`p-3 rounded-2xl border text-left transition space-y-0.5 ${
                      !isAdultFace
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50/60 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <span className="text-xs font-bold block">子供顔（カジュアル）</span>
                    <span
                      className={`text-[10px] block ${
                        !isAdultFace ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      親しみやすい・ラフな服が得意
                    </span>
                  </button>
                  <button
                    onClick={() => setIsAdultFace(true)}
                    className={`p-3 rounded-2xl border text-left transition space-y-0.5 ${
                      isAdultFace
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50/60 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <span className="text-xs font-bold block">大人顔（キレイめ）</span>
                    <span
                      className={`text-[10px] block ${
                        isAdultFace ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      上品・落ち着いた服が得意
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* 詳細カスタマイズ（折りたたみ） */}
            <div className="pt-4 border-t border-stone-100">
              <button
                onClick={() => setShowAdvancedProfile((prev) => !prev)}
                className="w-full flex items-center justify-between py-2 text-xs font-medium text-stone-600 hover:text-stone-900"
              >
                <span>もっと細かく調整する（上級者向け：2ndカラー・上下別骨格など）</span>
                {showAdvancedProfile ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvancedProfile && (
                <div className="space-y-4 pt-4 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-stone-500 mb-1.5">
                        2ndシーズン（任意）
                      </label>
                      <select
                        value={season2nd}
                        onChange={(e) => setSeason2nd(e.target.value as Season | '')}
                        className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                      >
                        <option value="">なし</option>
                        <option value="spring">イエベ春 (Spring)</option>
                        <option value="summer">ブルベ夏 (Summer)</option>
                        <option value="autumn">イエベ秋 (Autumn)</option>
                        <option value="winter">ブルベ冬 (Winter)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-500 mb-1.5">
                        カラーの最重要軸
                      </label>
                      <select
                        value={priorityAxis}
                        onChange={(e) => setPriorityAxis(e.target.value as PriorityAxis)}
                        className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                      >
                        <option value="undertone">ベース重視（イエベ/ブルベ）</option>
                        <option value="brightness">明度重視（明るさ）</option>
                        <option value="saturation">彩度重視（鮮やかさ）</option>
                        <option value="clarity">清濁重視（クリア/くすみ）</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-500 mb-1.5">
                      顔タイプ詳細（8分類）
                    </label>
                    <select
                      value={faceDetail8}
                      onChange={(e) => setFaceDetail8(e.target.value as FaceDetail8)}
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                    >
                      <optgroup label="レディース8タイプ">
                        <option value="cute">キュート（子供×曲線）</option>
                        <option value="active_cute">アクティブキュート（子供×曲線・目力強）</option>
                        <option value="fresh">フレッシュ（子供×直曲ミックス）</option>
                        <option value="cool_casual">クールカジュアル（子供×直線）</option>
                        <option value="feminine">フェミニン（大人×曲線）</option>
                        <option value="soft_elegant">ソフトエレガント（大人×直曲ミックス）</option>
                        <option value="elegant">エレガント（大人×直曲ミックス・目力強）</option>
                        <option value="cool">クール（大人×直線）</option>
                      </optgroup>
                      <optgroup label="メンズ8タイプ">
                        <option value="charming_soft">チャーミングソフト（子供×曲線×ソフト）</option>
                        <option value="charming_hard">チャーミングハード（子供×曲線×ハード）</option>
                        <option value="fresh_soft">フレッシュソフト（子供×直線×ソフト）</option>
                        <option value="fresh_hard">フレッシュハード（子供×直線×ハード）</option>
                        <option value="elegant_soft">エレガントソフト（大人×曲線×ソフト）</option>
                        <option value="elegant_hard">エレガントハード（大人×曲線×ハード）</option>
                        <option value="cool_soft">クールソフト（大人×直線×ソフト）</option>
                        <option value="cool_hard">クールハード（大人×直線×ハード）</option>
                      </optgroup>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-stone-500 mb-1.5">
                        上半身の骨格
                      </label>
                      <select
                        value={upperSkeletal}
                        onChange={(e) => setUpperSkeletal(e.target.value as SkeletalType)}
                        className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                      >
                        <option value="straight">ストレート</option>
                        <option value="wave">ウェーブ</option>
                        <option value="natural">ナチュラル</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-500 mb-1.5">
                        下半身の骨格
                      </label>
                      <select
                        value={lowerSkeletal}
                        onChange={(e) => setLowerSkeletal(e.target.value as SkeletalType)}
                        className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                      >
                        <option value="straight">ストレート</option>
                        <option value="wave">ウェーブ</option>
                        <option value="natural">ナチュラル</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-500 mb-1.5">
                      肌・骨格の質感
                    </label>
                    <select
                      value={skinTexture}
                      onChange={(e) => setSkinTexture(e.target.value as SkeletalType)}
                      className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 text-xs"
                    >
                      <option value="straight">ハリ・弾力あり（ストレート寄り）</option>
                      <option value="wave">柔らかい・薄め（ウェーブ寄り）</option>
                      <option value="natural">骨感・ドライ（ナチュラル寄り）</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-medium text-stone-500">肉感・細身補正</span>
                      <span className="font-semibold text-stone-900">
                        {thickness > 0 ? `+${thickness}` : thickness}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-2}
                      max={2}
                      step={1}
                      value={thickness}
                      onChange={(e) => setThickness(Number(e.target.value))}
                      className="w-full accent-stone-900"
                    />
                    <div className="flex justify-between text-[10px] text-stone-400 mt-1">
                      <span>華奢・細身 (-2)</span>
                      <span>標準 (0)</span>
                      <span>肉感・骨格強 (+2)</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* スマホ用ボトムナビゲーション */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4 h-16">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition ${
                  active ? 'text-stone-900' : 'text-stone-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <DiagnosisWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onComplete={handleWizardComplete}
        initialValues={{
          season,
          season2nd,
          priorityAxis,
          upperSkeletal,
          lowerSkeletal,
          skinTexture,
          thickness,
          isAdultFace,
          faceDetail8,
        }}
      />
    </div>
  );
}

function ScoreBar({
  icon,
  label,
  value,
  max,
  barClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  max: number;
  barClass: string;
}) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="font-medium text-stone-700 flex items-center gap-1.5">
          {icon}
          {label}
        </span>
        <span className="font-semibold text-stone-900">
          {value} <span className="text-stone-400 font-normal">/ {max}</span>
        </span>
      </div>
      <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}
