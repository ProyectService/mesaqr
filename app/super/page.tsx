import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { money } from "@/lib/format";
import { NewRestaurantForm, ActiveToggle } from "./forms";

export default async function SuperPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.isSuper) redirect("/panel");
  const supabase = await supabaseServer();
  const monthStart = new Date(Date.now() - 30 * 86400e3).toISOString();
  const [{ data: rests }, { data: orders }, { data: staff }, { data: tables }] = await Promise.all([
    supabase.from("restaurants").select("id, name, plan, phone, active, created_at").order("created_at", { ascending: false }),
    supabase.from("orders").select("restaurant_id, total").neq("status", "cancelado").gte("created_at", monthStart).limit(50000),
    supabase.from("staff").select("restaurant_id, email, role"),
    supabase.from("tables").select("restaurant_id"),
  ]);
  const agg = (rid: string) => {
    const o = (orders ?? []).filter((x) => x.restaurant_id === rid);
    return { count: o.length, sales: o.reduce((a, x) => a + Number(x.total), 0) };
  };
  const active = (rests ?? []).filter((r) => r.active).length;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <span className="text-lg font-black text-brand-600">MesaQR <span className="text-sm font-semibold text-slate-500">· Super administrador</span></span>
          <div className="flex items-center gap-4 text-sm">
            {s.staff && <Link href="/panel">Mi panel</Link>}
            <form action={logout}><button className="text-slate-500">Salir</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 p-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <div className="card"><p className="text-sm text-slate-500">Restaurantes activos</p><p className="text-2xl font-black">{active}</p></div>
          <div className="card"><p className="text-sm text-slate-500">Pedidos (30 días)</p><p className="text-2xl font-black">{orders?.length ?? 0}</p></div>
          <div className="card"><p className="text-sm text-slate-500">Ventas procesadas (30 días)</p><p className="text-2xl font-black">{money((orders ?? []).reduce((a, x) => a + Number(x.total), 0))}</p></div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="card overflow-x-auto lg:col-span-2">
            <h2 className="font-bold">Restaurantes clientes</h2>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="py-2">Restaurante</th><th>Dueño</th><th>Plan</th><th>Mesas</th><th>Pedidos 30d</th><th>Ventas 30d</th><th></th></tr>
              </thead>
              <tbody>
                {(rests ?? []).map((r) => {
                  const a = agg(r.id);
                  return (
                    <tr key={r.id} className={`border-t border-slate-100 ${r.active ? "" : "opacity-50"}`}>
                      <td className="py-2 font-semibold">{r.name}<div className="text-xs font-normal text-slate-400">{r.phone}</div></td>
                      <td>{(staff ?? []).find((x) => x.restaurant_id === r.id && x.role === "owner")?.email}</td>
                      <td className="capitalize">{r.plan}</td>
                      <td>{(tables ?? []).filter((t) => t.restaurant_id === r.id).length}</td>
                      <td>{a.count}</td>
                      <td>{money(a.sales)}</td>
                      <td><ActiveToggle id={r.id} active={r.active} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <section className="card">
            <h2 className="font-bold">Dar de alta un restaurante</h2>
            <NewRestaurantForm />
          </section>
        </div>
      </main>
    </div>
  );
}
