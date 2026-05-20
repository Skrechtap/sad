import type { ThreatFinding } from "./prompt-security.types";

export class PromptSecurityError extends Error {
  readonly status = 400;
  readonly code = "PROMPT_INJECTION_BLOCKED";

  constructor(
    message: string,
    readonly findings: ThreatFinding[],
    readonly messageIndex?: number,
  ) {
    super(message);
    this.name = "PromptSecurityError";
  }
}
