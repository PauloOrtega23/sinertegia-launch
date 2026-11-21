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
import { ClientManagementController } from "./clients/client-management.controller";
import { ClientAuthController } from "./clients/client-auth.controller";
import { AuditService } from "./audit.service";
import { DashboardController } from "./dashboard/dashboard.controller";
import { ClientFileStorageService } from "./clients/client-file-storage.service";
import { ClientAuthGuard } from "./clients/client-auth.guard";
import { ClientSessionController } from "./clients/client-session.controller";
import { UsersController } from "./users/users.controller";
import { TaskCollaborationController } from "./tasks/task-collaboration.controller";
import { ChatController } from "./chat/chat.controller";
import { ProductivityController } from "./productivity/productivity.controller";
import { AgendaController } from "./agenda/agenda.controller";
import { NotificationsController } from "./notifications/notifications.controller";
import { RequestsController } from "./requests/requests.controller";
import { ClientRequestsController } from "./requests/client-requests.controller";
import { ChatService } from "./chat/chat.service";
import { ChatGateway } from "./chat/chat.gateway";
import { ReportsController } from "./reports/reports.controller";
import { ReportsService } from "./reports/reports.service";
import { PasswordRecoveryController } from "./auth/password-recovery.controller";
import { PasswordResetDeliveryService } from "./auth/password-reset-delivery.service";
import { DeliverablesController } from "./deliverables/deliverables.controller";
import { MeetingsController, ClientMeetingsController } from "./meetings/meetings.controller";
import { ClientDeliverablesController } from "./deliverables/client-deliverables.controller";
import { ClientProjectsController } from "./clients/client-projects.controller";
import { ClientPasswordRecoveryController } from "./clients/client-password-recovery.controller";
import { ClientMobileAuthController } from "./mobile/client-mobile-auth.controller";
import { ClientMobileSessionService } from "./mobile/client-mobile-session.service";
import { ClientNotificationsController } from "./notifications/client-notifications.controller";

@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET ?? "", signOptions: { expiresIn: "15m" } })],
  controllers: [HealthController, AuthController, PasswordRecoveryController, ClientsController, ClientManagementController, ClientAuthController, ClientMobileAuthController, ClientSessionController, ProjectsController, TasksController, TaskCollaborationController, DashboardController, UsersController, ChatController, ProductivityController, AgendaController, NotificationsController, ClientNotificationsController, RequestsController, ClientRequestsController, ReportsController, DeliverablesController, MeetingsController, ClientMeetingsController, ClientDeliverablesController, ClientProjectsController, ClientPasswordRecoveryController],
  providers: [PrismaService, AuthService, AuthGuard, AuditService, ClientFileStorageService, ClientAuthGuard, ClientMobileSessionService, ChatService, ChatGateway, ReportsService, PasswordResetDeliveryService],
})
export class AppModule {}
