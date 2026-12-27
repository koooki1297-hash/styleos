// src/lib/calculateMatchScore.ts

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type SkeletalType = 'straight' | 'wave' | 'natural';
export type PriorityAxis = 'undertone' | 'brightness' | 'saturation' | 'clarity';

// 顔タイプ（メンズ4大分類 / レディース含む詳細8分類の柔軟対応）
export type FaceBaseType = 'charming' | 'fresh' | 'elegant' | 'cool';
export type FaceDetail8 =
  // レディース8タイプ
  | 'cute'
  | 'active_cute'
  | 'fresh'
  | 'cool_casual'
  | 'feminine'
  | 'soft_elegant'
  | 'elegant'
  | 'cool'
  // メンズ8タイプ
  | 'charming_soft'
  | 'charming_hard'
  | 'fresh_soft'
  | 'fresh_hard'
  | 'elegant_soft'
  | 'elegant_hard'
  | 'cool_soft'
  | 'cool_hard';

export interface UserStyleProfile {
  gender_axis?: 'mens' | 'womens' | 'unisex';
  personal_color: {
    base_1st: Season;
    base_2nd?: Season;
    detail_16_1st?: string;
    priority_axis: PriorityAxis;
  };
  skeletal: {
    base_type: SkeletalType;
    sub_type_12?: string;
    parts_override?: {
      upper_body?: SkeletalType;
      lower_body?: SkeletalType;
      skin_texture?: SkeletalType;
    };
    modifiers?: {
      thickness?: number; // -2(華奢・細身) 〜 +2(肉感・骨感強)
      bone_presence?: number;
      center_of_gravity?: 'low' | 'mid' | 'high';
    };
  };
  face_type: {
    base_4: FaceBaseType;
    detail_8?: FaceDetail8;
    generation_score: number; // 0.0(子供) 〜 1.0(大人)
    shape_score: number; // 0.0(曲線) 〜 1.0(直線)
    impact_level: 'soft' | 'hard';
  };
}

export interface ClothingItem {
  display_name: string;
  category: 'tops' | 'bottoms' | 'outerwear' | 'shoes' | 'accessory';
  zone: 'face_frame' | 'upper' | 'lower' | 'foot';
  color_attributes: {
    undertone: 'warm' | 'cool' | 'neutral';
    brightness: 'high' | 'mid' | 'low';
    saturation: 'high' | 'mid' | 'low';
  };
  material: {
    thickness: 'thin' | 'mid' | 'thick';
    stiffness: 'soft' | 'mid' | 'high';
    surface: 'smooth' | 'rough';
  };
  silhouette: {
    fit: 'tight' | 'just' | 'oversized';
    neck_type?: string;
  };
  taste_tags: string[];
}

export interface MatchScoreResult {
  totalScore: number;
  breakdown: {
    color: number; // 30点満点
    skeletal: number; // 40点満点
    faceType: number; // 30点満点
  };
  reasons: string[];
  warnings: string[];
  synthesisTip: string; // 矛盾解決・着こなしの結論1行アドバイス
}

const SEASON_UNDERTONE: Record<Season, 'warm' | 'cool'> = {
  spring: 'warm',
  summer: 'cool',
  autumn: 'warm',
  winter: 'cool',
};

const SEASON_BRIGHTNESS: Record<Season, 'high' | 'low'> = {
  spring: 'high',
  summer: 'high',
  autumn: 'low',
  winter: 'low',
};

/**
 * 矛盾解決アドバイスを生成するヘルパー
 */
function buildSynthesisTip(
  profile: UserStyleProfile,
  item: ClothingItem,
  totalScore: number
): string {
  const isAdult = profile.face_type.generation_score >= 0.5;
  const upperSkeletal =
    profile.skeletal.parts_override?.upper_body ?? profile.skeletal.base_type;
  const lowerSkeletal =
    profile.skeletal.parts_override?.lower_body ?? profile.skeletal.base_type;
  const thickness = profile.skeletal.modifiers?.thickness ?? 0;

  // ケース1：大人顔 × 骨格ナチュラル（テイストとサイズ感の矛盾）
  if (isAdult && upperSkeletal === 'natural') {
    return '大人顔の上品さを活かしつつ、サイズ感だけワンサイズ上げて「ラフな余裕」を作ると骨格ナチュラルと両立できます。';
  }

  // ケース2：子供顔 × 骨格ストレート（カジュアルさとIラインの矛盾）
  if (!isAdult && upperSkeletal === 'straight') {
    return 'シルエットは骨格優先でスッキリIラインを守り、配色や小物でカジュアルな遊び心を足すのが正解です。';
  }

  // ケース3：上下違い（ミックス骨格）
  if (upperSkeletal !== lowerSkeletal) {
    return `上半身(${upperSkeletal})と下半身(${lowerSkeletal})で得意な形が違うため、トップスとボトムスを別軸で選ぶとスタイルアップします。`;
  }

  // ケース4：スレンダー補正（細身ストレート等）
  if (upperSkeletal === 'straight' && thickness <= -1) {
    return '細身ストレート寄りなので、硬すぎる素材よりも程よい柔らかさや軽さのあるハリ素材を選ぶと寂しく見えません。';
  }

  // 通常アドバイス
  if (totalScore >= 85) {
    return `${item.display_name}は3軸すべてと好相性。迷ったらまず手に取りたい「一軍アイテム」です。`;
  }
  if (totalScore >= 65) {
    return '基本の相性は良好です。顔周りの色かサイズ感のどちらか1点を意識するとさらに完成度が上がります。';
  }
  return '単体だと少しチグハグになりやすいアイテム。羽織りや小物で「顔タイプ」か「パーソナルカラー」に寄せると馴染みます。';
}

export function calculateMatchScore(
  profile: UserStyleProfile,
  item: ClothingItem
): MatchScoreResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  // ----------------------------------------
  // 1. パーソナルカラー採点（30点満点）
  // ----------------------------------------
  let colorScore = 18;
  const user1st = profile.personal_color.base_1st;
  const user2nd = profile.personal_color.base_2nd;
  const userUndertone = SEASON_UNDERTONE[user1st];
  const userBrightness = SEASON_BRIGHTNESS[user1st];
  const priority = profile.personal_color.priority_axis;
  const isFaceNear = item.zone === 'face_frame' || item.zone === 'upper';
  const colorWeight = isFaceNear ? 1.0 : 0.6;

  // ベースカラー判定
  if (item.color_attributes.undertone === 'neutral') {
    colorScore += Math.round(6 * colorWeight);
    reasons.push('無彩色・ニュートラルでどのシーズンにも馴染みやすい色味です');
  } else if (item.color_attributes.undertone === userUndertone) {
    colorScore += Math.round(10 * colorWeight);
    reasons.push(
      isFaceNear
        ? `顔周りの色味（${item.color_attributes.undertone}）が1stシーズン（${user1st}）と調和しています`
        : `色味（${item.color_attributes.undertone}）がパーソナルカラーと一致しています`
    );
  } else if (user2nd && item.color_attributes.undertone === SEASON_UNDERTONE[user2nd]) {
    colorScore += Math.round(6 * colorWeight);
    reasons.push(`2ndシーズン（${user2nd}）寄りの色味のため、違和感なく着こなせます`);
  } else {
    const penalty = priority === 'undertone' ? 9 : 4;
    colorScore -= Math.round(penalty * colorWeight);
    warnings.push(
      isFaceNear
        ? `顔周りの色味（${item.color_attributes.undertone}）が本来のベースと逆です`
        : 'ボトムスの色味がベースと異なりますが、顔から離れるため許容範囲です'
    );
  }

  // 明度（明るさ）軸の補正
  if (priority === 'brightness') {
    if (item.color_attributes.brightness === userBrightness) {
      colorScore += 5;
      reasons.push(`最重要軸の「明るさ（${userBrightness}）」にマッチしています`);
    } else if (item.color_attributes.brightness !== 'mid') {
      colorScore -= 4;
      warnings.push('明るさのトーンが理想とややズレています');
    }
  }

  colorScore = Math.max(0, Math.min(30, colorScore));

  // ----------------------------------------
  // 2. 骨格診断採点（40点満点・部位別＆細身補正）
  // ----------------------------------------
  let skeletalScore = 22;
  const targetSkeletal =
    item.zone === 'lower'
      ? profile.skeletal.parts_override?.lower_body ?? profile.skeletal.base_type
      : profile.skeletal.parts_override?.upper_body ?? profile.skeletal.base_type;
  const skinTexture =
    profile.skeletal.parts_override?.skin_texture ?? profile.skeletal.base_type;
  const thickness = profile.skeletal.modifiers?.thickness ?? 0;

  // シルエット（サイズ感）
  if (targetSkeletal === 'straight') {
    if (item.silhouette.fit === 'just') {
      skeletalScore += 10;
      reasons.push('ジャストサイズが骨格ストレートの立体感を美しく引き立てます');
    } else if (item.silhouette.fit === 'oversized') {
      // スレンダーストレート補正：細身ならオーバーサイズの減点を軽減
      const penalty = thickness <= -1 ? 2 : 7;
      skeletalScore -= penalty;
      warnings.push(
        thickness <= -1
          ? 'オーバーサイズはやや着られた印象に注意ですが、細身補正により許容範囲です'
          : 'オーバーサイズは着太りして見えやすい傾向があります'
      );
    }
  } else if (targetSkeletal === 'wave') {
    if (item.silhouette.fit === 'tight' || item.silhouette.fit === 'just') {
      skeletalScore += 9;
      reasons.push('コンパクトなシルエットが骨格ウェーブの華奢なラインに合います');
    } else {
      skeletalScore -= 6;
      warnings.push('ゆったりしすぎると重心下がり・着られ感が出やすいです');
    }
  } else if (targetSkeletal === 'natural') {
    if (item.silhouette.fit === 'oversized') {
      skeletalScore += 10;
      reasons.push('ゆとりのあるサイズ感が骨格ナチュラルの骨感をオシャレにカバーします');
    } else if (item.silhouette.fit === 'tight') {
      skeletalScore -= 7;
      warnings.push('タイトな服はフレーム（骨感）が目立ちやすいです');
    }
  }

  // 素材のハリ感（質感優先）
  if (skinTexture === 'straight' && item.material.stiffness === 'high') {
    skeletalScore += 8;
    reasons.push('ハリのある上質な素材が肌の弾力と好相性です');
  } else if (skinTexture === 'wave' && item.material.stiffness === 'soft') {
    skeletalScore += 8;
    reasons.push('柔らかく落ち感のある素材が肌質になじみます');
  } else if (skinTexture === 'natural' && item.material.surface === 'rough') {
    skeletalScore += 8;
    reasons.push('風合いのあるラフな素材がドライな質感に調和します');
  } else if (skinTexture === 'straight' && item.material.stiffness === 'soft' && thickness >= 0) {
    skeletalScore -= 4;
    warnings.push('生地が柔らかすぎるとボディラインを拾いやすいです');
  }

  skeletalScore = Math.max(0, Math.min(40, skeletalScore));

  // ----------------------------------------
  // 3. 顔タイプ診断採点（30点満点）
  // ----------------------------------------
  let faceScore = 18;
  const isAdult = profile.face_type.generation_score >= 0.5;
  const isCleanItem =
    item.taste_tags.includes('clean') ||
    item.taste_tags.includes('classic') ||
    item.taste_tags.includes('minimal');
  const isCasualItem =
    item.taste_tags.includes('casual') || item.taste_tags.includes('natural');

  if (isAdult && isCleanItem) {
    faceScore += 10;
    reasons.push('大人顔の印象にキレイめ・シンプルなテイストがしっかりマッチしています');
  } else if (!isAdult && isCasualItem) {
    faceScore += 10;
    reasons.push('子供顔の親しみやすさにカジュアルなテイストがよく似合います');
  } else if (isAdult && isCasualItem) {
    faceScore -= 6;
    warnings.push('大人顔にカジュアルが強いと部屋着感・幼さが出やすいので、素材や色で上品さを足すのがおすすめです');
  } else if (!isAdult && isCleanItem) {
    faceScore -= 4;
    warnings.push('子供顔にカッチリしすぎると少し背伸びした印象になりやすいです');
  }

  // ハード／ソフト補正
  if (profile.face_type.impact_level === 'hard' && item.color_attributes.saturation === 'high') {
    faceScore += 2;
    reasons.push('強さのあるパーツ（ハード）にハッキリした発色が映えます');
  } else if (profile.face_type.impact_level === 'soft' && item.color_attributes.saturation === 'low') {
    faceScore += 2;
    reasons.push('柔らかいパーツ（ソフト）に穏やかなトーンが上品に馴染みます');
  }

  faceScore = Math.max(0, Math.min(30, faceScore));

  const totalScore = Math.max(0, Math.min(100, colorScore + skeletalScore + faceScore));
  const synthesisTip = buildSynthesisTip(profile, item, totalScore);

  return {
    totalScore,
    breakdown: {
      color: colorScore,
      skeletal: skeletalScore,
      faceType: faceScore,
    },
    reasons,
    warnings,
    synthesisTip,
  };
}
export type ItemCategory =
  | 'tops'
  | 'bottoms'
  | 'outerwear'
  | 'shoes'
  | 'accessory'; // 靴・小物を追加

export type ItemZone = 'face_frame' | 'upper' | 'lower' | 'foot'; // 足元を追加

export type SeasonTag = 'spring' | 'summer' | 'autumn' | 'winter';
export type SceneTag = 'work' | 'casual' | 'date' | 'relax';

export interface ClothingItem {
  display_name: string;
  category: ItemCategory;
  zone: ItemZone;
  color_attributes: {
    undertone: 'warm' | 'cool' | 'neutral';
    brightness: 'high' | 'mid' | 'low';
    saturation: 'high' | 'mid' | 'low';
  };
  material: {
    thickness: 'thin' | 'mid' | 'thick';
    stiffness: 'soft' | 'mid' | 'high';
    surface: 'smooth' | 'rough';
  };
  silhouette: {
    fit: 'tight' | 'just' | 'oversized';
    neck_type?: string;
  };
  taste_tags: string[];
  // ▼ ここから新規追加（任意項目なので既存データとも互換あり）
  seasons?: SeasonTag[];
  scenes?: SceneTag[];
  image_url?: string; // Step 3の写真保存用
}
