import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import type {
  AdminNotificationDto,
  ChatMessageDto,
  ConversationDto,
  ConversationStatus,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import {
  Conversation,
  ConversationDocument,
} from '../../schemas/conversation.schema';
import { Message, MessageDocument } from '../../schemas/message.schema';
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from '../../schemas/notification.schema';
import { signChatToken } from './chat-token.util';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class RealtimeService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly convModel: Model<ConversationDocument>,
    @InjectModel(Message.name)
    private readonly msgModel: Model<MessageDocument>,
    @InjectModel(Notification.name)
    private readonly notifModel: Model<NotificationDocument>,
    private readonly gateway: RealtimeGateway,
  ) {}

  // ==================== NOTIFICATIONS (PERSIST FIRST, THEN BROADCAST) ====================

  async createAdminNotification(input: {
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, string>;
  }): Promise<AdminNotificationDto> {
    const doc = await this.notifModel.create({
      recipientType: 'admin',
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data ?? {},
      readBy: [],
    });

    const dto = this.toNotificationDto(doc);
    this.gateway.emitAdminNotification(dto);
    return dto;
  }

  async listAdminNotifications(adminId: string, limit = 30) {
    const docs = await this.notifModel
      .find({ recipientType: 'admin' })
      .sort({ createdAt: -1 })
      .limit(Math.min(100, limit))
      .exec();

    const items = docs.map((d) => this.toNotificationDto(d, adminId));
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  async markNotificationRead(id: string, adminId: string) {
    await this.notifModel.updateOne(
      { _id: id },
      { $addToSet: { readBy: new Types.ObjectId(adminId) } },
    );
    return { read: true };
  }

  async markAllNotificationsRead(adminId: string) {
    await this.notifModel.updateMany(
      { recipientType: 'admin' },
      { $addToSet: { readBy: new Types.ObjectId(adminId) } },
    );
    return { readAll: true };
  }

  // ==================== CUSTOMER CHAT ====================

  async startConversation(input: {
    customerName: string;
    customerPhone: string;
    initialMessage: string;
    relatedOrderNumber?: string;
    relatedProductSlug?: string;
  }) {
    const guestSessionId = randomUUID();
    const now = new Date();

    const conv = await this.convModel.create({
      guestSessionId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      relatedOrderNumber: input.relatedOrderNumber,
      relatedProductSlug: input.relatedProductSlug,
      status: 'open',
      isBlocked: false,
      lastMessageAt: now,
      lastMessagePreview: input.initialMessage.slice(0, 120),
      unreadCountAdmin: 1,
      unreadCountCustomer: 0,
    });

    const msg = await this.msgModel.create({
      conversationId: conv._id,
      senderType: 'customer',
      messageType: 'text',
      text: input.initialMessage,
    });

    const convDto = this.toConversationDto(conv);
    const msgDto = this.toMessageDto(msg);

    this.gateway.emitConversationUpdated(convDto);
    this.gateway.emitNewChatMessage(convDto.id, msgDto);
    await this.createAdminNotification({
      type: 'new_message',
      title: `رسالة دعم جديدة من ${input.customerName}`,
      body: input.initialMessage.slice(0, 100),
      data: { conversationId: convDto.id },
    });

    const env = getEnv();
    const chatToken = signChatToken(
      { conversationId: convDto.id, guestSessionId },
      env.CHAT_TOKEN_SECRET,
    );

    return { conversation: convDto, message: msgDto, chatToken };
  }

  async getCustomerConversation(conversationId: string, guestSessionId: string) {
    const conv = await this.convModel
      .findOne({ _id: conversationId, guestSessionId })
      .exec();
    if (!conv) {
      throw new AppException('NOT_FOUND', 'المحادثة غير موجودة', HttpStatus.NOT_FOUND);
    }
    const messages = await this.msgModel
      .find({ conversationId: conv._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .exec();
    return {
      conversation: this.toConversationDto(conv),
      messages: messages.map((m) => this.toMessageDto(m)),
    };
  }

  async sendCustomerMessage(
    conversationId: string,
    guestSessionId: string,
    text: string,
  ) {
    const conv = await this.convModel
      .findOne({ _id: conversationId, guestSessionId })
      .exec();
    if (!conv) {
      throw new AppException('FORBIDDEN', 'غير مصرح بالوصول لهذه المحادثة', HttpStatus.FORBIDDEN);
    }
    if (conv.isBlocked) {
      throw new AppException('FORBIDDEN', 'تم إيقاف هذه المحادثة من قبل الإدارة', HttpStatus.FORBIDDEN);
    }

    const msg = await this.msgModel.create({
      conversationId: conv._id,
      senderType: 'customer',
      messageType: 'text',
      text,
    });

    conv.status = 'open';
    conv.lastMessageAt = new Date();
    conv.lastMessagePreview = text.slice(0, 120);
    conv.unreadCountAdmin += 1;
    await conv.save();

    const msgDto = this.toMessageDto(msg);
    const convDto = this.toConversationDto(conv);
    this.gateway.emitNewChatMessage(convDto.id, msgDto);
    this.gateway.emitConversationUpdated(convDto);

    return msgDto;
  }

  async markCustomerRead(conversationId: string, guestSessionId: string) {
    await this.convModel.updateOne(
      { _id: conversationId, guestSessionId },
      { $set: { unreadCountCustomer: 0 } },
    );
    return { ok: true };
  }

  // ==================== ADMIN INBOX ====================

  async listAdminConversations(status?: string): Promise<ConversationDto[]> {
    const filter: Record<string, unknown> = {};
    if (status && ['open', 'pending', 'closed'].includes(status)) {
      filter.status = status;
    }
    const docs = await this.convModel
      .find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(100)
      .exec();
    return docs.map((d) => this.toConversationDto(d));
  }

  async getAdminConversationMessages(id: string) {
    const conv = await this.convModel.findById(id).exec();
    if (!conv) {
      throw new AppException('NOT_FOUND', 'المحادثة غير موجودة', HttpStatus.NOT_FOUND);
    }
    if (conv.unreadCountAdmin > 0) {
      conv.unreadCountAdmin = 0;
      await conv.save();
    }
    const messages = await this.msgModel
      .find({ conversationId: conv._id })
      .sort({ createdAt: 1 })
      .limit(200)
      .exec();

    return {
      conversation: this.toConversationDto(conv),
      messages: messages.map((m) => this.toMessageDto(m)),
    };
  }

  async sendAdminReply(
    id: string,
    text: string,
    admin: { id: string; role: string },
  ) {
    const conv = await this.convModel.findById(id).exec();
    if (!conv) {
      throw new AppException('NOT_FOUND', 'المحادثة غير موجودة', HttpStatus.NOT_FOUND);
    }

    const senderType = admin.role === 'support_agent' ? 'support' : 'admin';
    const msg = await this.msgModel.create({
      conversationId: conv._id,
      senderType,
      senderId: new Types.ObjectId(admin.id),
      messageType: 'text',
      text,
    });

    conv.lastMessageAt = new Date();
    conv.lastMessagePreview = text.slice(0, 120);
    conv.unreadCountAdmin = 0;
    conv.unreadCountCustomer += 1;
    await conv.save();

    const msgDto = this.toMessageDto(msg);
    const convDto = this.toConversationDto(conv);
    this.gateway.emitNewChatMessage(convDto.id, msgDto);
    this.gateway.emitConversationUpdated(convDto);

    return msgDto;
  }

  async updateConversationStatus(
    id: string,
    update: { status?: ConversationStatus; isBlocked?: boolean },
  ) {
    const conv = await this.convModel
      .findByIdAndUpdate(id, { $set: update }, { new: true })
      .exec();
    if (!conv) {
      throw new AppException('NOT_FOUND', 'المحادثة غير موجودة', HttpStatus.NOT_FOUND);
    }
    const dto = this.toConversationDto(conv);
    this.gateway.emitConversationUpdated(dto);
    return dto;
  }

  // ==================== MAPPERS ====================

  private toConversationDto(doc: ConversationDocument): ConversationDto {
    return {
      id: doc._id.toString(),
      customerName: doc.customerName,
      customerPhone: doc.customerPhone,
      relatedOrderNumber: doc.relatedOrderNumber,
      relatedProductSlug: doc.relatedProductSlug,
      status: doc.status,
      isBlocked: doc.isBlocked,
      lastMessageAt: doc.lastMessageAt.toISOString(),
      lastMessagePreview: doc.lastMessagePreview,
      unreadCountCustomer: doc.unreadCountCustomer,
      unreadCountAdmin: doc.unreadCountAdmin,
    };
  }

  private toMessageDto(doc: MessageDocument): ChatMessageDto {
    const timestamps = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      conversationId: doc.conversationId.toString(),
      senderType: doc.senderType,
      text: doc.text,
      readAt: doc.readAt?.toISOString(),
      createdAt: (timestamps.createdAt ?? new Date()).toISOString(),
    };
  }

  private toNotificationDto(
    doc: NotificationDocument,
    adminId?: string,
  ): AdminNotificationDto {
    const timestamps = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      type: doc.type,
      title: doc.title,
      body: doc.body,
      data: doc.data ?? {},
      isRead: adminId
        ? doc.readBy.some((r) => r.toString() === adminId)
        : false,
      createdAt: (timestamps.createdAt ?? new Date()).toISOString(),
    };
  }
}
