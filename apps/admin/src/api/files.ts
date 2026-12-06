import type { FileInfo, StorageForm, StorageSettings } from "@atoms/shared";
import { http } from "@/utils/request";

export type FileRow = Omit<FileInfo, "url"> & { preview_url: string | null };
export type FileUsage = "avatar" | "attachment";
export const listFiles = (page: number, search: string, usage: FileUsage, type?: string) => http.get<{ list: FileRow[]; total: number; extensions: string[] }>("/files", { page, search, usage, type });
export const fileDetail = (id: number) => http.get<FileInfo>("/files/" + id);
export const fileDownload = (id: number) => http.get<FileInfo>("/files/" + id, { download: "true" });
export const renameFile = (id: number, name: string) => http.put<Pick<FileInfo, "id" | "name">>("/files/" + id, { name });
export const deleteFile = (id: number) => http.delete("/files/" + id);
export function uploadFile(file: File, usage: FileUsage) {
  const form = new FormData();
  form.append("file", file);
  return http.post<FileInfo>("/files", form, { query: { usage }, timeout: 120000 });
}
export const saveAvatar = (fileId: number) => http.put<{ id: number }>("/auth/avatar", { fileId });
export const readStorage = () => http.get<StorageSettings>("/storage/config");
export const saveStorage = (data: StorageForm) => http.put("/storage/config", data);
export const testStorage = (id: number) => http.post("/storage/test", { id });
export const activateStorage = (id: number) => http.put("/storage/active", { id });
