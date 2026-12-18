import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const providers = [
    {
      id: "openai",
      name: "OpenAI",
      configured: Boolean(process.env.OPENAI_API_KEY),
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
    },
    {
      id: "anthropic",
      name: "Anthropic",
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
    },
    {
      id: "google",
      name: "Google",
      configured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY),
      model: process.env.GOOGLE_MODEL || "gemini-3.8-flash",
    },
  ];

  return NextResponse.json(
    {
      status: "ok",
      service: "corleon-ai",
      accessControlEnabled: Boolean((process.env.AUTH_SECRET && ((process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) || (process.env.EMAIL_SERVER && process.env.EMAIL_FROM))) || process.env.CORLEON_AI_ACCESS_TOKEN),
      authenticationConfigured: Boolean(process.env.AUTH_SECRET && ((process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) || (process.env.EMAIL_SERVER && process.env.EMAIL_FROM))),
      providers,
      readyProviders: providers.filter((provider) => provider.configured).length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
