import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { logout } from "@/app/login/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const role = s.staff?.role;
  const links =
    role === "owner"
      ? [
          ["/panel/admin", "Dashboard"],
          ["/panel/cocina", "Cocina"],
          ["/panel/meseros", "Meseros"],
          ["/panel/admin/menu", "Menú"],
          ["/panel/admin/mesas", "Mesas y QR"],
          ["/panel/admin/personal", "Personal"],
        ]
      : role === "kitchen"
        ? [["/panel/cocina", "Cocina"]]
        : role === "waiter"
          ? [["/panel/meseros", "Meseros"]]
          : [];
  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <div className="mr-auto">
            <span className="text-lg font-black text-brand-600">MesaQR</span>
            {s.restaurant && <span className="ml-2 text-sm text-slate-500">{s.restaurant.name}</span>}
          </div>
          <nav className="flex flex-wrap gap-1 text-sm font-medium">
            {links.map(([href, label]) => (
              <Link key={href} href={href} className="rounded-lg px-3 py-1.5 hover:bg-slate-100">{label}</Link>
            ))}
            {s.isSuper && <Link href="/super" className="rounded-lg px-3 py-1.5 hover:bg-slate-100">Restaurantes</Link>}
          </nav>
          <form action={logout}>
            <button className="text-sm text-slate-500 hover:text-slate-800">Salir</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl p-4">{children}</div>
    </div>
  );
}
