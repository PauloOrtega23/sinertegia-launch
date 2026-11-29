import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { ArgumentMetadata, HttpException, ValidationPipe } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.guard";
import { TaskCollaborationController } from "./task-collaboration.controller";
import { TaskUpdateDto, TasksController } from "./tasks.controller";

const userId="1f66f896-7b98-4c49-a624-08e8095cd606";
const otherId="2f66f896-7b98-4c49-a624-08e8095cd606";
const projectId="3f66f896-7b98-4c49-a624-08e8095cd606";
const taskId="4f66f896-7b98-4c49-a624-08e8095cd606";
const dependencyId="5f66f896-7b98-4c49-a624-08e8095cd606";
const member:AuthUser={id:userId,nombre:"Integrante",correo:"member@example.test",roles:["INTEGRANTE"],puedeCrearProyectos:false};
const request=({user:member}) as never;

async function expectStatus(status:number,operation:()=>Promise<unknown>){await assert.rejects(operation,(error:unknown)=>error instanceof HttpException&&error.getStatus()===status);}

test("integrante que no es responsable principal no puede crear tareas",async()=>{
  const prisma={proyecto:{findUnique:async()=>({id:projectId,responsableId:otherId,fechaFinEstimada:null,miembros:[{usuarioId:userId}]})}};
  const controller=new TasksController(prisma as never,{} as never);
  await expectStatus(403,()=>controller.create({proyectoId:projectId,titulo:"Tarea"},request));
});

test("no permite completar una tarea con subtareas incompletas",async()=>{
  const prisma={tarea:{findUnique:async()=>({id:taskId,proyectoId:projectId,responsableId:userId,estado:"IN_PROGRESS",fechaInicio:null,fechaFinEstimada:null,proyecto:{responsableId:otherId,fechaFinEstimada:null,miembros:[{usuarioId:userId}]},colaboradores:[]}),count:async()=>1}};
  const controller=new TasksController(prisma as never,{} as never);
  await expectStatus(400,()=>controller.update(taskId,{estado:"COMPLETED"},request));
});

test("rechaza una dependencia circular",async()=>{
  const prisma={
    tarea:{findUnique:async()=>({id:taskId,proyectoId:projectId,responsableId:null,proyecto:{responsableId:userId},colaboradores:[]}),findFirst:async()=>({id:dependencyId,proyectoId:projectId})},
    tareaDependencia:{findMany:async()=>[{tareaId:dependencyId,dependeDeId:taskId}]},
  };
  const controller=new TaskCollaborationController(prisma as never,{} as never,{} as never);
  await expectStatus(400,()=>controller.addDependency(taskId,{dependeDeId:dependencyId},request));
});

test("la validación pública admite siete estados y rechaza el estado legado",async()=>{
  const validation=new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true});
  const metadata:ArgumentMetadata={type:"body",metatype:TaskUpdateDto};
  for(const estado of ["PENDING","ASSIGNED","IN_PROGRESS","PAUSED","IN_REVIEW","COMPLETED","CANCELLED"]){
    const value=await validation.transform({estado},metadata) as TaskUpdateDto;
    assert.equal(value.estado,estado);
  }
  await expectStatus(400,()=>validation.transform({estado:"LEGACY_BLOCKED"},metadata));
});


test("listar mis tareas incluye responsabilidades y colaboraciones", async () => {
  let captured: unknown;
  const prisma = {
    tarea: {
      findMany: async (args: { where: unknown }) => { captured = args.where; return []; },
      count: async () => 0,
    },
    $transaction: async (queries: Array<Promise<unknown>>) => Promise.all(queries),
  };
  const controller = new TasksController(prisma as never, {} as never);
  await controller.list({ mine: "true" }, request);
  assert.deepEqual((captured as { OR: unknown }).OR, [
    { responsableId: userId },
    { colaboradores: { some: { usuarioId: userId } } },
  ]);
});

test("se permite crear tarea sin responsable dentro de proyecto a cargo", async () => {
  const transactionClient = {
    tarea: { create: async ({ data }: { data: Record<string, unknown> }) => ({ id: taskId, ...data }) },
    tareaHistorial: { create: async () => ({ id: "h" }) },
  };
  const prisma = {
    proyecto: { findUnique: async () => ({ id: projectId, responsableId: userId, fechaFinEstimada: null, miembros: [{ usuarioId: userId }] }) },
    $transaction: async (fn: (tx: typeof transactionClient) => Promise<unknown>) => fn(transactionClient),
  };
  const controller = new TasksController(prisma as never, { record: async () => {} } as never);
  const task = await controller.create({ proyectoId: projectId, titulo: "Tarea de validación" }, request);
  assert.equal(task.estado, "PENDING");
  assert.equal(task.responsableId, undefined);
});
