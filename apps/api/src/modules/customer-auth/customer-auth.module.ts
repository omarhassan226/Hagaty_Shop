import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../../schemas/user.schema';
import {
  RefreshSession,
  RefreshSessionSchema,
} from '../../schemas/refresh-session.schema';
import { Address, AddressSchema } from '../../schemas/address.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import {
  CustomerProfile,
  CustomerProfileSchema,
} from '../../schemas/customer-profile.schema';
import {
  Conversation,
  ConversationSchema,
} from '../../schemas/conversation.schema';
import { RealtimeModule } from '../realtime/realtime.module';
import { CustomerAuthController } from './customer-auth.controller';
import {
  CustomerAuthGuard,
  OptionalCustomerAuthGuard,
} from './customer-auth.guard';
import { CustomerAuthService } from './customer-auth.service';

@Module({
  imports: [
    JwtModule.register({}),
    RealtimeModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: RefreshSession.name, schema: RefreshSessionSchema },
      { name: Address.name, schema: AddressSchema },
      { name: Order.name, schema: OrderSchema },
      { name: CustomerProfile.name, schema: CustomerProfileSchema },
      { name: Conversation.name, schema: ConversationSchema },
    ]),
  ],
  controllers: [CustomerAuthController],
  providers: [
    CustomerAuthService,
    CustomerAuthGuard,
    OptionalCustomerAuthGuard,
  ],
  exports: [CustomerAuthGuard, OptionalCustomerAuthGuard, JwtModule],
})
export class CustomerAuthModule {}
