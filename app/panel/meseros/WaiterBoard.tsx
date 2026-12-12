"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useLive } from "@/components/useLive";
import { beep, CALL_LABEL, minutesAgo, money, STATUS_COLOR, STATUS_LABEL } from "@/lib/format";

type Call = { id: string; table_name: string; type: string; created_at: string };
type Order = {
  id: string; number: number; status: string; table_name: string; table_id: string | null;
  total: number; paid: boolean; created_at: string;
  order_items: { name: string; quantity: number }[];
};
type Table = { id: string; name: string; token: string };

export default function WaiterBoard({ restaurantId, currency }: { restaurantId: string; currency: string }) {
  const supabase = supabaseBrowser();
  const [calls, setCalls] = useState<Call[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [, tick] = useState(0);
  const knownCalls = useRef<Set<string> | null>(null);
  const knownReady = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 16 * 3600 * 1000).toISOString();
    const [c, o] = await Promise.all([
      supabase.from("waiter_calls").select("id, table_name, type, created_at").eq("status", "pendiente").order("created_at"),
      supabase
        .from("orders")
        .select("id, number, status, table_name, table_id, total, paid, created_at, order_items(name, quantity)")
        .neq("status", "cancelado")
        .eq("paid", false)
        .gte("created_at", since)
        .order("created_at"),
    ]);
    const cl = (c.data ?? []) as Call[];
    const ol = (o.data ?? []) as Order[];
    const ready = ol.filter((x) => x.status === "listo");
    if (
      (knownCalls.current && cl.some((x) => !knownCalls.current!.has(x.id))) ||
      (knownReady.current && ready.some((x) => !knownReady.current!.has(x.id)))
    ) beep();
    knownCalls.current = new Set(cl.map((x) => x.id));
    knownReady.current = new Set(ready.map((x) => x.id));
    setCalls(cl);
    setOrders(ol);
  }, [supabase]);

  useEffect(() => {
    load();
    supabase.from("tables").select("id, name, token").eq("active", true).order("name").then(({ data }: { data: unknown }) => setTables((data ?? []) as Table[]));
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, [load, supabase]);
  useLive(restaurantId, ["orders", "waiter_calls"], load);

  async function attend(id: string) {
    setCalls((l) => l.filter((x) => x.id !== id));
    await supabase.from("waiter_calls").update({ status: "atendida", attended_at: new Date().toISOString() }).eq("id", id);
  }
  async function deliver(id: string) {
    setOrders((l) => l.map((x) => (x.id === id ? { ...x, status: "entregado" } : x)));
    await supabase.from("orders").update({ status: "entregado" }).eq("id", id);
  }
  async function charge(tableName: string, ids: string[]) {
    if (!confirm(`¿Marcar como cobrada la cuenta de ${tableName}?`)) return;
    setOrders((l) => l.filter((x) => !ids.includes(x.id)));
    await supabase.from("orders").update({ paid: true }).in("id", ids);
  }

  const ready = orders.filter((o) => o.status === "listo");
  const byTable = Object.values(
    orders.reduce<Record<string, { name: string; orders: Order[] }>>((acc, o) => {
      const k = o.table_id ?? o.table_name;
      (acc[k] ??= { name: o.table_name, orders: [] }).orders.push(o);
      return acc;
    }, {}),
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Meseros</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl bg-red-50 p-3 ring-1 ring-red-100">
          <h2 className="mb-3 font-bold">🙋 Llamadas de mesas ({calls.length})</h2>
          {calls.length === 0 && <p className="py-4 text-center text-sm text-slate-400">Ninguna mesa está llamando</p>}
          <div className="space-y-2">
            {calls.map((c) => (
              <div key={c.id} className="card flex items-center justify-between p-3">
                <div>
                  <p className="font-bold">{c.table_name}</p>
                  <p className="text-sm">{CALL_LABEL[c.type]} · <span className="text-slate-500">{minutesAgo(c.created_at)}</span></p>
                </div>
                <button onClick={() => attend(c.id)} className="btn-primary text-sm">Atendida</button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-green-50 p-3 ring-1 ring-green-100">
          <h2 className="mb-3 font-bold">🍽️ Listos para llevar a la mesa ({ready.length})</h2>
          {ready.length === 0 && <p className="py-4 text-center text-sm text-slate-400">Nada pendiente de entregar</p>}
          <div className="space-y-2">
            {ready.map((o) => (
              <div key={o.id} className="card flex items-center justify-between gap-3 p-3">
                <div>
                  <p className="font-bold">#{o.number} · {o.table_name}</p>
                  <p className="text-sm text-slate-600">{o.order_items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                </div>
                <button onClick={() => deliver(o.id)} className="btn-primary text-sm">Entregado</button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-bold">Cuentas abiertas por mesa</h2>
        {byTable.length === 0 && <p className="text-sm text-slate-400">No hay cuentas abiertas</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {byTable.map((t) => {
            const total = t.orders.reduce((s, o) => s + Number(o.total), 0);
            return (
              <div key={t.name} className="card p-4">
                <div className="flex items-center justify-between">
                  <p className="text-lg font-bold">{t.name}</p>
                  <p className="text-lg font-black">{money(total, currency)}</p>
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {t.orders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between">
                      <span>#{o.number} · {money(o.total, currency)}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                    </li>
                  ))}
                </ul>
                <button onClick={() => charge(t.name, t.orders.map((o) => o.id))} className="btn-secondary mt-3 w-full text-sm">💵 Marcar cobrada</button>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-1 font-bold">Tomar pedido en una mesa</h2>
        <p className="mb-3 text-sm text-slate-500">Abre el menú de la mesa y haz el pedido por el cliente.</p>
        <div className="flex flex-wrap gap-2">
          {tables.map((t) => (
            <Link key={t.id} href={`/m/${t.token}?mesero=1`} className="btn-secondary">{t.name}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}
