import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { IsEmail, IsString, MinLength } from "class-validator";
import type { Request } from "express";
import { AuthService } from "./auth.service";
import { AuthGuard, type AuthUser } from "./auth.guard";

class LoginDto {
  @IsEmail() correo!: string;
  @IsString() @MinLength(1) password!: string;
}
class RefreshDto { @IsString() @MinLength(30) refreshToken!: string; }
@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post("login") login(@Body() body: LoginDto) { return this.auth.login(body.correo, body.password); }
  @Post("refresh") refresh(@Body() body: RefreshDto) { return this.auth.refresh(body.refreshToken); }
  @Post("logout") logout(@Body() body: RefreshDto) { return this.auth.logout(body.refreshToken); }
  @Get("me") @ApiBearerAuth() @UseGuards(AuthGuard)
  me(@Req() req: Request & { user: AuthUser }) { return req.user; }
}
