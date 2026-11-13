import "dotenv/config";
import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { json, urlencoded } from "express";
import { AppModule } from "./app.module";

async function bootstrap() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith("replace-with")) {
    throw new Error("Configura JWT_SECRET con al menos 32 caracteres aleatorios en apps/api/.env");
  }
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  // Base64 adds overhead to the 10 MB private-file limit.
  app.use(json({ limit: "14mb" }));
  app.use(urlencoded({ extended: true, limit: "14mb" }));
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? "http://localhost:3000" });
  const config = new DocumentBuilder().setTitle("Sinertegia Launch API").setVersion("0.1").addBearerAuth().build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT ?? 4000), "0.0.0.0");
}
bootstrap();
