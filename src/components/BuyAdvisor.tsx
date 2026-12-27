'use client';

import { useState, useMemo } from 'react';
import {
  Camera,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShoppingBag,
  X,
} from 'lucide-react';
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
  onSaveToCloset,
}: {
  profile: UserStyleProfile;
  closet: ClosetItemWithId[];
  onSaveToCloset?: (item: ClothingItem, file: File | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyzedItem, setAnalyzedItem] = useState<(ClothingItem & { summary?: string }) | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setError(null);
  };

  const clearImage = () => {
    setFile(null);
    setPreviewUrl(null);
  };

  const fileToBase64 = (target: File): Promise<{ base64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const [meta, base64] = result.split(',');
        const mimeMatch = meta?.match(/data:(.*);base64/);
        resolve({ base64: base64 || '', mimeType: mimeMatch?.[1] || target.type || 'image/jpeg' });
      };
      reader.onerror = reject;
      reader.readAsDataURL(target);
    });

  const handleAnalyze = async () => {
    if (!query.trim() && !file) {
      setError('商品名を入力するか、服の写真をアップロードしてください。');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      let imageBase64: string | undefined;
      let mimeType: string | undefined;
      if (file) {
        const encoded = await fileToBase64(file);
        imageBase64 = encoded.base64;
        mimeType = encoded.mimeType;
      }

      const res = await fetch('/api/analyze-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: query.trim(), imageBase64, mimeType }),
      });

      const data = await res.json();
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'AI解析に失敗しました');
      }

      setAnalyzedItem({
        ...data.item,
        image_url: previewUrl ?? undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const evaluation = useMemo(() => {
    if (!analyzedItem) return null;
    const scoreResult = calculateMatchScore(profile, analyzedItem);

    const isClean = analyzedItem.taste_tags?.includes('clean');
    const similarItems = closet.filter(
      (c) => c.category === analyzedItem.category && c.taste_tags?.includes('clean') === isClean
    );

    const verdict =
      scoreResult.totalScore >= 80 && similarItems.length === 0
        ? {
            label: '買いです！',
            badge: 'bg-emerald-600 text-white',
            desc: 'あなたのタイプにとても合い、手持ちと役割も被っていません。',
          }
        : scoreResult.totalScore >= 75
        ? {
            label: '前向きに検討◎',
            badge: 'bg-indigo-600 text-white',
            desc: '似合い度は高めです。手持ちの似たアイテムと入れ替えも検討してみてください。',
          }
        : scoreResult.totalScore >= 60
        ? {
            label: '工夫すればアリ',
            badge: 'bg-amber-500 text-white',
            desc: '悪くないですが、他のアイテムで補うのがおすすめです。',
          }
        : {
            label: '見送り推奨',
            badge: 'bg-rose-600 text-white',
            desc: 'あなたの強みを活かしにくい可能性があります。',
          };

    return { scoreResult, similarItems, verdict };
  }, [analyzedItem, profile, closet]);

  return (
    <section className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-stone-900 text-base sm:text-lg flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-indigo-600" />
            AIで服を診断（「買うべきか？」を即判定）
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            服の写真やスクショをアップするだけで、AIが色・素材・形・テイストを自動判定します。
          </p>
        </div>
      </div>

      {/* 目立つ大型アップロードエリア */}
      {!previewUrl ? (
        <label className="cursor-pointer flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/80 transition py-7 px-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Camera className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-900">タップして写真・スクショを選ぶ</p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              カメラ撮影・ネットショップのスクショもOK
            </p>
          </div>
          <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </label>
      ) : (
        <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-50 flex items-center gap-4 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="アップロード画像"
            className="w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-xl shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-stone-900">写真をセットしました</p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              商品名やメモがあれば下に入力して、「AIで判定する」を押してください。
            </p>
          </div>
          <button
            onClick={clearImage}
            className="p-1.5 rounded-full bg-white border border-stone-200 text-stone-500 hover:text-stone-900"
            title="画像をクリア"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 商品名入力 ＋ 判定ボタン */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="商品名や特徴（例：ネイビー とろみシャツ / 黒 ローファー）"
          className="flex-1 rounded-xl border border-stone-200 px-3.5 py-3 text-sm bg-stone-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold shrink-0 transition"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              AI解析中...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-amber-300" />
              AIで判定する
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {/* 判定結果 */}
      {evaluation && analyzedItem && (
        <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${evaluation.verdict.badge}`}>
                {evaluation.verdict.label}
              </span>
              <h3 className="text-base font-bold text-stone-900 mt-1">
                {analyzedItem.display_name}
              </h3>
              <p className="text-xs text-stone-600">{evaluation.verdict.desc}</p>
              {analyzedItem.summary && (
                <p className="text-xs text-indigo-800 bg-indigo-50/80 border border-indigo-100 rounded-lg px-2.5 py-1.5 mt-2">
                  AIメモ：{analyzedItem.summary}
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="text-4xl font-bold text-stone-900">
                {evaluation.scoreResult.totalScore}
              </span>
              <span className="text-xs text-stone-400 ml-0.5">点</span>
            </div>
          </div>

          {evaluation.similarItems.length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 p-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  手持ちに似た役割のアイテムが {evaluation.similarItems.length}点 あります
                </p>
                <p className="mt-0.5 text-amber-800">
                  例：{evaluation.similarItems.slice(0, 2).map((s) => s.display_name).join(' / ')}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 p-3 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>手持ちと役割が被っていない、新しい戦力になりそうです！</span>
            </div>
          )}

          {onSaveToCloset && (
            <button
              onClick={() => onSaveToCloset(analyzedItem, file)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              このアイテムをマイクローゼットに登録する
            </button>
          )}
        </div>
      )}
    </section>
  );
}
