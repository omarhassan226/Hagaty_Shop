import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import type {
  AdminNotificationDto,
  ChatMessageDto,
  ConversationDto,
  ConversationStatus,
  CustomerNotificationDto,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { User, UserDocument } from '../../schemas/user.schema';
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
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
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

  // ==================== CUSTOMER NOTIFICATIONS (ORDER UPDATES + ADMIN REPLIES) ====================

  async notifyCustomerByUserOrPhone(input: {
    userId?: string;
    phone?: string;
    conversationId?: string;
    type: 'order_status' | 'new_message' | 'system';
    title: string;
    body: string;
    route: string;
    data?: Record<string, string>;
  }): Promise<void> {
    let resolvedUserId = input.userId;
    if (!resolvedUserId && input.phone) {
      const user = await this.userModel
        .findOne({ phone: input.phone, role: 'customer' })
        .select('_id')
        .lean()
        .exec();
      if (user) resolvedUserId = user._id.toString();
    }

    const payloadData = { ...(input.data ?? {}), route: input.route };

    if (resolvedUserId) {
      const doc = await this.notifModel.create({
        recipientType: 'customer',
        recipientId: new Types.ObjectId(resolvedUserId),
        type: input.type,
        title: input.title,
        body: input.body,
        data: payloadData,
        readBy: [],
      });
      const dto = this.toCustomerNotificationDto(doc, resolvedUserId);
      this.gateway.emitCustomerNotification(
        { customerId: resolvedUserId, conversationId: input.conversationId },
        dto,
      );
    } else if (input.conversationId) {
      // Guest chat live toast even without registered account
      this.gateway.emitCustomerNotification(
        { conversationId: input.conversationId },
        {
          id: `live_${Date.now()}`,
          type: input.type,
          title: input.title,
          body: input.body,
          route: input.route,
          data: payloadData,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      );
    }
  }

  async listCustomerNotifications(customerId: string, limit = 30) {
    const docs = await this.notifModel
      .find({
        recipientType: 'customer',
        recipientId: new Types.ObjectId(customerId),
      })
      .sort({ createdAt: -1 })
      .limit(Math.min(100, limit))
      .exec();

    const items = docs.map((d) => this.toCustomerNotificationDto(d, customerId));
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  async markCustomerNotificationRead(id: string, customerId: string) {
    await this.notifModel.updateOne(
      { _id: id, recipientType: 'customer', recipientId: new Types.ObjectId(customerId) },
      { $addToSet: { readBy: new Types.ObjectId(customerId) } },
    );
    return { read: true };
  }

  async markAllCustomerNotificationsRead(customerId: string) {
    await this.notifModel.updateMany(
      { recipientType: 'customer', recipientId: new Types.ObjectId(customerId) },
      { $addToSet: { readBy: new Types.ObjectId(customerId) } },
    );
    return { readAll: true };
  }

  // ==================== CUSTOMER CHAT ====================

  async startConversation(input: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    initialMessage: string;
    relatedOrderNumber?: string;
    relatedProductSlug?: string;
  }) {
    const guestSessionId = randomUUID();
    const now = new Date();

    const conv = await this.convModel.create({
      customerId: input.customerId ? new Types.ObjectId(input.customerId) : undefined,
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

  async getAuthenticatedCustomerConversation(customerId: string, customerPhone: string) {
    const conv = await this.convModel
      .findOne({
        $or: [
          { customerId: new Types.ObjectId(customerId) },
          { customerPhone },
        ],
      })
      .sort({ lastMessageAt: -1 })
      .exec();
    if (!conv) {
      return { conversation: null, messages: [] };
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

  async getCustomerConversation(
    conversationId: string,
    auth: { guestSessionId?: string; customerId?: string; customerPhone?: string },
  ) {
    const ownerOr: Record<string, unknown>[] = [];
    if (auth.customerId) ownerOr.push({ customerId: new Types.ObjectId(auth.customerId) });
    if (auth.customerPhone) ownerOr.push({ customerPhone: auth.customerPhone });
    if (!auth.customerId && auth.guestSessionId) {
      ownerOr.push({ guestSessionId: auth.guestSessionId });
    }
    if (ownerOr.length === 0) {
      throw new AppException('FORBIDDEN', 'غير مصرح بالوصول لهذه المحادثة', HttpStatus.FORBIDDEN);
    }

    const conv = await this.convModel
      .findOne({ _id: conversationId, $or: ownerOr })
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
    auth: { guestSessionId?: string; customerId?: string; customerPhone?: string },
    text: string,
    replyTo?: { messageId: string; text: string; senderType: 'customer' | 'admin' | 'support' },
  ) {
    const ownerOr: Record<string, unknown>[] = [];
    if (auth.customerId) ownerOr.push({ customerId: new Types.ObjectId(auth.customerId) });
    if (auth.customerPhone) ownerOr.push({ customerPhone: auth.customerPhone });
    if (!auth.customerId && auth.guestSessionId) {
      ownerOr.push({ guestSessionId: auth.guestSessionId });
    }
    const conv =
      ownerOr.length > 0
        ? await this.convModel.findOne({ _id: conversationId, $or: ownerOr }).exec()
        : null;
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
      replyTo: replyTo || undefined,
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

  async markCustomerRead(
    conversationId: string,
    auth: { guestSessionId?: string; customerId?: string; customerPhone?: string },
  ) {
    const ownerOr: Record<string, unknown>[] = [];
    if (auth.customerId) ownerOr.push({ customerId: new Types.ObjectId(auth.customerId) });
    if (auth.customerPhone) ownerOr.push({ customerPhone: auth.customerPhone });
    if (!auth.customerId && auth.guestSessionId) {
      ownerOr.push({ guestSessionId: auth.guestSessionId });
    }
    if (ownerOr.length > 0) {
      await this.convModel.updateOne(
        { _id: conversationId, $or: ownerOr },
        { $set: { unreadCountCustomer: 0 } },
      );
    }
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
    replyTo?: { messageId: string; text: string; senderType: 'customer' | 'admin' | 'support' },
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
      replyTo: replyTo || undefined,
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

    // Notify customer (persisted if registered + live toast via Socket.IO)
    try {
      await this.notifyCustomerByUserOrPhone({
        userId: conv.customerId?.toString(),
        phone: conv.customerPhone,
        conversationId: convDto.id,
        type: 'new_message',
        title: 'رسالة جديدة من دعم حاجاتي',
        body: text.slice(0, 100),
        route: '/notifications?openChat=1',
        data: { conversationId: convDto.id },
      });
    } catch {
      // non-blocking
    }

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
      replyTo: doc.replyTo
        ? {
            messageId: doc.replyTo.messageId,
            text: doc.replyTo.text,
            senderType: doc.replyTo.senderType,
          }
        : undefined,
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

  private toCustomerNotificationDto(
    doc: NotificationDocument,
    customerId: string,
  ): CustomerNotificationDto {
    const timestamps = doc as unknown as { createdAt?: Date };
    const type =
      doc.type === 'order_status' || doc.type === 'new_message'
        ? doc.type
        : 'system';
    return {
      id: doc._id.toString(),
      type,
      title: doc.title,
      body: doc.body,
      route: doc.data?.route || '/notifications',
      data: doc.data ?? {},
      isRead: doc.readBy.some((r) => r.toString() === customerId),
      createdAt: (timestamps.createdAt ?? new Date()).toISOString(),
    };
  }
}
