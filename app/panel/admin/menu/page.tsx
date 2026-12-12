import { requireRole } from "@/lib/session";
import MenuManager from "./MenuManager";

export default async function MenuPage() {
  const s = await requireRole(["owner"]);
  return <MenuManager restaurantId={s.restaurant.id} currency={s.restaurant.currency} />;
}
