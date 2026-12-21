import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import type { ApiSuccessResponse } from '@hagaty/shared-types';
import type { RequestWithId } from '../middleware/request-id.middleware';

@Injectable()
export class ResponseEnvelopeInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    const request = context.switchToHttp().getRequest<RequestWithId>();
    const requestId = request.requestId;

    return next.handle().pipe(
      map((data) => ({
        success: true as const,
        data,
        meta: requestId ? { requestId } : undefined,
      })),
    );
  }
}
