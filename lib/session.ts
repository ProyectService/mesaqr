import "server-only";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role = "owner" | "kitchen" | "waiter";

export type Session = {
  userId: string;
  email: string;
  isSuper: boolean;
  staff: { restaurant_id: string; role: Role; name: string } | null;
  restaurant: { id: string; name: string; currency: string; timezone: string } | null;
};

export async function getSession(): Promise<Session | null> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: staff }, { data: sup }] = await Promise.all([
    supabase.from("staff").select("restaurant_id, role, name").eq("user_id", user.id).maybeSingle(),
    supabase.from("super_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  let restaurant = null;
  if (staff) {
    const { data } = await supabase
      .from("restaurants")
      .select("id, name, currency, timezone")
      .eq("id", staff.restaurant_id)
      .single();
    restaurant = data;
  }
  return { userId: user.id, email: user.email ?? "", isSuper: !!sup, staff, restaurant };
}

export async function requireRole(roles: Role[]) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.staff || !roles.includes(s.staff.role) || !s.restaurant) redirect("/panel");
  return s as Session & { staff: NonNullable<Session["staff"]>; restaurant: NonNullable<Session["restaurant"]> };
}

export function homeFor(s: Session) {
  if (s.staff?.role === "owner") return "/panel/admin";
  if (s.staff?.role === "kitchen") return "/panel/cocina";
  if (s.staff?.role === "waiter") return "/panel/meseros";
  if (s.isSuper) return "/super";
  return "/login?error=sin-acceso";
}
