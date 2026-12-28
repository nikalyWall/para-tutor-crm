import { currentFamily, currentSpace } from "./server";
import { entitled } from "./plans";
export async function canInstall(role: string) {
  if (role === "learn") return !!(await currentFamily());
  if (role !== "crm") return false;
  const w = await currentSpace();
  return !!w && entitled(w.plan, "pwa");
}
