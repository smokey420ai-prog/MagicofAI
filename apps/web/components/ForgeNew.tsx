"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CharacterForgeEditor from "@/components/CharacterForgeEditor";
import { createCharacter, type CharacterItem } from "@/lib/characters";

/** /characters/new — create a character, then open its sheet. */
export default function ForgeNew() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const save = async (payload: Partial<CharacterItem> & { name: string }) => {
    setSaving(true);
    const { item } = await createCharacter(payload);
    setSaving(false);
    if (item) router.push(`/characters/${item.id}/sheet`);
  };

  return <CharacterForgeEditor onSave={save} saving={saving} saveLabel="Forge character" />;
}
