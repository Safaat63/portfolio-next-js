import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { MessagesManager } from "@/components/admin/MessagesManager";

export const metadata = { title: "Messages", description: "Manage inquiries and email replies." };

export default async function AdminMessagesPage() {
  const session = await auth();
  if (!session?.user.id) redirect("/admin/login");
  return <MessagesManager authorId={session.user.id}/>;
}
