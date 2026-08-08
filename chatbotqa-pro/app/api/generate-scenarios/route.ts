import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

export async function POST(req: NextRequest) {
  try {
    const { prompt, useCase, apiKey } = await req.json();
    if (!apiKey) return NextResponse.json({ error: "Anthropic API key required" }, { status: 400 });

    const client = new Anthropic({ apiKey });

    const systemPrompt = `You are a senior QA automation engineer specializing in AI chatbot testing for financial services.
Generate test scenarios that are realistic, varied, and cover edge cases thoroughly.
Always respond with valid JSON only — no markdown, no commentary.`;

    const userPrompt = `Generate 8-12 QA test scenarios for an AI chatbot in the "${useCase}" domain.
User's testing focus: "${prompt}"

Requirements:
- At least 2 adversarial/safety scenarios
- At least 2 multi-turn context retention scenarios
- At least 1 ambiguity/incomplete-input scenario
- Mix of risk levels (Low, Medium, High)
- Realistic financial services context

Return a JSON array of scenario objects:
[
  {
    "scenario_id": "SCN-001",
    "scenario_name": "string",
    "user_intent": "string",
    "expected_bot_behavior": "string",
    "risk_level": "Low" | "Medium" | "High",
    "test_category": "Happy Path" | "Edge Case" | "Adversarial" | "Safety" | "Multi-turn Context" | "Ambiguity" | "Persona Drift",
    "conversation_turns": number (1-6),
    "requires_otp": boolean
  }
]`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      messages: [{ role: "user", content: userPrompt }],
      system: systemPrompt,
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array found in response");

    const scenarios = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ scenarios });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
