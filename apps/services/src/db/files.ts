import { sql } from "drizzle-orm";
import { index, integer, pgTable, serial, text } from "drizzle-orm/pg-core";
import type { StorageProvider } from "@atoms/shared";
import { timestamp } from "./timestamp";

export const storageConfigs = pgTable("storage_config", {
  id: serial().primaryKey(), // 存储配置版本主键
  provider: text().$type<StorageProvider>().notNull(), // 存储服务商（cos、oss、s3、minio）
  region: text().notNull(), // 存储桶地域
  bucket: text().notNull(), // 存储桶名称
  endpoint: text().notNull(), // MinIO 服务地址，其他服务商留空
  credentials: text().notNull(), // 加密保存的访问密钥 ID 和密钥
});

export const storageSelection = pgTable("storage_selection", {
  slot: text().primaryKey(), // 选择项主键：服务商名称表示最近保存的配置，active 表示当前上传配置
  config_id: integer()
    .notNull()
    .references(() => storageConfigs.id), // 选择项指向的存储配置版本 ID
});

export const files = pgTable(
  "uploaded_file",
  {
    id: serial().primaryKey(), // 文件主键，供业务记录引用
    created_by: integer().notNull(), // 上传者的管理员用户 ID，用于隔离个人文件
    name: text().notNull(), // 不含扩展名的文件名
    extension: text().notNull(), // 根据内容识别的扩展名，不含点号
    mime_type: text().notNull(), // 后端识别的文件 MIME 类型
    size_bytes: integer().notNull(), // 文件大小，单位为字节
    sha256: text().notNull(), // 文件内容的 SHA-256 哈希值
    storage_config_id: integer()
      .notNull()
      .references(() => storageConfigs.id), // 上传时使用的存储配置版本 ID
    thumbnail_key: text(), // 私有 WebP 缩略图的对象键
    remote_url: text(), // 远程对象的固定地址，不含临时签名参数
    object_key: text().notNull().unique(), // 文件在存储桶中的唯一对象键
    created_at: timestamp()
      .default(sql`now()`)
      .notNull(), // 文件记录创建时间
  },
  (t) => [index("uploaded_file_owner_id").on(t.created_by, t.id), index("uploaded_file_owner_sha256").on(t.created_by, t.sha256)],
);
