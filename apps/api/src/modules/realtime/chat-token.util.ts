import { createHmac, timingSafeEqual } from 'crypto';

export const CHAT_TOKEN_COOKIE = 'hagaty_chat_token';

export interface ChatTokenPayload {
  conversationId: string;
  guestSessionId: string;
}

export function signChatToken(payload: ChatTokenPayload, secret: string): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyChatToken(
  token: string | undefined,
  secret: string,
): ChatTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8'),
    ) as Partial<ChatTokenPayload>;
    if (
      typeof parsed.conversationId === 'string' &&
      typeof parsed.guestSessionId === 'string'
    ) {
      return {
        conversationId: parsed.conversationId,
        guestSessionId: parsed.guestSessionId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}
