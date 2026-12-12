# MesaQR · Pedidos desde la mesa (SaaS multi-restaurante)

Sistema para restaurantes y comedores: el cliente escanea el QR de su mesa, ve el menú y pide
(o llama al mesero), la cocina recibe el pedido al instante y el dueño ve todo en un dashboard.
Un solo sistema sirve a muchos restaurantes, cada uno con sus datos separados.

## Pantallas
| Ruta | Quién | Qué hace |
|---|---|---|
| `/m/<codigo-mesa>` | Cliente (sin cuenta) | Menú con categorías y fotos, carrito con notas, enviar pedido, llamar mesero, pedir que le tomen la orden, pedir la cuenta, ver estado del pedido |
| `/panel/cocina` | Cocina | Tablero en tiempo real Nuevos → En preparación → Listos, con sonido |
| `/panel/meseros` | Meseros | Llamadas de mesas, pedidos listos para entregar, cuentas abiertas por mesa, tomar pedido en una mesa |
| `/panel/admin` | Dueño | Ventas hoy/7/30 días, ticket promedio, más vendidos, ventas por día, lista de pedidos |
| `/panel/admin/menu` | Dueño | Categorías y productos (precio, foto, agotado) |
| `/panel/admin/mesas` | Dueño | Mesas, generar/descargar/imprimir QR |
| `/panel/admin/personal` | Dueño | Usuarios de cocina/meseros y datos del restaurante |
| `/super` | Tú (dueño del SaaS) | Dar de alta restaurantes clientes, suspender/reactivar, ver uso |

## Tecnología
Next.js 16 + Supabase (Postgres, Auth, Realtime, Storage) + Tailwind. Seguridad por filas (RLS):
cada usuario solo ve los datos de su restaurante. Los clientes no tienen acceso directo a la base;
piden mediante funciones que validan la mesa y calculan los precios en el servidor.

## Probar en tu computadora
Requiere Node 20+ y Docker.
```bash
npm install
npx supabase start          # base de datos local con datos de demo
cp .env.local.example .env.local   # pon las claves que imprime "supabase start"
npm run dev
```
Usuarios demo (contraseña `demo1234`): `super@mesaqr.app`, `dueno@demo.com`, `cocina@demo.com`, `mesero@demo.com`.
Menú demo: http://localhost:3000/m/demo-mesa-1

## Publicar (producción)
1. Crea un proyecto en https://supabase.com (gratis para empezar).
2. Aplica el esquema: `npx supabase link --project-ref <ref>` y `npx supabase db push`
   (o pega `supabase/migrations/*.sql` en el SQL Editor). **No** ejecutes `seed.sql` en producción.
3. En Supabase > Authentication > Users crea tu usuario y hazte super admin en el SQL Editor:
   `insert into super_admins select id from auth.users where email = 'tu@correo.com';`
4. Importa el repositorio en https://vercel.com y agrega las variables de `.env.local.example`
   (`NEXT_PUBLIC_SITE_URL` = el dominio final, para que los QR apunten ahí).
5. Entra a `/super` y da de alta tu primer restaurante.
