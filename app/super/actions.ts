"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type FormState = { error?: string; ok?: string } | null;

async function requireSuper() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.isSuper) redirect("/panel");
  return s;
}

function slugify(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40);
}

export async function createRestaurant(_: FormState, form: FormData): Promise<FormState> {
  await requireSuper();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const ownerName = String(form.get("owner_name") ?? "").trim();
  const tables = Math.max(0, Math.min(100, Number(form.get("tables") ?? 0)));
  const plan = String(form.get("plan") ?? "basico");
  if (!name) return { error: "Falta el nombre del restaurante" };
  if (password.length < 6) return { error: "La contraseña debe tener al menos 6 caracteres" };

  const admin = supabaseAdmin();
  const slug = `${slugify(name) || "restaurante"}-${Math.random().toString(36).slice(2, 6)}`;
  const { data: rest, error: e1 } = await admin
    .from("restaurants")
    .insert({ name, slug, plan, phone: String(form.get("phone") ?? "").trim() })
    .select("id")
    .single();
  if (e1 || !rest) return { error: e1?.message ?? "No se pudo crear" };

  const { data: user, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e2 || !user.user) {
    await admin.from("restaurants").delete().eq("id", rest.id);
    return { error: e2?.message.includes("already") ? "Ese correo ya está registrado" : e2?.message ?? "Error" };
  }
  await admin.from("staff").insert({ user_id: user.user.id, restaurant_id: rest.id, role: "owner", name: ownerName, email });
  if (tables > 0) {
    await admin.from("tables").insert(Array.from({ length: tables }, (_, i) => ({ restaurant_id: rest.id, name: `Mesa ${i + 1}` })));
  }
  revalidatePath("/super");
  return { ok: `Restaurante "${name}" creado. El dueño entra con ${email}` };
}

export async function setRestaurantActive(id: string, active: boolean) {
  await requireSuper();
  await supabaseAdmin().from("restaurants").update({ active }).eq("id", id);
  revalidatePath("/super");
}
