import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Conversation,
  ConversationSchema,
} from '../../schemas/conversation.schema';
import { Message, MessageSchema } from '../../schemas/message.schema';
import {
  Notification,
  NotificationSchema,
} from '../../schemas/notification.schema';
import { User, UserSchema } from '../../schemas/user.schema';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminRealtimeController } from './admin-realtime.controller';
import { PublicChatController } from './public-chat.controller';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';

@Module({
  imports: [
    AdminAuthModule,
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [PublicChatController, AdminRealtimeController],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
