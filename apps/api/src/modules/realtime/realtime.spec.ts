import { describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import { sendChatMessageSchema } from '@hagaty/validation';
import {
  parseCookieHeader,
  signChatToken,
  verifyChatToken,
} from './chat-token.util';
import { RealtimeGateway } from './realtime.gateway';

describe('Chat Token Security & Room Isolation', () => {
  const secret = 'test_chat_secret_must_be_at_least_32_characters';

  it('signs and verifies guest chat tokens and rejects tampered tokens', () => {
    const token = signChatToken(
      { conversationId: 'conv_A', guestSessionId: 'guest_1' },
      secret,
    );
    expect(verifyChatToken(token, secret)).toEqual({
      conversationId: 'conv_A',
      guestSessionId: 'guest_1',
    });
    expect(verifyChatToken(`${token}tampered`, secret)).toBeNull();
    expect(verifyChatToken(token, 'wrong_secret_12345678901234567890')).toBeNull();
  });

  it('parses cookie headers safely', () => {
    const parsed = parseCookieHeader('a=1; hagaty_chat_token=xyz.123; theme=dark');
    expect(parsed.hagaty_chat_token).toBe('xyz.123');
    expect(parsed.theme).toBe('dark');
  });

  it('blocks Customer A from joining Customer B chat room', async () => {
    const gateway = new RealtimeGateway(new JwtService());
    const joinMock = vi.fn().mockResolvedValue(undefined);
    const customerASocket = {
      data: {
        auth: {
          kind: 'guest_chat',
          conversationId: 'conv_A',
          guestSessionId: 'guest_A',
        },
      },
      join: joinMock,
    } as unknown as Socket;

    const denied = await gateway.handleJoinConversation(customerASocket, {
      conversationId: 'conv_B',
    });
    expect(denied).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(joinMock).not.toHaveBeenCalled();

    const allowed = await gateway.handleJoinConversation(customerASocket, {
      conversationId: 'conv_A',
    });
    expect(allowed).toEqual({ ok: true, conversationId: 'conv_A' });
    expect(joinMock).toHaveBeenCalledWith('conversation:conv_A');
  });

  it('enforces chat message length limits', () => {
    expect(sendChatMessageSchema.safeParse({ text: 'السلام عليكم' }).success).toBe(true);
    expect(sendChatMessageSchema.safeParse({ text: '   ' }).success).toBe(false);
    expect(sendChatMessageSchema.safeParse({ text: 'a'.repeat(1300) }).success).toBe(false);
  });
});
