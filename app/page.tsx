import Link from "next/link";

const features = [
  { icon: "📱", title: "Pedido desde la mesa", text: "El cliente escanea el QR, ve el menú con fotos y pide sin esperar al mesero." },
  { icon: "🙋", title: "O llama al mesero", text: "Si prefiere atención personal, con un toque avisa al mesero o pide la cuenta." },
  { icon: "👨‍🍳", title: "Cocina en tiempo real", text: "Los pedidos llegan al instante a la pantalla de cocina, con sonido." },
  { icon: "📊", title: "Dashboard del dueño", text: "Ventas del día, platos más vendidos, menú, mesas y códigos QR en un solo lugar." },
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-5">
        <span className="text-2xl font-black text-brand-600">MesaQR</span>
        <Link href="/login" className="btn-secondary">Iniciar sesión</Link>
      </header>
      <section className="mx-auto max-w-6xl px-5 py-16 text-center">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
          Tus clientes piden <span className="text-brand-600">desde la mesa</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Un código QR en cada mesa. El pedido llega directo a la cocina y tú ves todo desde tu celular.
          Ideal para restaurantes, comedores y pupuserías.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/m/demo-mesa-1" className="btn-primary text-lg">Ver demo del menú</Link>
          <Link href="/login" className="btn-secondary text-lg">Entrar al panel</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="card">
            <div className="text-4xl">{f.icon}</div>
            <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
            <p className="mt-1 text-slate-600">{f.text}</p>
          </div>
        ))}
      </section>
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        MesaQR · Hecho en El Salvador
      </footer>
    </main>
  );
}
