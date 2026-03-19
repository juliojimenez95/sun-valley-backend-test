import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  success: boolean;
  data: T;
  message: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map(data => {
        // Handle specific return structures where message or success is modified by the controller
        const message = data?.message || 'Operation successful';
        const rawData = data?.data !== undefined ? data.data : data;
        
        return {
          success: true,
          data: rawData,
          message,
        };
      }),
    );
  }
}
