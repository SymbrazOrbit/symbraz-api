# API Response Conventions

All successful responses pass through `ResponseInterceptor` and use the same envelope:

```json
{
  "success": true,
  "statusCode": 200,
  "data": {},
  "meta": {
    "timestamp": "2026-01-01T00:00:00.000Z"
  }
}
```

## Swagger decorators

Use the shared decorators from `src/common/decorators/api-standard-response.decorator.ts` instead of `@ApiOkResponse`.

- `@ApiStandardResponse(Model)` documents a single object in `data`. It defaults to status `200`; pass `201` for `POST` routes that do not override the status.
- `@ApiStandardArrayResponse(Model)` documents an array in `data` with `meta.count`.
- `@ApiPaginatedResponse(Model)` documents paginated endpoints that return `{ items, total, page, limit, pages }` from the service. The interceptor flattens `items` into `data` and moves pagination fields into `meta`.

```ts
@Get('me')
@ApiStandardResponse(UserResponseDto)
getMe() {}

@Post()
@ApiStandardResponse(WidgetResponseDto, 201)
create(@Body() dto: CreateWidgetDto) {}

@Get()
@ApiPaginatedResponse(WidgetResponseDto)
list(@Query() query: ListWidgetsQueryDto) {}
```

## Status codes

- `GET`, `PATCH`, and other non-create actions return `200`.
- `POST` endpoints that create resources or initiate actions return `201`, matching Nest's default. Use `201` in the decorator unless the handler explicitly sets another status.
- Error responses are documented with `ApiResponse` and `ErrorResponseDto` and use the existing error envelope.

## Response shapes and privacy

- Do not return TypeORM entities directly from public or cross-user endpoints when they include relationships or sensitive columns.
- Use response DTOs and explicit mappers. Keep `passwordHash` out of every response and do not expose another user's `email` or `phone`.
- Summaries for related users use `UserSummaryDto` (`id`, `displayName`, `photoUrl`) or a purpose-built public profile DTO.
- Paginated service results use `{ items, total, page, limit, pages }`; do not wrap that object manually.
