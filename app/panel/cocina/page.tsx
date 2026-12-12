import { requireRole } from "@/lib/session";
import KitchenBoard from "./KitchenBoard";

export default async function KitchenPage() {
  const s = await requireRole(["owner", "kitchen"]);
  return <KitchenBoard restaurantId={s.restaurant.id} />;
}
