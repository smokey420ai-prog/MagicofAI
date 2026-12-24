import StarphoneClient from "@/components/StarphoneClient";

/* Starphone (v38): avatar phone — friends, voice-to-voice calls
 * across the Multiverse, personal map unlock/teleport, spaceship
 * flight to new planets, same-planet party co-op. Signed-in shell
 * (user layout) gates this route; core state is server-backed. */
export default async function StarphonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
  };
  return (
    <StarphoneClient
      initialTab={one("tab") || "friends"}
      initialAdd={one("add")}
      initialCall={one("call")}
      initialTeleport={one("teleport")}
      initialParty={one("party") || one("code")}
    />
  );
}
