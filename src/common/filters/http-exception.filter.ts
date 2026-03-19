import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();

    const isValidationError = exception.getResponse() as any;
    const errorMsg = isValidationError?.message || exception.message;

    response.status(status).json({
      success: false,
      error: Array.isArray(errorMsg) ? errorMsg[0] : errorMsg,
      statusCode: status,
    });
  }
}
