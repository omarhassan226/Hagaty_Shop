import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  ADMIN_ROLES,
  type AdminNotificationDto,
  type ChatMessageDto,
  type ConversationDto,
} from '@hagaty/shared-types';
import { getEnv } from '../../config/env';
import {
  ADMIN_ACCESS_COOKIE,
  type AdminJwtPayload,
} from '../admin-auth/admin-auth.guard';
import {
  CHAT_TOKEN_COOKIE,
  parseCookieHeader,
  verifyChatToken,
} from './chat-token.util';

export interface SocketAuthData {
  kind: 'admin' | 'guest_chat';
  adminId?: string;
  conversationId?: string;
  guestSessionId?: string;
}

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001')
      .split(',')
      .map((o) => o.trim()),
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: Socket): Promise<void> {
    const env = getEnv();
    const cookies = parseCookieHeader(client.handshake.headers.cookie);

    // 1. Check Admin cookie
    const adminToken = cookies[ADMIN_ACCESS_COOKIE];
    if (adminToken) {
      try {
        const payload = await this.jwtService.verifyAsync<AdminJwtPayload>(
          adminToken,
          { secret: env.JWT_ADMIN_ACCESS_SECRET },
        );
        if (payload.scope === 'admin' && ADMIN_ROLES.includes(payload.role)) {
          const authData: SocketAuthData = {
            kind: 'admin',
            adminId: payload.sub,
          };
          client.data.auth = authData;
          await client.join('admin:global');
          client.emit('connection:ready', {
            scope: 'admin',
            serverTime: new Date().toISOString(),
          });
          return;
        }
      } catch {
        // fall through to guest chat check
      }
    }

    // 2. Check verified Guest Chat cookie
    const chatToken = cookies[CHAT_TOKEN_COOKIE];
    const verifiedChat = verifyChatToken(chatToken, env.CHAT_TOKEN_SECRET);
    if (verifiedChat) {
      const authData: SocketAuthData = {
        kind: 'guest_chat',
        conversationId: verifiedChat.conversationId,
        guestSessionId: verifiedChat.guestSessionId,
      };
      client.data.auth = authData;
      await client.join(`conversation:${verifiedChat.conversationId}`);
      client.emit('connection:ready', {
        scope: 'guest_chat',
        conversationId: verifiedChat.conversationId,
        serverTime: new Date().toISOString(),
      });
      return;
    }

    // Reject unauthenticated socket connections
    this.logger.debug(`Disconnecting unauthenticated socket ${client.id}`);
    client.disconnect(true);
  }

  @SubscribeMessage('chat:join')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    const auth = client.data.auth as SocketAuthData | undefined;
    const convId = payload?.conversationId;
    if (!auth || !convId) {
      return { ok: false, error: 'UNAUTHORIZED' };
    }

    // Strict isolation: guests may ONLY join their own verified conversation
    if (auth.kind === 'guest_chat' && auth.conversationId !== convId) {
      return { ok: false, error: 'FORBIDDEN' };
    }

    await client.join(`conversation:${convId}`);
    return { ok: true, conversationId: convId };
  }

  emitAdminNotification(notification: AdminNotificationDto): void {
    if (!this.server) return;
    this.server.to('admin:global').emit('notification:new', { notification });
  }

  emitNewChatMessage(conversationId: string, message: ChatMessageDto): void {
    if (!this.server) return;
    this.server.to(`conversation:${conversationId}`).emit('chat:message:new', { message });
    this.server.to('admin:global').emit('chat:message:new', { message });
  }

  emitConversationUpdated(conversation: ConversationDto): void {
    if (!this.server) return;
    this.server.to('admin:global').emit('chat:conversation:updated', { conversation });
  }
}
