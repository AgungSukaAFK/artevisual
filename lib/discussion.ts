import { createClient } from "@/lib/supabase/client";

const ATTACHMENT_BUCKET = "discussion-attachments";

/** Ambil (atau buat) conversation milik client. Satu conversation per client. */
export async function getOrCreateConversation(
  clientId: string,
): Promise<string | null> {
  const supabase = createClient();

  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("client_id", clientId)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ client_id: clientId })
    .select("id")
    .single();

  if (error) {
    // Bila gagal karena unik (race), ambil ulang.
    const { data: retry } = await supabase
      .from("conversations")
      .select("id")
      .eq("client_id", clientId)
      .maybeSingle();
    return retry?.id ?? null;
  }
  return created?.id ?? null;
}

/** Upload lampiran ke storage, kembalikan public URL. */
export async function uploadAttachment(
  file: File,
  conversationId: string,
): Promise<string> {
  const supabase = createClient();
  const ext = file.name.split(".").pop() ?? "bin";
  const path = `${conversationId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${ext}`;

  const { error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type });

  if (error) throw error;

  const {
    data: { publicUrl },
  } = supabase.storage.from(ATTACHMENT_BUCKET).getPublicUrl(path);

  return publicUrl;
}

export function attachmentTypeFromFile(file: File): "image" | "file" {
  return file.type.startsWith("image/") ? "image" : "file";
}
