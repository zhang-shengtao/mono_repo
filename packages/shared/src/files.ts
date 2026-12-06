import { z } from "zod/v4";

export const providers = ["cos", "oss", "s3", "minio"] as const;
export type StorageProvider = (typeof providers)[number];
export const storageFormSchema = z
  .object({
    provider: z.enum(providers),
    bucket: z
      .string()
      .trim()
      .regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/),
    region: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{1,64}$/),
    endpoint: z.string().trim().max(512).default(""),
    accessKey: z.string().trim().min(1).max(256),
    secret: z.string().max(1024).default(""),
  })
  .refine(
    (v) => {
      if (v.provider !== "minio") return v.endpoint === "";
      return z.url({ protocol: /^https?$/ }).safeParse(v.endpoint).success && /^https?:\/\/(?:[\w.-]+|\[[a-f\d:]+\])(?::\d+)?\/?$/i.test(v.endpoint);
    },
    { message: "请填写有效的 MinIO 服务地址", path: ["endpoint"] },
  );
export type StorageForm = z.infer<typeof storageFormSchema>;
export type StorageView = Omit<StorageForm, "secret"> & { id: number };
export interface StorageSettings {
  configs: StorageView[];
  activeId: number | null;
  activeProvider: StorageProvider | null;
}
export const imageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const fileTypes = [
  ...imageTypes,
  "application/pdf",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;
export const fileNameSchema = z
  .string()
  .trim()
  .min(1, "请输入文件名")
  .max(255, "文件名最多 255 个字符")
  .refine((name) => !/[<>:"/\\|?*\x00-\x1f\x7f]/.test(name) && !/^\.+$/.test(name), "文件名含有不允许的字符");

export interface FileInfo {
  id: number;
  name: string;
  extension: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  created_at: string;
  remote_url: string | null;
  url: string;
}
