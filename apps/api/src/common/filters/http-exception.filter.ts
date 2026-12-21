import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { ApiErrorCode, ApiErrorDetail, ApiErrorResponse } from '@hagaty/shared-types';
import type { RequestWithId } from '../middleware/request-id.middleware';

export class AppException extends HttpException {
  constructor(
    public readonly errorCode: ApiErrorCode,
    message: string,
    status: HttpStatus,
    public readonly details?: ApiErrorDetail[],
  ) {
    super({ code: errorCode, message, details }, status);
  }
}

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const requestId = request.requestId;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ApiErrorCode = 'INTERNAL_ERROR';
    let message = 'حدث خطأ غير متوقع، يرجى المحاولة لاحقًا';
    let details: ApiErrorDetail[] | undefined;

    if (exception instanceof AppException) {
      status = exception.getStatus();
      code = exception.errorCode;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (status === HttpStatus.UNAUTHORIZED) code = 'UNAUTHORIZED';
      else if (status === HttpStatus.FORBIDDEN) code = 'FORBIDDEN';
      else if (status === HttpStatus.NOT_FOUND) code = 'NOT_FOUND';
      else if (status === HttpStatus.TOO_MANY_REQUESTS) code = 'RATE_LIMITED';
      else if (status === HttpStatus.BAD_REQUEST) code = 'VALIDATION_ERROR';

      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object' && 'message' in body) {
        const msg = (body as { message?: unknown }).message;
        if (typeof msg === 'string') message = msg;
        else if (Array.isArray(msg)) {
          message = 'يرجى مراجعة البيانات المدخلة';
          details = msg.map((m) => ({ message: String(m) }));
        }
      }
    } else {
      this.logger.error(
        JSON.stringify({
          level: 'error',
          requestId,
          path: request.url,
          method: request.method,
          error: exception instanceof Error ? exception.message : 'Unknown error',
        }),
      );
    }

    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    };

    response.status(status).json(payload);
  }
}
