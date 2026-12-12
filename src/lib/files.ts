/** Carga y descarga de archivos protegidos (expedientes y comprobantes). */
import { api, ApiError } from "./api";
import type { CompanyId, FileEntity } from "./types";

export const MAX_FILE_BYTES = 6 * 1024 * 1024;
export const ACCEPTED_FILES = "application/pdf,image/png,image/jpeg,image/webp";
const OK_TYPES = ACCEPTED_FILES.split(",");

/** Validación previa en el navegador (la API vuelve a validar el tipo real y el tamaño). */
export function checkFile(f: File): string | null {
  if (!f.size) return "El archivo está vacío.";
  if (f.size > MAX_FILE_BYTES) return "El archivo excede 6 MB.";
  if (f.type && !OK_TYPES.includes(f.type)) return "Formato no permitido. Sólo PDF, PNG, JPG o WEBP.";
  return null;
}

export async function toBase64(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function uploadFile(v: { company: CompanyId; entityType: FileEntity; entityId: string; docId?: string; file: File; replaceReason?: string }): Promise<{ id: string }> {
  const err = checkFile(v.file);
  if (err) throw new ApiError(400, err);
  return api<{ id: string }>("/files", { body: { company: v.company, entityType: v.entityType, entityId: v.entityId, docId: v.docId, name: v.file.name, contentBase64: await toBase64(v.file), replaceReason: v.replaceReason } });
}

async function fetchFile(id: string): Promise<Blob> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store", headers: { "X-Apsara-Request": "1" } });
  if (!res.ok) {
    let msg = `Error ${res.status}`;
    try {
      msg = ((await res.json()) as { error?: string }).error ?? msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.blob();
}

export async function downloadFile(id: string, name: string) {
  const blob = await fetchFile(id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Abre el archivo en una pestaña nueva (se obtiene autenticado y se muestra como blob local). */
export async function viewFile(id: string) {
  const win = window.open("", "_blank");
  try {
    const blob = await fetchFile(id);
    const url = URL.createObjectURL(blob);
    if (win) win.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
