import { Body, Controller, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, MinLength } from "class-validator";
import { ClientMobileSessionService } from "./client-mobile-session.service";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

class MobileLoginDto {
  @Transform(trim)
  @IsEmail()
  correo!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

class MobileRefreshDto {
  @IsString()
  @MinLength(30)
  refreshToken!: string;
}

/** Autenticación y rotación de sesiones exclusivas para cuentas CLIENT. */
@ApiTags("client-mobile-auth")
@Controller("client-auth/mobile")
export class ClientMobileAuthController {
  constructor(private readonly sessions: ClientMobileSessionService) {}

  @Post("login")
  login(@Body() body: MobileLoginDto) {
    return this.sessions.login(body.correo, body.password);
  }

  @Post("refresh")
  refresh(@Body() body: MobileRefreshDto) {
    return this.sessions.refresh(body.refreshToken);
  }

  @Post("logout")
  logout(@Body() body: MobileRefreshDto) {
    return this.sessions.logout(body.refreshToken);
  }
}
