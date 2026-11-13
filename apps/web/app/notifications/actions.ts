"use server";
import {revalidatePath}from"next/cache";import{mutateApi}from"../../lib/api";
export async function readNotification(id:string){await mutateApi(`/notifications/${encodeURIComponent(id)}/read`,"PATCH",{});revalidatePath("/notifications");}
export async function readAllNotifications(){await mutateApi("/notifications/read-all","POST",{});revalidatePath("/notifications");}
