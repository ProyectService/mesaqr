import Link from "next/link";
import { requireRole } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { money, STATUS_COLOR, STATUS_LABEL } from "@/lib/format";
import { dayKey, dayLabel, startOfDayInTz } from "@/lib/dates";
import LiveRefresh from "./LiveRefresh";

const RANGES = { hoy: { label: "Hoy", days: 0 }, semana: { label: "7 días", days: 6 }, mes: { label: "30 días", days: 29 } } as const;

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const s = await requireRole(["owner"]);
  const { r } = await searchParams;
  const rangeKey = (r && r in RANGES ? r : "hoy") as keyof typeof RANGES;
  const range = RANGES[rangeKey];
  const tz = s.restaurant.timezone;
  const cur = s.restaurant.currency;
  const supabase = await supabaseServer();

  const chartDays = Math.max(range.days, 6);
  const since = startOfDayInTz(tz, chartDays).toISOString();
  const rangeStart = startOfDayInTz(tz, range.days).getTime();

  const [{ data: ordersRaw }, { count: pendingCalls }, { count: tableCount }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, status, table_name, total, paid, created_at, order_items(name, quantity, unit_price)")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase.from("waiter_calls").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    supabase.from("tables").select("id", { count: "exact", head: true }).eq("active", true),
  ]);
  const all = (ordersRaw ?? []).filter((o) => o.status !== "cancelado");
  const inRange = all.filter((o) => new Date(o.created_at).getTime() >= rangeStart);

  const sales = inRange.reduce((sum, o) => sum + Number(o.total), 0);
  const collected = inRange.filter((o) => o.paid).reduce((sum, o) => sum + Number(o.total), 0);
  const avg = inRange.length ? sales / inRange.length : 0;
  const active = all.filter((o) => ["nuevo", "preparando", "listo"].includes(o.status)).length;

  const top = Object.entries(
    inRange.flatMap((o) => o.order_items).reduce<Record<string, { qty: number; amount: number }>>((acc, i) => {
      acc[i.name] ??= { qty: 0, amount: 0 };
      acc[i.name].qty += i.quantity;
      acc[i.name].amount += i.quantity * Number(i.unit_price);
      return acc;
    }, {}),
  ).sort((a, b) => b[1].qty - a[1].qty).slice(0, 8);

  const days = Array.from({ length: chartDays + 1 }, (_, i) => dayKey(new Date(startOfDayInTz(tz, chartDays - i).getTime() + 12 * 3600e3), tz));
  const perDay = Object.fromEntries(days.map((d) => [d, 0]));
  all.forEach((o) => { const k = dayKey(o.created_at, tz); if (k in perDay) perDay[k] += Number(o.total); });
  const maxDay = Math.max(1, ...Object.values(perDay));

  const stats = [
    { label: "Ventas", value: money(sales, cur) },
    { label: "Pedidos", value: String(inRange.length) },
    { label: "Ticket promedio", value: money(avg, cur) },
    { label: "Cobrado", value: money(collected, cur) },
  ];

  return (
    <div className="space-y-6">
      <LiveRefresh restaurantId={s.restaurant.id} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Dashboard</h1>
        <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
          {Object.entries(RANGES).map(([k, v]) => (
            <Link key={k} href={`?r=${k}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${k === rangeKey ? "bg-brand-600 text-white" : "text-slate-600"}`}>
              {v.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((st) => (
          <div key={st.label} className="card">
            <p className="text-sm text-slate-500">{st.label}</p>
            <p className="mt-1 text-2xl font-black">{st.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/panel/cocina" className="card flex-1 p-3">👨‍🍳 <b>{active}</b> pedidos en curso</Link>
        <Link href="/panel/meseros" className="card flex-1 p-3">🙋 <b>{pendingCalls ?? 0}</b> llamadas pendientes</Link>
        <Link href="/panel/admin/mesas" className="card flex-1 p-3">🪑 <b>{tableCount ?? 0}</b> mesas activas</Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="font-bold">Ventas por día</h2>
          <div className="mt-4 flex h-48 items-end gap-1">
            {days.map((d) => (
              <div key={d} className="group flex h-full flex-1 flex-col items-center justify-end" title={`${dayLabel(d)}: ${money(perDay[d], cur)}`}>
                <span className="mb-1 hidden text-[10px] font-semibold text-slate-600 group-hover:block">{money(perDay[d], cur)}</span>
                <div className="w-full max-w-10 rounded-t-md bg-brand-500" style={{ height: `${(perDay[d] / maxDay) * 100}%`, minHeight: perDay[d] ? 3 : 0 }} />
                {days.length <= 10 && <span className="mt-1 text-[11px] text-slate-500">{dayLabel(d)}</span>}
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <h2 className="font-bold">Más vendidos · {range.label}</h2>
          {top.length === 0 && <p className="mt-3 text-sm text-slate-400">Aún no hay ventas</p>}
          <ol className="mt-3 space-y-2">
            {top.map(([name, v], i) => (
              <li key={name} className="flex items-center justify-between text-sm">
                <span><span className="mr-2 text-slate-400">{i + 1}.</span>{name}</span>
                <span className="font-semibold">{v.qty} · {money(v.amount, cur)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="card overflow-x-auto">
        <h2 className="font-bold">Pedidos · {range.label}</h2>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">#</th><th>Mesa</th><th>Hora</th><th>Productos</th><th>Estado</th><th className="text-right">Total</th></tr>
          </thead>
          <tbody>
            {(ordersRaw ?? []).filter((o) => new Date(o.created_at).getTime() >= rangeStart).slice(0, 100).map((o) => (
              <tr key={o.id} className="border-t border-slate-100">
                <td className="py-2 font-semibold">{o.number}</td>
                <td>{o.table_name}</td>
                <td>{new Intl.DateTimeFormat("es-SV", { timeZone: tz, hour: "2-digit", minute: "2-digit", day: rangeKey === "hoy" ? undefined : "2-digit", month: rangeKey === "hoy" ? undefined : "short" }).format(new Date(o.created_at))}</td>
                <td className="max-w-xs truncate text-slate-600">{o.order_items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</td>
                <td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>{o.paid && <span className="ml-1 text-xs text-green-700">✓ cobrado</span>}</td>
                <td className="text-right font-semibold">{money(o.total, cur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
