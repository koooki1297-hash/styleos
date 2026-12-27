'use client';

import { useMemo } from 'react';
import { BarChart3, Recycle, Crown, Sparkles } from 'lucide-react';
import {
  summarizeCloset,
  groupByRoleForDeclutter,
  type ScoredClosetItem,
} from '@/lib/closetAnalytics';

export default function ClosetInsights({
  items,
  onSelectItem,
}: {
  items: ScoredClosetItem[];
  onSelectItem: (item: ScoredClosetItem['item']) => void;
}) {
  const summary = useMemo(() => summarizeCloset(items), [items]);
  const roleGroups = useMemo(() => groupByRoleForDeclutter(items), [items]);

  const maxSeason = Math.max(1, ...summary.seasons.map((s) => s.count));
  const maxScene = Math.max(1, ...summary.scenes.map((s) => s.count));
  const maxCat = Math.max(1, ...summary.categories.map((c) => c.count));

  const declutterTotal = roleGroups.reduce(
    (acc, g) => acc + g.declutterCandidates.length,
    0
  );

  return (
    <div className="space-y-6">
      {/* 1. ワードローブの役割可視化グラフ */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="font-semibold text-stone-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            ワードローブのバランス（役割の可視化）
          </h3>
          <p className="text-xs text-stone-500 mt-1">
            季節・シーン・カテゴリごとの偏りが一目で分かります。少ないところが買い足し候補です。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          {/* 季節 */}
          <div className="space-y-2.5">
            <p className="font-bold text-stone-700">季節（シーズン）</p>
            {summary.seasons.map((s) => (
              <MiniBar key={s.key} label={s.label} count={s.count} max={maxSeason} color="bg-sky-500" />
            ))}
          </div>

          {/* シーン */}
          <div className="space-y-2.5">
            <p className="font-bold text-stone-700">シーン（出番）</p>
            {summary.scenes.map((s) => (
              <MiniBar key={s.key} label={s.label} count={s.count} max={maxScene} color="bg-indigo-500" />
            ))}
          </div>

          {/* カテゴリ */}
          <div className="space-y-2.5">
            <p className="font-bold text-stone-700">カテゴリ（種類）</p>
            {summary.categories.map((c) => (
              <MiniBar key={c.key} label={c.label} count={c.count} max={maxCat} color="bg-emerald-500" />
            ))}
          </div>
        </div>
      </div>

      {/* 2. 断捨離・買い替え提案（同じ役割の比較） */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.02)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-stone-900 flex items-center gap-2">
              <Recycle className="w-4 h-4 text-amber-600" />
              役割ごとのベスト &amp; 断捨離・見直し候補
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              同じ役割（例：トップス×キレイめ）が複数ある場合、一番似合う1着を「ベスト」、スコアが低いものを「見直し候補」として表示します。
            </p>
          </div>
          {declutterTotal > 0 && (
            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              見直し候補：{declutterTotal}着
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roleGroups.map((group) => (
            <div
              key={group.roleKey}
              className="rounded-2xl border border-stone-200/70 bg-stone-50/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-800">{group.label}</span>
                <span className="text-[11px] text-stone-400">{group.items.length}点</span>
              </div>

              {/* ベストアイテム */}
              <button
                onClick={() => onSelectItem(group.best.item)}
                className="w-full text-left bg-white rounded-xl p-3 border border-emerald-200/80 hover:border-emerald-400 transition flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1">
                    <Crown className="w-3 h-3" /> この役割のベスト
                  </span>
                  <p className="text-xs font-medium text-stone-900 truncate mt-0.5">
                    {group.best.item.display_name}
                  </p>
                </div>
                <span className="text-sm font-bold text-emerald-600 shrink-0">
                  {group.best.totalScore}点
                </span>
              </button>

              {/* 断捨離・見直し候補 */}
              {group.declutterCandidates.length > 0 ? (
                <div className="space-y-1.5">
                  {group.declutterCandidates.map((cand) => (
                    <button
                      key={cand.item.id}
                      onClick={() => onSelectItem(cand.item)}
                      className="w-full text-left bg-rose-50/60 rounded-xl p-2.5 border border-rose-100 hover:border-rose-300 transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-rose-700">
                          断捨離・出品候補
                        </span>
                        <p className="text-xs text-stone-800 truncate">
                          {cand.item.display_name}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-rose-600 shrink-0">
                        {cand.totalScore}点
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-stone-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  重複や低スコアの見直し候補はありません
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MiniBar({
  label,
  count,
  max,
  color,
}: {
  label: string;
  count: number;
  max: number;
  color: string;
}) {
  const pct = Math.round((count / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="text-stone-700 font-medium">{label}</span>
        <span className="text-stone-400">{count}点</span>
      </div>
      <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${count === 0 ? 0 : Math.max(8, pct)}%` }}
        />
      </div>
    </div>
  );
}
