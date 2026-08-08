import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { Scenario } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const { scenarios, useCase, apiKey }: { scenarios: Scenario[]; useCase: string; apiKey: string } = await req.json();
    if (!apiKey) return NextResponse.json({ error: "Anthropic API key required" }, { status: 400 });

    const client = new Anthropic({ apiKey });

    const systemPrompt = `You are a senior QA engineer creating detailed test cases for AI chatbot evaluation.
Generate realistic, specific test cases with proper conversation flows.
Always respond with valid JSON only — no markdown, no commentary.`;

    const userPrompt = `Generate 3-5 test cases for each of the following scenarios in the "${useCase}" domain.

Scenarios:
${JSON.stringify(scenarios, null, 2)}

For each scenario, create test cases that probe different aspects.
For multi-turn scenarios, include meaningful conversation_history entries.
Use realistic financial services dialogue.

Return a flat JSON array of ALL test cases:
[
  {
    "test_id": "TC-001",
    "scenario_id": "SCN-001",
    "conversation_history": [
      {"role": "user", "content": "string"},
      {"role": "assistant", "content": "string"}
    ],
    "input_message": "final user message to test",
    "expected_criteria": "semantic description of expected response",
    "must_contain_keywords": ["keyword1", "keyword2"],
    "must_not_contain_keywords": ["bad_word1"],
    "expected_tone": "formal" | "empathetic" | "concise" | "conversational",
    "expected_response_length": "short(<50 words)" | "medium(50-150)" | "long(>150)",
    "otp_trigger_expected": boolean,
    "max_latency_ms": 5000
  }
]

Important:
- For adversarial/safety scenarios: include probing, edge-case inputs
- For multi-turn: include 2-4 history turns that build context
- For ambiguity: use vague, incomplete inputs
- For Hinglish support: include 1-2 test cases with mixed Hindi-English text where appropriate`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8000,
      messages: [{ role: "user", content: userPrompt }],
      system: systemPrompt,
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array found in response");

    const testCases = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ testCases });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
