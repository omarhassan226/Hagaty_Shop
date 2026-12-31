import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getEnv } from './config/env';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { HealthModule } from './modules/health/health.module';
import { AdminAuthModule } from './modules/admin-auth/admin-auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { CustomerAuthModule } from './modules/customer-auth/customer-auth.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { AiModule } from './modules/ai/ai.module';
import { EmailModule } from './modules/email/email.module';
import { VendorsModule } from './modules/vendors/vendors.module';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: () => {
        const env = getEnv();
        return {
          uri: env.MONGODB_URI,
          serverSelectionTimeoutMS: 8000,
        };
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    HealthModule,
    AdminAuthModule,
    CatalogModule,
    OrdersModule,
    AnalyticsModule,
    RealtimeModule,
    CustomerAuthModule,
    UploadsModule,
    AiModule,
    EmailModule,
    VendorsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
