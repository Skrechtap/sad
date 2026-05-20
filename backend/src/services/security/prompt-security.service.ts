import { createHash } from "node:crypto";
import { config } from "../../config";
import { logSuspiciousActivity } from "../../logger/enterprise-log";
import { INJECTION_PATTERNS } from "./prompt-injection.patterns";
import { PromptSecurityError } from "./prompt-security.errors";
import type {
  ChatSecurityResult,
  PromptScanResult,
  ThreatFinding,
} from "./prompt-security.types";

function normalizeText(input: string): string {
  let s = input.normalize("NFKC");
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, "");
  s = s.replace(/\r\n/g, "\n");
  s = s.replace(/[ \t]+/g, " ");
  s = s.replace(/\n{4,}/g, "\n\n\n");
  return s.trim();
}

function scanPatterns(text: string): ThreatFinding[] {
  const findings: ThreatFinding[] = [];
  for (const p of INJECTION_PATTERNS) {
    if (p.regex.test(text)) {
      findings.push({ category: p.category, patternId: p.id });
    }
  }
  return findings;
}

function contentFingerprint(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

export class PromptSecurityService {
  sanitizeUserContent(raw: string): PromptScanResult {
    const originalLength = raw.length;
    let sanitized = normalizeText(raw);

    if (sanitized.length > config.env.CHAT_MAX_MESSAGE_CHARS) {
      sanitized = sanitized.slice(0, config.env.CHAT_MAX_MESSAGE_CHARS);
    }

    const findings = scanPatterns(sanitized);
    const blocked =
      config.env.PROMPT_SECURITY_ENABLED &&
      findings.length > 0 &&
      config.env.PROMPT_SECURITY_BLOCK;

    return {
      safe: findings.length === 0,
      blocked,
      sanitized,
      findings,
      originalLength,
      sanitizedLength: sanitized.length,
    };
  }

  /**
   * Слой безопасности ИИ: проверка payload чата, санитизация сообщений, блокировка угроз.
   */
  secureChatMessages(
    messages: Array<{ role: string; content: string }>,
    ctx: { requestId?: string; ip?: string },
  ): ChatSecurityResult {
    const allFindings: ThreatFinding[] = [];
    const out: Array<{ role: "user" | "assistant"; content: string }> = [];

    if (messages.length > config.env.CHAT_MAX_MESSAGES) {
      throw new PromptSecurityError("Too many messages in request", [
        { category: "role_manipulation", patternId: "message_count_exceeded" },
      ]);
    }

    let totalChars = 0;

    for (let i = 0; i < messages.length; i++) {
      const m = messages[i]!;
      const role = m.role;

      if (role === "system") {
        const finding: ThreatFinding = {
          category: "role_manipulation",
          patternId: "client_system_role_forbidden",
        };
        allFindings.push(finding);
        this.logSuspicious(ctx, [finding], i, m.content);
        throw new PromptSecurityError("System role messages are not allowed", [finding], i);
      }

      if (role !== "user" && role !== "assistant") {
        throw new PromptSecurityError("Invalid message role", [
          { category: "role_manipulation", patternId: "invalid_role" },
        ], i);
      }

      const scan = this.sanitizeUserContent(m.content);
      totalChars += scan.sanitized.length;

      if (role === "user" && scan.findings.length > 0) {
        allFindings.push(...scan.findings);
        this.logSuspicious(ctx, scan.findings, i, m.content);

        if (scan.blocked) {
          throw new PromptSecurityError(
            "Message blocked by prompt security policy",
            scan.findings,
            i,
          );
        }
      }

      out.push({ role, content: scan.sanitized });
    }

    if (totalChars > config.env.CHAT_MAX_TOTAL_CHARS) {
      throw new PromptSecurityError("Total message content exceeds limit", [
        { category: "role_manipulation", patternId: "total_chars_exceeded" },
      ]);
    }

    return {
      allowed: true,
      messages: out,
      findings: allFindings,
    };
  }

  private logSuspicious(
    ctx: { requestId?: string; ip?: string },
    findings: ThreatFinding[],
    messageIndex: number,
    raw: string,
  ) {
    const categories = [...new Set(findings.map((f) => f.category))];
    const patternIds = findings.map((f) => f.patternId);

    logSuspiciousActivity("prompt_injection", {
      requestId: ctx.requestId,
      ip: ctx.ip,
      messageIndex,
      categories,
      patternIds,
      contentLength: raw.length,
      contentFingerprint: contentFingerprint(raw),
    });
  }
}

let singleton: PromptSecurityService | null = null;

export function getPromptSecurityService(): PromptSecurityService {
  if (!singleton) singleton = new PromptSecurityService();
  return singleton;
}
