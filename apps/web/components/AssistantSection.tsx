"use client";

import { useCallback, useState } from "react";
import Assistant3D, { type AssistantState } from "@/components/Assistant3D";
import ChatUI from "@/components/ChatUI";

/**
 * Assistant view: the Magic of AI wizard on screen, animated in sync
 * with the chat state (idle / thinking / speaking), with a spell-burst
 * every time he delivers a reply. Above the chat.
 */
export default function AssistantSection({ isOwner = false }: { isOwner?: boolean }) {
  const [assistantState, setAssistantState] = useState<AssistantState>("idle");
  const [burstKey, setBurstKey] = useState(0);
  const handleState = useCallback((s: AssistantState) => setAssistantState(s), []);
  const handleReply = useCallback(() => setBurstKey((k) => k + 1), []);

  return (
    <div className="space-y-5">
      <Assistant3D state={assistantState} burstKey={burstKey} height={340} />
      <ChatUI onAssistantState={handleState} onAssistantReply={handleReply} isOwner={isOwner} />
    </div>
  );
}
