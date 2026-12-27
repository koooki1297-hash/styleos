import type { ClothingItem, SeasonTag, SceneTag } from './calculateMatchScore';

export interface ScoredClosetItem {
  item: ClothingItem & { id: string };
  totalScore: number;
}

export interface RoleGroup {
  roleKey: string;
  label: string;
  best: ScoredClosetItem;
  declutterCandidates: ScoredClosetItem[]; // 同じ役割でスコアが低い服
  items: ScoredClosetItem[];
}

const SEASON_LABELS: Record<SeasonTag, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

const SCENE_LABELS: Record<SceneTag, string> = {
  work: '仕事・キレイめ',
  casual: '休日・カジュアル',
  date: 'デート・お出かけ',
  relax: 'リラックス',
};

const CATEGORY_LABELS: Record<ClothingItem['category'], string> = {
  tops: 'トップス',
  bottoms: 'ボトムス',
  outerwear: 'アウター',
  shoes: '靴',
  accessory: '小物・バッグ',
};

/** 季節・シーン・カテゴリごとの所持数を集計 */
export function summarizeCloset(items: ScoredClosetItem[]) {
  const bySeason: Record<SeasonTag, number> = {
    spring: 0,
    summer: 0,
    autumn: 0,
    winter: 0,
  };
  const byScene: Record<SceneTag, number> = {
    work: 0,
    casual: 0,
    date: 0,
    relax: 0,
  };
  const byCategory: Record<ClothingItem['category'], number> = {
    tops: 0,
    bottoms: 0,
    outerwear: 0,
    shoes: 0,
    accessory: 0,
  };

  for (const { item } of items) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;

    const seasons = item.seasons && item.seasons.length > 0 ? item.seasons : inferSeasons(item);
    seasons.forEach((s) => {
      bySeason[s] += 1;
    });

    const scenes = item.scenes && item.scenes.length > 0 ? item.scenes : inferScenes(item);
    scenes.forEach((sc) => {
      byScene[sc] += 1;
    });
  }

  return {
    seasons: (Object.keys(bySeason) as SeasonTag[]).map((k) => ({
      key: k,
      label: SEASON_LABELS[k],
      count: bySeason[k],
    })),
    scenes: (Object.keys(byScene) as SceneTag[]).map((k) => ({
      key: k,
      label: SCENE_LABELS[k],
      count: byScene[k],
    })),
    categories: (Object.keys(byCategory) as ClothingItem['category'][]).map((k) => ({
      key: k,
      label: CATEGORY_LABELS[k],
      count: byCategory[k],
    })),
  };
}

/** 同じ役割（カテゴリ × 主なテイスト）でグループ化し、ベストと断捨離候補を判定 */
export function groupByRoleForDeclutter(items: ScoredClosetItem[]): RoleGroup[] {
  const groups = new Map<string, ScoredClosetItem[]>();

  for (const entry of items) {
    const taste = entry.item.taste_tags.includes('clean') ? 'clean' : 'casual';
    const roleKey = `${entry.item.category}__${taste}`;
    const list = groups.get(roleKey) ?? [];
    list.push(entry);
    groups.set(roleKey, list);
  }

  const result: RoleGroup[] = [];

  for (const [roleKey, list] of groups.entries()) {
    const sorted = [...list].sort((a, b) => b.totalScore - a.totalScore);
    const [cat, taste] = roleKey.split('__') as [ClothingItem['category'], string];
    const tasteLabel = taste === 'clean' ? 'キレイめ' : 'カジュアル';

    result.push({
      roleKey,
      label: `${CATEGORY_LABELS[cat]} × ${tasteLabel}`,
      best: sorted[0],
      // 2着以上あり、かつベストより10点以上低いか65点未満のものを断捨離・見直し候補に
      declutterCandidates:
        sorted.length >= 2
          ? sorted.slice(1).filter((x) => sorted[0].totalScore - x.totalScore >= 10 || x.totalScore < 65)
          : [],
      items: sorted,
    });
  }

  return result.sort((a, b) => b.items.length - a.items.length);
}

/** seasons未設定の既存アイテム向けに生地の厚みから自動推定 */
function inferSeasons(item: ClothingItem): SeasonTag[] {
  if (item.material.thickness === 'thin') return ['spring', 'summer'];
  if (item.material.thickness === 'thick') return ['autumn', 'winter'];
  return ['spring', 'autumn'];
}

/** scenes未設定の既存アイテム向けにテイストから自動推定 */
function inferScenes(item: ClothingItem): SceneTag[] {
  if (item.taste_tags.includes('clean')) return ['work', 'date'];
  return ['casual', 'relax'];
}
