import { ChatInterface } from "./_components/chat-interface";
import { PageHeader } from "../_components/page-header";
import { getUserAccounts } from "@/actions/dashboard";

export default async function ChatPage() {
  const accounts = (await getUserAccounts()) || [];

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <PageHeader
        title="Assistant"
        description="Ask anything about your accounts, transactions, or budget."
      />
      <div className="min-h-0 flex-1">
        <ChatInterface hasAccounts={accounts.length > 0} />
      </div>
    </div>
  );
}
