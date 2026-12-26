'use client';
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
} from 'lucide-react';

interface ClosetItem extends ClothingItem {
  id: string;
}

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

const SEASON_LABELS: Record<Season, { label: string; sub: string; dot: string }> = {
  spring: { label: 'Spring', sub: 'イエベ春', dot: 'bg-amber-300' },
  summer: { label: 'Summer', sub: 'ブルベ夏', dot: 'bg-sky-300' },
  autumn: { label: 'Autumn', sub: 'イエベ秋', dot: 'bg-orange-700' },
  winter: { label: 'Winter', sub: 'ブルベ冬', dot: 'bg-indigo-900' },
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

  // テスト対象の服
  const [item, setItem] = useState<ClothingItem>(PRESET_ITEMS[0]);

  // まずは画面内でサクサク遊べるローカル・クローゼット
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
      // 読み込み反映が終わってから保存を有効にする
      setTimeout(() => setIsLoaded(true), 0);
    }
  }, []);

  // 2. 読み込み完了後にプロファイルが変わった時だけ自動保存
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

  // 3. 読み込み完了後にクローゼットが変わった時だけ自動保存
  useEffect(() => {
    if (!isLoaded) return;
    window.localStorage.setItem('styleos_closet', JSON.stringify(closet));
  }, [isLoaded, closet]);

  // 4. お気に入りコーデが変わるたびに自動保存
  useEffect(() => {
    if (!isLoaded) return;
    window.localStorage.setItem('styleos_fav_outfits', JSON.stringify(favoriteOutfits));
  }, [isLoaded, favoriteOutfits]);
  const USER_KEY = 'default_user';

  // 5. 初回表示時に Supabase（クラウド）から最新データを読み込む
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

  // 6. プロファイルやお気に入りが変わるたびに Supabase へ自動保存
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
    showToast('クイック診断の結果を反映しました！');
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

  // 全身コーデ提案（トップス × ボトムス）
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

        // シルエットのメリハリボーナス（Iライン・Xライン・Yライン）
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

        // テイスト統一チェック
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
    showToast('マイ・クローゼットに追加しました');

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


  // スコアに応じたステータス
  const matchMeta =
    result.totalScore >= 80
      ? {
          badge: 'BEST MATCH',
          color: 'text-emerald-700',
          bg: 'bg-emerald-50 border-emerald-200',
          ring: '#059669',
          bar: 'bg-emerald-500',
        }
      : result.totalScore >= 60
      ? {
          badge: 'GOOD MATCH',
          color: 'text-amber-700',
          bg: 'bg-amber-50 border-amber-200',
          ring: '#D97706',
          bar: 'bg-amber-500',
        }
      : {
          badge: 'CAUTION',
          color: 'text-rose-700',
          bg: 'bg-rose-50 border-rose-200',
          ring: '#E11D48',
          bar: 'bg-rose-500',
        };

  // 円形ゲージの計算
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (result.totalScore / 100) * circumference;

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-stone-900 font-sans selection:bg-stone-900 selection:text-white">
      {/* ナビゲーションバー */}
      <header className="sticky top-0 z-20 bg-[#F7F6F2]/80 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-lg leading-none block">
                StyleOS
              </span>
              <span className="text-[10px] tracking-[0.2em] text-stone-400 uppercase block mt-0.5">
                Personal Styling Engine
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {toast && (
              <span className="text-xs font-medium bg-stone-900 text-white px-3.5 py-1.5 rounded-full shadow-md animate-fade-in">
                {toast}
              </span>
            )}
            <span className="hidden sm:inline-flex text-xs font-medium px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-600">
              {SEASON_LABELS[season].sub} × {upperSkeletal}
            </span>
            <button
              onClick={() => setIsWizardOpen(true)}
              className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-stone-900 text-white hover:bg-stone-800 transition flex items-center gap-1.5 shadow-sm"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              クイック診断
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8 space-y-8">
        {/* ヒーロー：採点結果ダッシュボード */}
        <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-6 md:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-8">
            {/* 左：円形スコアゲージ */}
            <div className="flex items-center gap-6 shrink-0">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#E7E5E4"
                    strokeWidth="10"
                  />
                  <circle
                    cx="64"
                    cy="64"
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
                  <span className="text-4xl font-bold tracking-tight text-stone-900">
                    {result.totalScore}
                  </span>
                  <span className="text-[10px] tracking-widest text-stone-400 uppercase">
                    / 100 pts
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <span
                  className={`inline-block text-[10px] font-bold tracking-[0.15em] px-2.5 py-1 rounded-full border ${matchMeta.bg} ${matchMeta.color}`}
                >
                  {matchMeta.badge}
                </span>
                <h1 className="text-xl font-semibold text-stone-900 leading-snug max-w-[220px]">
                  {item.display_name}
                </h1>
                <p className="text-xs text-stone-500">
                  {item.zone === 'lower' ? 'ボトムス' : 'トップス'} ・ {item.silhouette.fit} ・{' '}
                  {item.color_attributes.undertone}
                </p>
              </div>
            </div>

            {/* 右：3軸の内訳バーグラフ */}
            <div className="flex-1 grid grid-cols-1 gap-4 lg:border-l lg:border-stone-100 lg:pl-8">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-stone-600 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-stone-400" />
                    パーソナルカラー相性
                  </span>
                  <span className="font-semibold text-stone-900">
                    {result.breakdown.color}{' '}
                    <span className="text-stone-400 font-normal">/ 30</span>
                  </span>
                </div>
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${matchMeta.bar}`}
                    style={{ width: `${Math.min(100, (result.breakdown.color / 30) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-stone-600 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-stone-400" />
                    骨格・シルエット相性
                  </span>
                  <span className="font-semibold text-stone-900">
                    {result.breakdown.skeletal}{' '}
                    <span className="text-stone-400 font-normal">/ 40</span>
                  </span>
                </div>
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${matchMeta.bar}`}
                    style={{
                      width: `${Math.min(100, (result.breakdown.skeletal / 40) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-stone-600 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-stone-400" />
                    顔タイプ・テイスト相性
                  </span>
                  <span className="font-semibold text-stone-900">
                    {result.breakdown.faceType}{' '}
                    <span className="text-stone-400 font-normal">/ 30</span>
                  </span>
                </div>
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${matchMeta.bar}`}
                    style={{
                      width: `${Math.min(100, (result.breakdown.faceType / 30) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 結論1行アドバイス（矛盾解決・着こなしヒント） */}
          <div className="mt-6 rounded-2xl bg-stone-900 text-stone-50 px-5 py-4 flex items-start gap-3.5 shadow-sm">
            <div className="w-8 h-8 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <Lightbulb className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-stone-400 mb-1">
                Stylist&apos;s Advice（結論）
              </p>
              <p className="text-sm leading-relaxed text-stone-100">{result.synthesisTip}</p>
            </div>
          </div>

          {/* 診断理由・注意点 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8 pt-6 border-t border-stone-100">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider uppercase text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Why it works（似合う理由）
              </h3>
              {result.reasons.length > 0 ? (
                <ul className="space-y-1.5">
                  {result.reasons.map((r, i) => (
                    <li
                      key={i}
                      className="text-sm text-stone-700 bg-emerald-50/50 border border-emerald-100 px-3.5 py-2 rounded-xl"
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
              <h3 className="text-xs font-semibold tracking-wider uppercase text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Watch out（注意点）
              </h3>
              {result.warnings.length > 0 ? (
                <ul className="space-y-1.5">
                  {result.warnings.map((w, i) => (
                    <li
                      key={i}
                      className="text-sm text-stone-700 bg-rose-50/50 border border-rose-100 px-3.5 py-2 rounded-xl"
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

        {/* 設定エリア（左右2カラム） */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 左：あなたのプロファイル */}
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-stone-400" />
                My Profile
              </h2>
              <span className="text-[11px] text-stone-400">診断タイプ</span>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-2">
                  パーソナルカラー（1st）
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['spring', 'summer', 'autumn', 'winter'] as Season[]).map((s) => (
                    <button
                      key={s}
                      onClick={() => setSeason(s)}
                      className={`py-2.5 px-2 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                        season === s
                          ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                          : 'bg-stone-50/60 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${SEASON_LABELS[s].dot}`} />
                      <span className="text-xs font-medium">{SEASON_LABELS[s].label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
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
                    className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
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
                    className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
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
                  className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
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

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-2">
                  顔タイプ（世代感）
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setIsAdultFace(false)}
                    className={`py-2.5 rounded-xl border text-xs font-medium transition ${
                      !isAdultFace
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50/60 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    子供顔（カジュアル）
                  </button>
                  <button
                    onClick={() => setIsAdultFace(true)}
                    className={`py-2.5 rounded-xl border text-xs font-medium transition ${
                      isAdultFace
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50/60 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    大人顔（キレイめ）
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 右：アイテムテスト */}
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                <Shirt className="w-4 h-4 text-stone-400" />
                Item Check
              </h2>
              <span className="text-[11px] text-stone-400">採点したい服</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_ITEMS.map((preset) => (
                <button
                  key={preset.display_name}
                  onClick={() => setItem(preset)}
                  className={`text-[11px] px-3 py-1.5 rounded-full border transition ${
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
                <label className="block text-xs font-medium text-stone-500 mb-1.5">
                  アイテム名
                </label>
                <input
                  type="text"
                  value={item.display_name}
                  onChange={(e) => setItem({ ...item, display_name: e.target.value })}
                  className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50/50 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1.5">
                    着用ゾーン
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
                    <option value="upper">上半身・顔周り</option>
                    <option value="lower">下半身（ボトムス）</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1.5">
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
                    <option value="tight">タイト</option>
                    <option value="just">ジャスト</option>
                    <option value="oversized">オーバーサイズ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1.5">
                    色味（ベース）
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
                    <option value="warm">イエベ（黄み）</option>
                    <option value="cool">ブルベ（青み）</option>
                    <option value="neutral">ニュートラル</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1.5">
                    生地のハリ感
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
                    <option value="high">ハリあり・硬め</option>
                    <option value="mid">普通</option>
                    <option value="soft">柔らかい・とろみ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-2">
                  テイスト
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
                className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition shadow-sm"
              >
                <Bookmark className="w-4 h-4" />
                マイ・クローゼットに追加
              </button>
            </div>
          </section>
        </div>

        {/* 全身コーデ提案 TOP 3 */}
        {recommendedOutfits.length > 0 && (
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500" />
                Best Outfit Combinations
              </h2>
              <span className="text-xs text-stone-400">今日の最強コーデ TOP 3</span>
            </div>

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
                        <span className="text-[10px] text-stone-400 block">TOPS</span>
                        <span className="font-medium text-stone-800">
                          {outfit.top.display_name}
                        </span>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-stone-100">
                        <span className="text-[10px] text-stone-400 block">BOTTOMS</span>
                        <span className="font-medium text-stone-800">
                          {outfit.bottom.display_name}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-stone-500 leading-relaxed pt-2 border-t border-stone-200/60">
                    {outfit.comment}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* マイ・クローゼットランキング */}
        <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-stone-900 flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-500" />
              My Closet Ranking
            </h2>

            {/* フィルターボタン */}
            <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-full text-xs">
              {[
                { id: 'all', label: 'すべて' },
                { id: 'upper', label: 'トップス・顔周り' },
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
                onClick={() => setItem(saved)}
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
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      {saved.zone === 'lower' ? 'ボトムス' : 'トップス'} ・ {saved.silhouette.fit}{' '}
                      ・ {saved.color_attributes.undertone}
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
                    className="text-stone-300 hover:text-rose-500 p-1 opacity-0 group-hover:opacity-100 transition"
                    title="削除"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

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
