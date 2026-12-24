import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  checkoutQuoteSchema,
  createOrderSchema,
  trackOrderSchema,
  validateCartSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { OrdersService } from './orders.service';

@Controller()
export class PublicOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('cart/validate')
  @HttpCode(HttpStatus.OK)
  validateCart(@Body() body: unknown) {
    const parsed = validateCartSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'بيانات السلة غير صالحة',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.validateCart(parsed.data.items);
  }

  @Post('checkout/quote')
  @HttpCode(HttpStatus.OK)
  quoteCheckout(@Body() body: unknown) {
    const parsed = checkoutQuoteSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات السلة والمحافظة',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.quoteCheckout(
      parsed.data.items,
      parsed.data.governorate,
      parsed.data.couponCode,
      parsed.data.shareCount ?? 0,
    );
  }

  @Post('orders')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  createOrder(
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات الطلب والعنوان',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.createOrder(parsed.data, idempotencyKey);
  }

  @Post('orders/track')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  trackOrder(@Body() body: unknown) {
    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى إدخال رقم الطلب ورقم الموبايل بشكل صحيح',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.trackOrder(parsed.data);
  }
}
