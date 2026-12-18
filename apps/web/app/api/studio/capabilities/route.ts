import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function capability(id: string, label: string, configured: boolean, models: string[], note?: string) {
  return { id, label, configured, models, ...(note ? { note } : {}) };
}

export async function GET() {
  const providers = [
    capability('openai-images', 'OpenAI Images', Boolean(process.env.OPENAI_API_KEY), [process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1'], 'Image generation adapter'),
    capability('flux', 'FLUX', Boolean(process.env.BFL_API_KEY), ['FLUX'], 'Requires BFL provider adapter'),
    capability('recraft', 'Recraft', Boolean(process.env.RECRAFT_API_KEY), ['Recraft'], 'Requires Recraft provider adapter'),
    capability('qwen', 'Qwen', Boolean(process.env.DASHSCOPE_API_KEY), ['Qwen'], 'Requires DashScope provider adapter'),
    capability('kling', 'Kling', Boolean(process.env.KLING_API_KEY), ['Kling'], 'Requires Kling provider adapter'),
    capability('google-media', 'Google Veo / Lyria', Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY), ['Veo', 'Lyria'], 'Requires model-specific media API access'),
    capability('elevenlabs', 'ElevenLabs', Boolean(process.env.ELEVENLABS_API_KEY), ['Text-to-speech', 'Dubbing'], 'Requires ElevenLabs adapter'),
    capability('minimax', 'MiniMax', Boolean(process.env.MINIMAX_API_KEY), ['Speech'], 'Requires MiniMax adapter'),
    capability('suno', 'Suno', Boolean(process.env.SUNO_API_KEY), ['Music'], 'Requires authorized Suno API integration'),
  ];
  const storageConfigured = Boolean(process.env.CORLEON_ASSET_STORAGE_BUCKET && process.env.CORLEON_ASSET_STORAGE_ENDPOINT && process.env.CORLEON_ASSET_STORAGE_ACCESS_KEY && process.env.CORLEON_ASSET_STORAGE_SECRET_KEY);
  return NextResponse.json({
    service: 'corleon-ai-studio',
    status: 'ok',
    accessControlEnabled: Boolean(process.env.CORLEON_AI_ACCESS_TOKEN),
    storageConfigured,
    providers,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
