import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  const params = await searchParams;
  return (
    <AppShell user={{ id: user.id, name: user.name, email: user.email }}>
      <ChatWorkspace
        userName={user.name}
        initialQuestion={params.q ?? ""}
        initialMode={user.preferences.defaultMode === "deep" ? "deep" : "quick"}
      />
    </AppShell>
  );
}
