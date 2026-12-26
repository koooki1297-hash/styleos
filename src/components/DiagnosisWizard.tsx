'use client';

import { useState } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Check,
  Palette,
  Ruler,
  User,
} from 'lucide-react';
import type {
  Season,
  SkeletalType,
  PriorityAxis,
  FaceDetail8,
} from '@/lib/calculateMatchScore';

export interface WizardResult {
  season: Season;
  season2nd: Season | '';
  priorityAxis: PriorityAxis;
  upperSkeletal: SkeletalType;
  lowerSkeletal: SkeletalType;
  skinTexture: SkeletalType;
  thickness: number;
  isAdultFace: boolean;
  faceDetail8: FaceDetail8;
}

interface DiagnosisWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: WizardResult) => void;
  initialValues: WizardResult;
}

export default function DiagnosisWizard({
  isOpen,
  onClose,
  onComplete,
  initialValues,
}: DiagnosisWizardProps) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<WizardResult>(initialValues);

  if (!isOpen) return null;

  const update = <K extends keyof WizardResult>(key: K, value: WizardResult[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleFinish = () => {
    onComplete(form);
    setStep(1);
    onClose();
  };

  const totalSteps = 4;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* ヘッダー & 進捗バー */}
        <div className="px-6 pt-6 pb-4 border-b border-stone-100">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-stone-900 text-amber-300 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <span className="font-semibold text-sm text-stone-900">
                StyleOS クイック診断
              </span>
            </div>
            <button
              onClick={onClose}
              className="text-stone-400 hover:text-stone-700 p-1 rounded-full transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  s <= step ? 'bg-stone-900' : 'bg-stone-200'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-stone-400 mt-2">
            STEP {step} / {totalSteps}
          </p>
        </div>

        {/* ボディ */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* STEP 1: パーソナルカラー */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                  <Palette className="w-5 h-5 text-stone-400" />
                  パーソナルカラーを選ぶ
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  よく褒められる色や、顔が明るく見えるベースを選んでください[span_4](start_span)[span_4](end_span)。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'spring', label: 'イエベ春 (Spring)', desc: '黄み・明るい・澄んだ色', dot: 'bg-amber-300' },
                  { id: 'summer', label: 'ブルベ夏 (Summer)', desc: '青み・明るい・柔らかい色', dot: 'bg-sky-300' },
                  { id: 'autumn', label: 'イエベ秋 (Autumn)', desc: '黄み・深い・落ち着いた色', dot: 'bg-orange-700' },
                  { id: 'winter', label: 'ブルベ冬 (Winter)', desc: '青み・鮮やか・コントラスト', dot: 'bg-indigo-900' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => update('season', opt.id as Season)}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      form.season === opt.id
                        ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                        : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`w-3 h-3 rounded-full ${opt.dot}`} />
                      <span className="text-xs font-semibold">{opt.label}</span>
                    </div>
                    <p
                      className={`text-[11px] ${
                        form.season === opt.id ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-stone-100 space-y-2">
                <label className="block text-xs font-medium text-stone-600">
                  一番大事にしたい「色の軸」は？[span_5](start_span)[span_5](end_span)
                </label>
                <select
                  value={form.priorityAxis}
                  onChange={(e) => update('priorityAxis', e.target.value as PriorityAxis)}
                  className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50 text-sm text-stone-800"
                >
                  <option value="undertone">ベース重視（イエベ／ブルベ）</option>
                  <option value="brightness">明度重視（明るさが命）</option>
                  <option value="saturation">彩度重視（鮮やかさ）</option>
                  <option value="clarity">清濁重視（クリア／くすみ）</option>
                </select>
              </div>
            </div>
          )}

          {/* STEP 2: 骨格診断 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                  <Ruler className="w-5 h-5 text-stone-400" />
                  骨格・シルエットを選ぶ
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  上半身・下半身のバランスが近いものを選んでください[span_6](start_span)[span_6](end_span)。
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'straight',
                    label: 'ストレート',
                    desc: '立体感・メリハリがある。ハリ素材やジャストサイズが得意。',
                  },
                  {
                    id: 'wave',
                    label: 'ウェーブ',
                    desc: '華奢で曲線的・下重心。柔らかく薄い素材やフィット感が得意。',
                  },
                  {
                    id: 'natural',
                    label: 'ナチュラル',
                    desc: '関節や骨がしっかりしている。ラフな素材やオーバーサイズが得意。',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      update('upperSkeletal', opt.id as SkeletalType);
                      update('lowerSkeletal', opt.id as SkeletalType);
                      update('skinTexture', opt.id as SkeletalType);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left transition ${
                      form.upperSkeletal === opt.id
                        ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                        : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <p className="text-sm font-semibold">{opt.label}</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        form.upperSkeletal === opt.id ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-stone-100">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-stone-600">細身・肉感の補正（スレンダー補正など）[span_7](start_span)[span_7](end_span)</span>
                  <span className="font-semibold text-stone-900">
                    {form.thickness > 0 ? `+${form.thickness}` : form.thickness}
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={form.thickness}
                  onChange={(e) => update('thickness', Number(e.target.value))}
                  className="w-full accent-stone-900"
                />
                <div className="flex justify-between text-[10px] text-stone-400 mt-1">
                  <span>華奢・細身 (-2)</span>
                  <span>標準 (0)</span>
                  <span>肉感・骨感強 (+2)</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: 顔タイプ診断 */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                  <User className="w-5 h-5 text-stone-400" />
                  顔タイプを選ぶ
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  普段よく言われる印象に近いものを選んでください[span_8](start_span)[span_8](end_span)。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => update('isAdultFace', false)}
                  className={`p-3.5 rounded-2xl border text-center transition ${
                    !form.isAdultFace
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  <p className="text-sm font-semibold">子供顔</p>
                  <p className="text-[11px] opacity-75 mt-0.5">親しみやすい・若々しい</p>
                </button>
                <button
                  onClick={() => update('isAdultFace', true)}
                  className={`p-3.5 rounded-2xl border text-center transition ${
                    form.isAdultFace
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  <p className="text-sm font-semibold">大人顔</p>
                  <p className="text-[11px] opacity-75 mt-0.5">落ち着き・上品・洗練</p>
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-stone-600">
                  詳細タイプ（8分類）[span_9](start_span)[span_9](end_span)
                </label>
                <select
                  value={form.faceDetail8}
                  onChange={(e) => update('faceDetail8', e.target.value as FaceDetail8)}
                  className="w-full rounded-xl border border-stone-200 p-2.5 bg-stone-50 text-sm text-stone-800"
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
            </div>
          )}

          {/* STEP 4: 確認画面 */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="text-center py-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-stone-900">
                  診断の準備が整いました！
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  この内容で StyleOS のスコアと最強コーデを再計算します。
                </p>
              </div>

              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-stone-500">パーソナルカラー</span>
                  <span className="font-semibold text-stone-900 uppercase">{form.season}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">骨格タイプ</span>
                  <span className="font-semibold text-stone-900 uppercase">{form.upperSkeletal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">細身・肉感補正</span>
                  <span className="font-semibold text-stone-900">
                    {form.thickness > 0 ? `+${form.thickness}` : form.thickness}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">顔タイプ</span>
                  <span className="font-semibold text-stone-900">
                    {form.isAdultFace ? '大人顔' : '子供顔'} / {form.faceDetail8}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* フッターボタン */}
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-100 flex items-center justify-between">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => s - 1)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-200/70 flex items-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              戻る
            </button>
          ) : (
            <div />
          )}

          {step < totalSteps ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium flex items-center gap-1.5 transition shadow-sm"
            >
              次へ
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              この結果で適用する
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
