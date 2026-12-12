import { requireRole } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { StaffForm, StaffRow, RestaurantForm } from "./forms";

const ROLE_LABEL = { owner: "Administrador", kitchen: "Cocina", waiter: "Mesero" } as const;

export default async function StaffPage() {
  const s = await requireRole(["owner"]);
  const supabase = await supabaseServer();
  const [{ data: staff }, { data: rest }] = await Promise.all([
    supabase.from("staff").select("user_id, name, email, role").order("created_at"),
    supabase.from("restaurants").select("name, phone, address").eq("id", s.restaurant.id).single(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Personal y ajustes</h1>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="font-bold">Usuarios del restaurante</h2>
          <p className="text-sm text-slate-500">Cada persona entra con su correo y contraseña. Cocina solo ve la pantalla de cocina; meseros solo su panel.</p>
          <div className="mt-3 divide-y divide-slate-100">
            {(staff ?? []).map((u) => (
              <StaffRow key={u.user_id} userId={u.user_id} isMe={u.user_id === s.userId}
                name={u.name} email={u.email ?? ""} role={ROLE_LABEL[u.role as keyof typeof ROLE_LABEL]} />
            ))}
          </div>
        </section>
        <section className="card">
          <h2 className="font-bold">Agregar usuario</h2>
          <StaffForm />
        </section>
      </div>
      <section className="card max-w-xl">
        <h2 className="font-bold">Datos del restaurante</h2>
        <RestaurantForm name={rest?.name ?? ""} phone={rest?.phone ?? ""} address={rest?.address ?? ""} />
      </section>
    </div>
  );
}
