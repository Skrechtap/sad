export type ThreatCategory =
  | "ignore_instructions"
  | "system_prompt_exfil"
  | "jailbreak"
  | "filesystem_access"
  | "prompt_extraction"
  | "role_manipulation"
  | "delimiter_injection";

export type ThreatFinding = {
  category: ThreatCategory;
  patternId: string;
};

export type PromptScanResult = {
  safe: boolean;
  blocked: boolean;
  sanitized: string;
  findings: ThreatFinding[];
  originalLength: number;
  sanitizedLength: number;
};

export type ChatSecurityResult = {
  allowed: boolean;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  findings: ThreatFinding[];
  blockedMessageIndex?: number;
};
