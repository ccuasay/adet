import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule); //uncommented
  const port = process.env.PORT || 3000;
  app.enableCors();
  await app.listen(port);
  console.log(`Server listening on http://localhost:${port}`);
}

bootstrap();
