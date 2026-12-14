import { invokeLLM } from "./_core/llm";

export interface LLMProvider {
  readonly model: string;
  generateGroundedAnswer(input: { system: string; prompt: string }): Promise<string>;
}

export class LLMProviderError extends Error {
  constructor(message = "The language model is temporarily unavailable.") {
    super(message);
    this.name = "LLMProviderError";
  }
}

export class GeminiProvider implements LLMProvider {
  readonly model: string;

  constructor(model = process.env.GEMINI_MODEL || "gemini-3-flash-preview") {
    this.model = model;
  }

  async generateGroundedAnswer(input: { system: string; prompt: string }): Promise<string> {
    try {
      const response = await invokeLLM({
        model: this.model,
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
        max_tokens: 700,
      });
      const content = response.choices?.[0]?.message?.content;
      const answer = typeof content === "string" ? content.trim() : "";
      if (!answer) throw new LLMProviderError();
      return answer;
    } catch (error) {
      if (error instanceof LLMProviderError) throw error;
      const rawMsg = error instanceof Error ? error.message : "unknown";
      const safeError = rawMsg.replace(/Bearer\s+[A-Za-z0-9_\-\.]+/gi, "Bearer [REDACTED]");
      console.error("[RAG] LLM provider failure", { model: this.model, error: safeError });
      throw new LLMProviderError(safeError);
    }
  }
}
