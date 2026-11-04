import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PrismaService } from "./prisma.service";
import { HealthController } from "./health.controller";
import { AuthController } from "./auth/auth.controller";
import { AuthService } from "./auth/auth.service";
import { AuthGuard } from "./auth/auth.guard";
import { ProjectsController } from "./projects/projects.controller";
import { TasksController } from "./tasks/tasks.controller";
import { ClientsController } from "./clients/clients.controller";
import { AuditService } from "./audit.service";

@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET ?? "", signOptions: { expiresIn: "15m" } })],
  controllers: [HealthController, AuthController, ClientsController, ProjectsController, TasksController],
  providers: [PrismaService, AuthService, AuthGuard, AuditService],
})
export class AppModule {}
