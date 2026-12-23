import MessagesClient from "@/components/MessagesClient";

export const metadata = { title: "Messages — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">💬 Messages</h1>
        <p className="page-sub">Real direct messages with creators</p>
      </div>
      <MessagesClient />
    </div>
  );
}
