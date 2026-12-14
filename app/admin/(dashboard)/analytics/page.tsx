import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Dashboard from "@/components/analytics/Dashboard";

export const metadata = { title: "Visitor analytics" };
export default async function AnalyticsPage() {
  if (!(await auth())?.user) redirect("/admin/login");
  return <Dashboard />;
}
