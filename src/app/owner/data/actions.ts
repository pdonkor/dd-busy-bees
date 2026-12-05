"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireRole } from "@/lib/auth";
import { removePhotos } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";

/**
 * Clears a departed child's health details, emergency contacts, extra pick-up people and
 * photos (the database checks the caller is the owner and the child has left).
 */
export async function clearLeftChild(childId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("owner");
  if (formData.get("confirm") !== "on") return { error: "Tick the box to confirm. This can't be undone." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("clear_left_child_details", { target_child: z.string().uuid().parse(childId) });
  if (error) return { error: "That didn't work. Only the owner can do this, for a child marked as left." };
  const paths = ((data as string[] | null) ?? []).filter(Boolean);
  try {
    await removePhotos(paths);
  } catch {
    return { error: "Details cleared, but some photo files couldn't be deleted. Please try again later." };
  }
  revalidatePath("/owner/data");
  return { success: paths.length ? `Cleared, including ${paths.length / 2} photo(s).` : "Cleared." };
}
