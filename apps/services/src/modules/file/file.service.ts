import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { and, eq, inArray, sql } from "drizzle-orm";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { fileTypes, imageTypes, type FileInfo } from "@atoms/shared";
import { AppError } from "@/core/app_error";
import { files, storageConfigs, storageSelection } from "@/db/files";
import { adminUser } from "@/db/admin_user";
import { connect, permanentUrl } from "./storage";

type Usage = "attachment" | "avatar";
export function allowedTypes(usage: Usage) {
  return usage === "avatar" ? imageTypes : fileTypes;
}
function unavailable() {
  return new AppError(404, "文件不存在或不可用");
}

export class FileService {
  constructor(
    private app: FastifyInstance,
    private ownerId: number,
  ) {}

  async validateFileIds(ids: number[], usage: Usage): Promise<number[]> {
    if (!ids.length) return [];
    const rows = await this.app.db
      .select({ id: files.id, mime: files.mime_type })
      .from(files)
      .where(and(eq(files.created_by, this.ownerId), inArray(files.id, ids)));
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => {
      const row = byId.get(id);
      if (!row) throw unavailable();
      if (!(allowedTypes(usage) as readonly string[]).includes(row.mime)) throw new AppError(415, "文件类型不符合当前业务要求");
      return row.id;
    });
  }
  async validateFileId(id: number, usage: Usage): Promise<number> {
    const [verified] = await this.validateFileIds([id], usage);
    return verified;
  }

  async detail(id: number, download = false): Promise<FileInfo> {
    const [row] = await this.app.db
      .select()
      .from(files)
      .innerJoin(storageConfigs, eq(files.storage_config_id, storageConfigs.id))
      .where(and(eq(files.id, id), eq(files.created_by, this.ownerId)));
    if (!row) throw unavailable();
    const { storage_config_id, created_by, object_key, thumbnail_key, ...info } = row.uploaded_file;
    const store = connect(row.storage_config);
    if (!download) return { ...info, url: await store.url(object_key) };

    const name = encodeURIComponent(`${info.name}.${info.extension}`).replace(/['()*]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase());
    const disposition = `attachment; filename="download.${info.extension}"; filename*=UTF-8''${name}`;
    return { ...info, url: await store.url(object_key, disposition) };
  }

  async rename(id: number, name: string) {
    const [file] = await this.app.db
      .update(files)
      .set({ name })
      .where(and(eq(files.id, id), eq(files.created_by, this.ownerId)))
      .returning({ id: files.id, name: files.name });
    if (!file) throw unavailable();
    return file;
  }

  async delete(id: number) {
    const [row] = await this.app.db
      .select({ key: files.object_key, thumbnail: files.thumbnail_key, config: storageConfigs })
      .from(files)
      .innerJoin(storageConfigs, eq(files.storage_config_id, storageConfigs.id))
      .where(and(eq(files.id, id), eq(files.created_by, this.ownerId)));
    if (!row) throw unavailable();

    const store = connect(row.config);
    try {
      if (row.thumbnail) await store.remove(row.thumbnail);
      await store.remove(row.key);
    } catch {
      throw new AppError(502, "删除远程文件失败，请检查存储配置和删除权限");
    }

    await this.app.db.transaction(async (tx) => {
      await tx.update(adminUser).set({ avatar_file_id: null }).where(and(eq(adminUser.user_id, this.ownerId), eq(adminUser.avatar_file_id, id)));
      await tx.delete(files).where(and(eq(files.id, id), eq(files.created_by, this.ownerId)));
    });
  }

  async upload(filename: string, data: Buffer, usage: Usage) {
    const detected = await fileTypeFromBuffer(data).catch(() => undefined);
    if (!detected || !(allowedTypes(usage) as readonly string[]).includes(detected.mime)) throw new AppError(415, "无法识别文件内容或不支持此类型");
    const sha256 = createHash("sha256").update(data).digest("hex");
    let rollbackStorage: (() => Promise<void>) | undefined;
    let inserted = false;
    try {
      return await this.app.db.transaction(
        async (tx) => {
          // 同一用户的相同文件串行经过查重和写入，等待锁的请求会看到已提交的记录。
          await tx.execute(sql`select pg_advisory_xact_lock(${this.ownerId}::integer, hashtext(${sha256}))`);
          const [duplicate] = await tx
            .select({ id: files.id })
            .from(files)
            .where(and(eq(files.created_by, this.ownerId), eq(files.sha256, sha256)))
            .limit(1);
          if (duplicate) throw new AppError(409, "该文件已上传，请在文件列表中选择");

          let thumbnail: Buffer | undefined;
          if (detected.mime.startsWith("image/")) {
            try {
              thumbnail = await sharp(data, { limitInputPixels: 32_000_000, failOn: "warning" })
                .rotate()
                .resize(320, 240, { fit: "inside", withoutEnlargement: true })
                .webp({ quality: 78 })
                .toBuffer();
            } catch {
              throw new AppError(415, "图片损坏或尺寸过大");
            }
          }
          const [active] = await tx.select().from(storageSelection).innerJoin(storageConfigs, eq(storageSelection.config_id, storageConfigs.id)).where(eq(storageSelection.slot, "active"));
          if (!active) throw new AppError(409, "请先在系统设置中启用存储配置");
          const config = active.storage_config;
          const store = connect(config);
          const key = this.ownerId + "/" + randomUUID() + "." + detected.ext;
          const name =
            path
              .parse(path.win32.basename(filename))
              .name.replace(/[\x00-\x1f]/g, "")
              .slice(0, 255) || "文件";
          const thumbnailKey = thumbnail ? key + ".thumb.webp" : null;
          const url = await store.url(key);
          rollbackStorage = async () => {
            if (inserted) {
              // 提交结果不明确时，先检查数据库是否已保留该文件。
              const [committed] = await this.app.db.select({ id: files.id }).from(files).where(eq(files.object_key, key)).limit(1);
              if (committed) return;
            }
            if (thumbnailKey) await store.remove(thumbnailKey).catch(() => this.app.log.error({ thumbnailKey }, "缩略图回滚失败"));
            await store.remove(key).catch(() => this.app.log.error({ objectKey: key, configId: config.id }, "上传回滚失败"));
          };
          try {
            await store.put(key, data, detected.mime);
          } catch {
            throw new AppError(502, "上传到远程存储失败");
          }
          if (thumbnail && thumbnailKey) await store.put(thumbnailKey, thumbnail, "image/webp");
          const [info] = await tx
            .insert(files)
            .values({
              name,
              extension: detected.ext,
              mime_type: detected.mime,
              sha256,
              size_bytes: data.length,
              created_by: this.ownerId,
              storage_config_id: config.id,
              thumbnail_key: thumbnailKey,
              object_key: key,
              remote_url: permanentUrl(url),
            })
            .returning(fileColumns);
          inserted = true;
          return { ...info, url };
        },
        { isolationLevel: "read committed" },
      );
    } catch (error) {
      await rollbackStorage?.().catch((err) => this.app.log.error({ err }, "无法确认文件上传是否已提交"));
      throw error;
    }
  }
}
export const fileColumns = {
  remote_url: files.remote_url,
  id: files.id,
  name: files.name,
  extension: files.extension,
  mime_type: files.mime_type,
  size_bytes: files.size_bytes,
  sha256: files.sha256,
  created_at: files.created_at,
};
