import { z } from "zod";
import { config } from "../../config";

export const ChatRoleSchema = z.enum(["user", "assistant"]);

export const ChatMessageSchema = z.object({
  role: ChatRoleSchema,
  content: z
    .string()
    .min(1)
    .max(config.env.CHAT_MAX_MESSAGE_CHARS),
});

export const ChatRequestSchema = z.object({
  messages: z
    .array(ChatMessageSchema)
    .min(1)
    .max(config.env.CHAT_MAX_MESSAGES),
  stream: z.boolean().optional(),
});

export type ChatRequestDto = z.infer<typeof ChatRequestSchema>;

