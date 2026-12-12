import { requireRole } from "@/lib/session";
import TablesManager from "./TablesManager";

export default async function TablesPage() {
  const s = await requireRole(["owner"]);
  return <TablesManager restaurantId={s.restaurant.id} restaurantName={s.restaurant.name} />;
}
