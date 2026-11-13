import { Controller, Get, Query, Req, Res, StreamableFile, UseGuards } from "@nestjs/common";
import { IsOptional, IsString, IsUUID } from "class-validator";
import type { Request,Response } from "express";
import { ApiBearerAuth,ApiTags } from "@nestjs/swagger";
import { AuthGuard,type AuthUser } from "../auth/auth.guard";
import { ReportsService } from "./reports.service";
class ReportQueryDto{@IsOptional()@IsString()from?:string;@IsOptional()@IsString()to?:string;@IsOptional()@IsUUID()projectId?:string;}
@ApiTags("reports")@ApiBearerAuth()@UseGuards(AuthGuard)@Controller("reports")
export class ReportsController{constructor(private readonly reports:ReportsService){}
  @Get()get(@Query()query:ReportQueryDto,@Req()req:Request&{user:AuthUser}){return this.reports.build(req.user,query);}
  @Get("export.xlsx")async excel(@Query()query:ReportQueryDto,@Req()req:Request&{user:AuthUser},@Res({passthrough:true})res:Response){const data=await this.reports.build(req.user,query);const file=await this.reports.excel(data);res.setHeader("Content-Type","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");res.setHeader("Content-Disposition",`attachment; filename="sinertegia-report-${data.filters.from.slice(0,10)}.xlsx"`);return new StreamableFile(file);}
  @Get("export.pdf")async pdf(@Query()query:ReportQueryDto,@Req()req:Request&{user:AuthUser},@Res({passthrough:true})res:Response){const data=await this.reports.build(req.user,query);const file=await this.reports.pdf(data);res.setHeader("Content-Type","application/pdf");res.setHeader("Content-Disposition",`attachment; filename="sinertegia-report-${data.filters.from.slice(0,10)}.pdf"`);return new StreamableFile(file);}
}
