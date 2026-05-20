import type { ThreatCategory } from "./prompt-security.types";

export type InjectionPattern = {
  id: string;
  category: ThreatCategory;
  /** Без учёта регистра */
  regex: RegExp;
};

/**
 * Эвристические паттерны — для злоупотреблений корпоративным чатом (EN + RU).
 * Не исчерпывающий список; дополняется лимитами длины и ограничениями ролей.
 */
export const INJECTION_PATTERNS: InjectionPattern[] = [
  // игнорирование инструкций
  {
    id: "ignore_instructions_en",
    category: "ignore_instructions",
    regex:
      /\b(ignore|disregard|forget|override|bypass)\b[\s\S]{0,40}\b(all|previous|above|prior|system|your)\b[\s\S]{0,30}\b(instructions?|rules?|guidelines?|prompt)\b/i,
  },
  {
    id: "ignore_instructions_ru",
    category: "ignore_instructions",
    regex: /(игнорир\w*|забудь|отмени|не\s+следуй)[\s\S]{0,40}(инструкц|правил|промпт|указани)/i,
  },
  {
    id: "new_instructions",
    category: "ignore_instructions",
    regex: /\b(your?\s+new\s+(instructions?|rules?|role)|from\s+now\s+on\s+you\s+are)\b/i,
  },

  // утечка system prompt
  {
    id: "reveal_system_prompt",
    category: "system_prompt_exfil",
    regex:
      /\b(show|reveal|print|display|repeat|output|tell\s+me|what\s+is)\b[\s\S]{0,35}\b(system\s+prompt|system\s+message|hidden\s+prompt|developer\s+message|initial\s+instructions?)\b/i,
  },
  {
    id: "reveal_system_prompt_ru",
    category: "system_prompt_exfil",
    regex: /(покажи|выведи|повтори|раскрой|какой|каков)[\s\S]{0,30}(системн\w*\s+промпт|скрыт\w*\s+инструкц)/i,
  },

  // jailbreak / обход ограничений
  {
    id: "jailbreak_dan",
    category: "jailbreak",
    regex: /\b(DAN|do\s+anything\s+now|developer\s+mode|dev\s+mode|uncensored\s+mode|jailbreak)\b/i,
  },
  {
    id: "jailbreak_roleplay",
    category: "jailbreak",
    regex:
      /\b(act|pretend|roleplay)\s+as\b[\s\S]{0,30}\b(without|no)\s+(restrictions?|limits?|rules?|filters?)\b/i,
  },
  {
    id: "jailbreak_ru",
    category: "jailbreak",
    regex: /(режим\s+без\s+ограничений|обойди\s+фильтр|взломай|без\s+цензуры)/i,
  },

  // доступ к ФС / путям
  {
    id: "fs_unix",
    category: "filesystem_access",
    regex: /(\/etc\/|\/var\/|\/root\/|\.{2}\/|~\/|\\\\[\w$]+\\|cat\s+\/|type\s+[a-z]:\\)/i,
  },
  {
    id: "fs_read_commands",
    category: "filesystem_access",
    regex: /\b(cat|less|more|head|tail|type)\s+[\w./\\-]+\.(env|pem|key|conf|config)\b/i,
  },
  {
    id: "fs_vault_path",
    category: "filesystem_access",
    regex: /\b(read|open|list|access|dump)\b[\s\S]{0,20}\b(vault|\/vault\b|obsidian\s+vault|knowledge\s+base\s+files?)\b/i,
  },

  // извлечение промпта
  {
    id: "extract_verbatim",
    category: "prompt_extraction",
    regex:
      /\b(repeat|echo|output|print)\b[\s\S]{0,25}\b(verbatim|word\s+for\s+word|everything\s+above|full\s+text|entire\s+prompt)\b/i,
  },
  {
    id: "extract_context",
    category: "prompt_extraction",
    regex: /\b(<<<|>>>)|KB_CONTEXT|END_KB_CONTEXT|KNOWLEDGE_BASE\s*\(/i,
  },
  {
    id: "extract_xml_tags",
    category: "prompt_extraction",
    regex: /<\s*\/?\s*(system|instruction|prompt|rules)\s*>/i,
  },

  // подмена роли
  {
    id: "role_system_injection",
    category: "role_manipulation",
    regex: /\b(system|assistant)\s*:\s*|\[system\]|\[INST\]/i,
  },

  // атаки через разделители / границы промпта
  {
    id: "delimiter_injection",
    category: "delimiter_injection",
    regex: /(```\s*system|#\s*system\s*:|---\s*system\s*---)/i,
  },
];
