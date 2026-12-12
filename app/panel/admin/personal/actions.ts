"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | null;

export async function createStaff(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireRole(["owner"]);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const role = String(form.get("role") ?? "");
  if (!["kitchen", "waiter", "owner"].includes(role)) return { error: "Rol no válido" };
  if (password.length < 6) return { error: "La contraseña debe tener al menos 6 caracteres" };

  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: error?.message.includes("already") ? "Ese correo ya está registrado" : error?.message ?? "Error" };
  const ins = await admin.from("staff").insert({ user_id: data.user.id, restaurant_id: s.restaurant.id, role, name, email });
  if (ins.error) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: ins.error.message };
  }
  revalidatePath("/panel/admin/personal");
  return { ok: `Usuario ${email} creado` };
}

export async function deleteStaff(userId: string) {
  const s = await requireRole(["owner"]);
  if (userId === s.userId) return;
  const admin = supabaseAdmin();
  const { data } = await admin.from("staff").select("restaurant_id").eq("user_id", userId).single();
  if (data?.restaurant_id !== s.restaurant.id) return;
  await admin.auth.admin.deleteUser(userId);
  revalidatePath("/panel/admin/personal");
}

export async function resetPassword(userId: string, password: string): Promise<FormState> {
  const s = await requireRole(["owner"]);
  if (password.length < 6) return { error: "Mínimo 6 caracteres" };
  const admin = supabaseAdmin();
  const { data } = await admin.from("staff").select("restaurant_id").eq("user_id", userId).single();
  if (data?.restaurant_id !== s.restaurant.id) return { error: "No permitido" };
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  return error ? { error: error.message } : { ok: "Contraseña cambiada" };
}

export async function updateRestaurant(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireRole(["owner"]);
  const supabase = await supabaseServer();
  const { error } = await supabase
    .from("restaurants")
    .update({
      name: String(form.get("name") ?? "").trim() || s.restaurant.name,
      phone: String(form.get("phone") ?? "").trim(),
      address: String(form.get("address") ?? "").trim(),
    })
    .eq("id", s.restaurant.id);
  revalidatePath("/panel", "layout");
  return error ? { error: error.message } : { ok: "Datos guardados" };
}
