import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY が設定されていません' },
        { status: 500 }
      );
    }

    const { text, imageBase64, mimeType } = await req.json();

    const prompt = `
あなたはプロのパーソナルスタイリストです。
以下の商品名または画像から、ファッションアイテムの属性を推定し、JSONのみを返してください。説明文やMarkdownの\`\`\`は不要です。

出力JSONスキーマ:
{
  "display_name": "アイテム名（日本語・簡潔に）",
  "category": "tops" | "bottoms" | "outerwear" | "shoes" | "accessory" | "inner",
  "zone": "face_frame" | "upper" | "lower" | "foot",
  "color_attributes": {
    "undertone": "warm" | "cool" | "neutral",
    "brightness": "high" | "mid" | "low",
    "saturation": "high" | "mid" | "low"
  },
  "material": {
    "thickness": "thin" | "mid" | "thick",
    "stiffness": "soft" | "mid" | "high",
    "surface": "smooth" | "rough"
  },
  "silhouette": {
    "fit": "tight" | "just" | "oversized"
  },
  "taste_tags": ["clean" | "casual" | "classic" | "natural" | "minimal" | "mode" | "feminine"],
  "seasons": ["spring" | "summer" | "autumn" | "winter"],
  "scenes": ["work" | "casual" | "date" | "relax"],
  "summary": "似合うかどうかを判断するための特徴を1文で"
}

商品名・メモ: ${text || '画像から判定してください'}
`.trim();

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText }, { status: 500 });
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json({ error: 'AIの応答が空でした' }, { status: 500 });
    }

    const parsed = JSON.parse(rawText);
    return NextResponse.json({ item: parsed });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '解析エラー' },
      { status: 500 }
    );
  }
}
