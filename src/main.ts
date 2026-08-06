import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe, INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app: INestApplication = await NestFactory.create(AppModule, {
    // Required by the gateway webhook handlers, which verify the signature
    // over the exact bytes the gateway sent (req.rawBody).
    rawBody: true,
  });

  const allowedOrigins: string[] = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'https://symbraz-frontend.vercel.app',
    'https://symbraz-api.onrender.com',
  ];

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // allow requests with no origin (curl, Postman, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Not allowed by CORS: ${origin}`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Symbraz Connect API')
    .setDescription(
      'API surface for Symbraz Connect. Endpoints are grouped by module (Auth, Users, ' +
        'Organizations, ...). Most endpoints require a Bearer access token, obtained from ' +
        '/auth/login or /auth/register, use the Authorize button below to set it once for ' +
        'this whole page.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Paste the accessToken returned by /auth/login or /auth/register',
      },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  const endpointCount = Object.values(document.paths).reduce(
    (total, pathItem) =>
      total +
      Object.keys(pathItem).filter((key) =>
        ['get', 'post', 'put', 'patch', 'delete'].includes(key),
      ).length,
    0,
  );

  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: `Symbraz Connect API (${endpointCount} endpoints)`,
    customCss: `
      .swagger-ui .topbar { display: flex; align-items: center; }
      .endpoint-count-badge {
        background: #135336;
        color: #fff;
        font-weight: 600;
        font-size: 13px;
        padding: 4px 10px;
        border-radius: 12px;
        margin-left: auto;
        margin-right: 16px;
      }
    `,
    customJsStr: `
      (function () {
        function injectBadge() {
          const topbar = document.querySelector('.swagger-ui .topbar');
          if (!topbar) return false;
          if (topbar.querySelector('.endpoint-count-badge')) return true;
          const badge = document.createElement('span');
          badge.className = 'endpoint-count-badge';
          badge.textContent = '${endpointCount} endpoints';
          topbar.appendChild(badge);
          return true;
        }

        let attempts = 0;
        const interval = setInterval(function () {
          attempts++;
          if (injectBadge() || attempts > 50) {
            clearInterval(interval);
          }
        }, 100);
      })();
    `,
  });

  console.log(`Computed endpoint count: ${endpointCount}`);
  await app.listen(process.env.PORT ?? 3000);

  const logger = new Logger('Bootstrap');
  logger.log(`📚 API docs available at: ${await app.getUrl()}/docs`);
}
void bootstrap();
