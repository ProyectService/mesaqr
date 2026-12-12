import { requireRole } from "@/lib/session";
import WaiterBoard from "./WaiterBoard";

export default async function WaitersPage() {
  const s = await requireRole(["owner", "waiter"]);
  return <WaiterBoard restaurantId={s.restaurant.id} currency={s.restaurant.currency} />;
}
