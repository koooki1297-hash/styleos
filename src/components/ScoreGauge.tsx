'use client';

type ScoreGaugeProps = {
  score: number;
  colorScore: number;     // 0〜30
  skeletalScore: number;  // 0〜40
  faceScore: number;      // 0〜30
  whyItWorks?: string[];
  watchOut?: string[];
};

export default function ScoreGauge({
  score,
  colorScore,
  skeletalScore,
  faceScore,
  whyItWorks = [],
  watchOut = [],
}: ScoreGaugeProps) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const getScoreColor = (s: number) => {
    if (s >= 85) return '#3730a3'; // インディゴ
    if (s >= 65) return '#059669'; // グリーン
    return '#d97706';              // アンバー
  };

  return (
    <div className="style-card p-5 space-y-5">
      {/* 上段：円形ゲージ + 3軸バー */}
      <div className="flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="8"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={getScoreColor(score)}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-3xl font-bold tracking-tight">{score}</span>
            <span className="text-[10px] font-medium text-gray-400">MATCH</span>
          </div>
        </div>

        {/* 3軸プログレスバー（専門用語に日常語を併記） */}
        <div className="flex-1 space-y-3">
          <BarRow label="色（肌なじみ）" value={colorScore} max={30} color="bg-indigo-600" />
          <BarRow label="形・素材（骨格）" value={skeletalScore} max={40} color="bg-emerald-600" />
          <BarRow label="雰囲気（顔タイプ）" value={faceScore} max={30} color="bg-amber-500" />
        </div>
      </div>

      {/* 下段：なぜ似合うのか / 注意点 */}
      {(whyItWorks.length > 0 || watchOut.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
          {whyItWorks.length > 0 && (
            <div className="bg-emerald-50/70 rounded-xl p-3 space-y-1.5">
              <div className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                <span>◎</span> 似合う理由
              </div>
              <ul className="text-xs text-emerald-900 space-y-1">
                {whyItWorks.map((text, i) => (
                  <li key={i}>・{text}</li>
                ))}
              </ul>
            </div>
          )}

          {watchOut.length > 0 && (
            <div className="bg-amber-50/70 rounded-xl p-3 space-y-1.5">
              <div className="text-xs font-bold text-amber-800 flex items-center gap-1">
                <span>△</span> 気をつけるポイント
              </div>
              <ul className="text-xs text-amber-900 space-y-1">
                {watchOut.map((text, i) => (
                  <li key={i}>・{text}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BarRow({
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
  const percent = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-400">
          {value}/{max}
        </span>
      </div>
      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
