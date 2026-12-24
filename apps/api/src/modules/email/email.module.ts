import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import {
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
} from '../../schemas/newsletter-subscriber.schema';
import {
  EmailCampaignLog,
  EmailCampaignLogSchema,
} from '../../schemas/email-campaign-log.schema';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { EmailService } from './email.service';
import { EmailController } from './email.controller';

@Global()
@Module({
  imports: [
    AdminAuthModule,
    MongooseModule.forFeature([
      { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema },
      { name: EmailCampaignLog.name, schema: EmailCampaignLogSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [EmailController],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
