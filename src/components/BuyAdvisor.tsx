'use client';

import { useState, useMemo } from 'react';
import { ShoppingBag, Sparkles, CheckCircle2, AlertTriangle, ImagePlus } from 'lucide-react';
import {
  calculateMatchScore,
  type ClothingItem,
  type UserStyleProfile,
} from '@/lib/calculateMatchScore';

interface ClosetItemWithId extends ClothingItem {
  id: string;
}

export default function BuyAdvisor({
  profile,
  closet,
}: {
  profile: UserStyleProfile;
  closet: ClosetItemWithId[];
}) {
  const [query, setQuery] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzedItem, setAnalyzedItem] = useState<ClothingItem | null>(null);

  // 商品名のキーワードから服の属性を簡易自動推定（API連携前の即戦力ロジック）
  const estimateFromText = (text: string): ClothingItem => {
    const t = text.toLowerCase();
    const isBottom = /パンツ|スラックス|チノ|デニム|スカート|ボトム/.test(t);
    const isShoes = /靴|スニーカー|ローファー|ブーツ|パンプス|サンダル/.test(t);
    const isAccessory = /バッグ|カバン|時計|メガネ|帽子|マフラー|アクセ/.test(t);

    const category: ClothingItem['category'] = isShoes
      ? 'shoes'
      : isAccessory
      ? 'accessory'
      : isBottom
      ? 'bottoms'
      : 'tops';

    const zone: ClothingItem['zone'] = isShoes
      ? 'foot'
      : isBottom
      ? 'lower'
      : 'upper';

    const isWarm = /ベージュ|ブラウン|キャメル|カーキ|オレンジ|マスタード|イエロー|茶|黄/.test(t);
    const isCool = /ブルー|ネイビー|青|紺|ラベンダー|グレー|シルバー|ローズ|水色/.test(t);
    const undertone = isWarm ? 'warm' : isCool ? 'cool' : 'neutral';

    const isOversized = /オーバー|ワイド|ゆったり|ビッグ|ゆる|ドロップ/.test(t);
    const isTight = /タイト|細身|スリム|スキニー/.test(t);
    const fit = isOversized ? 'oversized' : isTight ? 'tight' : 'just';

    const isSoft = /とろみ|リネン|ニット|シフォン|柔らか|ドレープ|スウェット/.test(t);
    const isHigh = /ハリ|オックス|シャツ|スラックス|レザー|硬め|ウール|ジャケット/.test(t);
    const stiffness = isHigh ? 'high' : isSoft ? 'soft' : 'mid';

    const isCasual = /パーカー|スウェット|デニム|ワイド|チノ|スニーカー|tシャツ|カーゴ|カジュアル/.test(t);
    const taste_tags = isCasual ? ['casual', 'natural'] : ['clean', 'classic'];

    return {
      display_name: text.trim() || '検討中のアイテム',
      category,
      zone,
      color_attributes: { undertone, brightness: 'mid', saturation: 'low' },
      material: { thickness: 'mid', stiffness, surface: isSoft ? 'rough' : 'smooth' },
      silhouette: { fit },
      taste_tags,
      image_url: previewUrl ?? undefined,
    };
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    if (!query.trim()) {
      setQuery(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleAnalyze = () => {
    if (!query.trim() && !previewUrl) return;
    const estimated = estimateFromText(query || '検討中のアイテム');
    setAnalyzedItem(estimated);
  };

  const evaluation = useMemo(() => {
    if (!analyzedItem) return null;
    const scoreResult = calculateMatchScore(profile, analyzedItem);

    // クローゼット内の「同じ役割（カテゴリ × テイスト）」の重複チェック
    const isClean = analyzedItem.taste_tags.includes('clean');
    const similarItems = closet.filter((c) => {
      const sameCat = c.category === analyzedItem.category;
      const sameTaste = c.taste_tags.includes('clean') === isClean;
      return sameCat && sameTaste;
    });

    const verdict =
      scoreResult.totalScore >= 80 && similarItems.length === 0
        ? { label: '買いです！', badge: 'bg-emerald-600 text-white', desc: 'あなたのタイプにとても合い、手持ちと役割も被っていません。' }
        : scoreResult.totalScore >= 75
        ? { label: '前向きに検討◎', badge: 'bg-indigo-600 text-white', desc: '似合い度は高めです。手持ちの似たアイテムと入れ替えも検討してみてください。' }
        : scoreResult.totalScore >= 60
        ? { label: '工夫すればアリ', badge: 'bg-amber-500 text-white', desc: '悪くないですが、他のアイテムで補うのがおすすめです。' }
        : { label: '見送り推奨', badge: 'bg-rose-600 text-white', desc: 'あなたの強みを活かしにくい可能性があります。' };

    return { scoreResult, similarItems, verdict };
  }, [analyzedItem, profile, closet]);

  return (
    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="font-semibold text-stone-900 flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-indigo-600" />
          買い物相談（「これ買うべき？」判定）
        </h3>
        <p className="text-xs text-stone-500 mt-1">
          商品名（例：「ネイビー とろみシャツ」「ベージュ ワイドパンツ」）やスクショを入れると、似合い度と手持ちとの重複をチェックします。
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="例：黒 スラックス / オーバーサイズ リネンシャツ"
          className="flex-1 rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm bg-stone-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />

        <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-medium text-stone-700 shrink-0 transition">
          <ImagePlus className="w-4 h-4" />
          写真を選ぶ
          <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
        </label>

        <button
          onClick={handleAnalyze}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium shrink-0 transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          判定する
        </button>
      </div>

      {previewUrl && (
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-stone-50 border border-stone-200/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="プレビュー" className="w-16 h-16 object-cover rounded-xl" />
          <p className="text-xs text-stone-600">写真をセットしました。「判定する」を押してください。</p>
        </div>
      )}

      {evaluation && analyzedItem && (
        <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${evaluation.verdict.badge}`}>
                {evaluation.verdict.label}
              </span>
              <p className="text-sm font-semibold text-stone-900 mt-1">{analyzedItem.display_name}</p>
              <p className="text-xs text-stone-600">{evaluation.verdict.desc}</p>
            </div>
            <div className="text-right">
              <span className="text-3xl font-bold text-stone-900">
                {evaluation.scoreResult.totalScore}
              </span>
              <span className="text-xs text-stone-400 ml-0.5">点</span>
            </div>
          </div>

          {evaluation.similarItems.length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 p-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">手持ちに似た役割の服が {evaluation.similarItems.length}着 あります</p>
                <p className="mt-0.5 text-amber-800">
                  例：{evaluation.similarItems.slice(0, 2).map((s) => s.display_name).join(' / ')}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 p-3 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>手持ちのクローゼットと役割が被っていない、新しい戦力になりそうです！</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
