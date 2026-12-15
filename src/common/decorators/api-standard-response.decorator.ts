import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';

/**
 * Use in place of @ApiOkResponse({ type: SomeDto }) on any endpoint that
 * returns a single object wrapped by ResponseInterceptor.
 *
 * `status` defaults to 200 - pass 201 explicitly for @Post() routes that
 * don't override the status with @HttpCode(), since Nest's default for
 * POST is 201 Created, not 200. Getting this wrong doesn't break the
 * actual response (the interceptor reads the real status off the
 * response object), it only makes the *documented* status code lie.
 *
 * Example:
 *   @ApiStandardResponse(AuthTokensResponseDto, 201)
 *   @Post('register')
 *   register(@Body() dto: RegisterDto) { ... }
 *
 *   @ApiStandardResponse(UserResponseDto) // defaults to 200, correct for GET
 *   @Get('me')
 *   getCurrentUser() { ... }
 */
export function ApiStandardResponse<TModel extends Type<unknown>>(
  model: TModel,
  status = 200,
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      schema: {
        allOf: [
          {
            type: 'object',
            properties: {
              success: { type: 'boolean', example: true },
              statusCode: { type: 'number', example: status },
              data: { $ref: getSchemaPath(model) },
              meta: {
                type: 'object',
                properties: {
                  timestamp: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        ],
      },
    }),
  );
}

/**
 * Use in place of @ApiOkResponse({ type: SomeDto, isArray: true }) on any
 * endpoint that returns an array wrapped by ResponseInterceptor - includes
 * meta.count in the documented schema.
 *
 * Same `status` caveat as ApiStandardResponse above.
 *
 * Example:
 *   @ApiStandardArrayResponse(OrganizationResponseDto)
 *   @Get()
 *   findAll() { ... }
 */
export function ApiStandardArrayResponse<TModel extends Type<unknown>>(
  model: TModel,
  status = 200,
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      schema: {
        allOf: [
          {
            type: 'object',
            properties: {
              success: { type: 'boolean', example: true },
              statusCode: { type: 'number', example: status },
              data: {
                type: 'array',
                items: { $ref: getSchemaPath(model) },
              },
              meta: {
                type: 'object',
                properties: {
                  count: { type: 'number' },
                  timestamp: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        ],
      },
    }),
  );
}

/**
 * Use for paginated endpoints whose service returns
 * `{ items, total, page, limit, pages }`. ResponseInterceptor flattens that
 * into `data: items` plus pagination fields in `meta`.
 */
export function ApiPaginatedResponse<TModel extends Type<unknown>>(
  model: TModel,
  status = 200,
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      schema: {
        allOf: [
          {
            type: 'object',
            properties: {
              success: { type: 'boolean', example: true },
              statusCode: { type: 'number', example: status },
              data: {
                type: 'array',
                items: { $ref: getSchemaPath(model) },
              },
              meta: {
                type: 'object',
                properties: {
                  count: { type: 'number' },
                  total: { type: 'number' },
                  page: { type: 'number' },
                  limit: { type: 'number' },
                  pages: { type: 'number' },
                  timestamp: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        ],
      },
    }),
  );
}

export function ApiCursorPaginatedResponse<TModel extends Type<unknown>>(
  model: TModel,
  status = 200,
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      schema: {
        allOf: [
          {
            type: 'object',
            properties: {
              success: { type: 'boolean', example: true },
              statusCode: { type: 'number', example: status },
              data: {
                type: 'array',
                items: { $ref: getSchemaPath(model) },
              },
              meta: {
                type: 'object',
                properties: {
                  count: { type: 'number' },
                  nextCursor: { type: 'string', nullable: true },
                  hasMore: { type: 'boolean' },
                  timestamp: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        ],
      },
    }),
  );
}
