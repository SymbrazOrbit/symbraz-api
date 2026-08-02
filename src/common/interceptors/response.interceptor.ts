import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: true;
  statusCode: number;
  data: T;
  meta?: {
    count?: number;
    timestamp: string;
    [key: string]: unknown;
  };
}

/**
 * Wraps every successful controller response in a standard envelope:
 *
 *   { success, statusCode, data, meta }
 *
 * - Arrays get `meta.count` set automatically.
 * - If a service already returns a paginated shape like
 *   { items: T[], total, page, pageSize }, that's detected and
 *   normalized into `data: items` + `meta: { total, page, pageSize }`
 *   instead of double-nesting it.
 * - Does NOT touch error responses - those go through your existing
 *   exception filters untouched, so ErrorResponseDto stays as-is.
 * - Does NOT touch 204 No Content responses (e.g. logout) - wrapping
 *   an empty body would just produce a body where none should exist.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T> | T
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T> | T> {
    const response = context.switchToHttp().getResponse();
    const statusCode = response.statusCode;

    return next.handle().pipe(
      map((payload) => {
        // Let 204s (logout, deletes with no body) pass through untouched.
        if (statusCode === 204 || payload === undefined) {
          return payload;
        }

        // Detect an already-paginated shape and flatten it instead of
        // nesting { data: { items: [...] } }.
        if (
          payload &&
          typeof payload === 'object' &&
          Array.isArray((payload as any).items)
        ) {
          const { items, ...paginationMeta } = payload as any;
          return {
            success: true,
            statusCode,
            data: items,
            meta: {
              count: items.length,
              timestamp: new Date().toISOString(),
              ...paginationMeta, // total, page, pageSize, etc.
            },
          };
        }

        const meta: ApiResponse<T>['meta'] = {
          timestamp: new Date().toISOString(),
        };

        if (Array.isArray(payload)) {
          meta.count = payload.length;
        }

        return {
          success: true,
          statusCode,
          data: payload,
          meta,
        };
      }),
    );
  }
}
