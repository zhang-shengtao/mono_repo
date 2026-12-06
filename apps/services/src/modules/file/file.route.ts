import { and, count, desc, eq, ilike, inArray } from "drizzle-orm";
import { z } from "zod";
import { fileNameSchema } from "@atoms/shared";
import { AppError } from "@/core/app_error";
import { connect } from "./storage";
import { files, storageConfigs } from "@/db/files";
import { adminUser } from "@/db/admin_user";
import { addFileMeta } from "@/core/request_log";
import { allowedTypes, fileColumns, FileService } from "./file.service";

export default async function fileRoutes(app: FastifyInstance) {
  const config = { auth: "admin" } as const;
  const query = z.object({ usage: z.enum(["avatar", "attachment"]).default("attachment") });
  const fileParams = z.object({ id: z.coerce.number().int().positive() });
  app.get(
    "/api/files",
    {
      config,
      schema: { querystring: query.extend({ type: z.string().max(100).optional(), page: z.coerce.number().int().min(1).max(10000000).default(1), search: z.string().trim().max(255).default("") }) },
    },
    async (req, reply) => {
      const { page, search, usage } = req.query;
      const library = and(eq(files.created_by, req.user!.user_id), inArray(files.mime_type, [...allowedTypes(usage)]));
      const where = and(
        library,
        req.query.type === "image" ? ilike(files.mime_type, "image/%") : req.query.type ? eq(files.extension, req.query.type) : undefined,
        search ? ilike(files.name, "%" + search.replace(/[\\%_]/g, "\\$&") + "%") : undefined,
      );
      const rows = await app.db
        .select({ info: fileColumns, config: storageConfigs, thumbnail: files.thumbnail_key, key: files.object_key })
        .from(files)
        .innerJoin(storageConfigs, eq(files.storage_config_id, storageConfigs.id))
        .where(where)
        .orderBy(desc(files.id))
        .limit(20)
        .offset((page - 1) * 20);
      const stores = new Map<number, ReturnType<typeof connect>>();
      const list = await Promise.all(
        rows.map(async ({ info, config, thumbnail, key }) => {
          if (!info.mime_type.startsWith("image/")) return { ...info, preview_url: null };
          const store = stores.get(config.id) ?? connect(config);
          stores.set(config.id, store);
          return { ...info, preview_url: await store.url(thumbnail ?? key) };
        }),
      );
      const [[result], formats] = await Promise.all([
        app.db.select({ total: count() }).from(files).where(where),
        app.db.selectDistinct({ extension: files.extension }).from(files).where(library).orderBy(files.extension),
      ]);
      return reply.success({ list, total: result.total, extensions: formats.map((row) => row.extension) });
    },
  );
  app.get("/api/files/:id", { config, schema: { params: fileParams, querystring: z.object({ download: z.literal("true").optional() }) } }, async (req, reply) => {
    return reply.success(await new FileService(app, req.user!.user_id).detail(req.params.id, req.query.download === "true"));
  });
  app.put("/api/files/:id", { config, schema: { params: fileParams, body: z.object({ name: fileNameSchema }) } }, async (req, reply) => {
    return reply.success(await new FileService(app, req.user!.user_id).rename(req.params.id, req.body.name));
  });
  app.delete("/api/files/:id", { config, schema: { params: fileParams } }, async (req, reply) => {
    await new FileService(app, req.user!.user_id).delete(req.params.id);
    return reply.success({ id: req.params.id });
  });
  app.post("/api/files", { config, schema: { querystring: query } }, async (req, reply) => {
    let upload: { filename: string; data: Buffer } | undefined;
    for await (const part of req.parts()) {
      if (part.type !== "file" || part.fieldname !== "file" || upload) throw new AppError(400, "请选择一个文件");
      const data = await part.toBuffer();
      if (part.file.truncated) throw new AppError(413, "文件超过大小限制");
      upload = { filename: part.filename, data };
      addFileMeta(req, { filename: part.filename, fieldname: part.fieldname, bytes: data.length });
    }
    if (!upload) throw new AppError(400, "请选择一个文件");
    return reply.success(await new FileService(app, req.user!.user_id).upload(upload.filename, upload.data, req.query.usage));
  });
  app.put("/api/auth/avatar", { config, schema: { body: z.object({ fileId: z.number().int().positive() }) } }, async (req, reply) => {
    const owner = req.user!.user_id;
    const id = await new FileService(app, owner).validateFileId(req.body.fileId, "avatar");
    await app.db.update(adminUser).set({ avatar_file_id: id }).where(eq(adminUser.user_id, owner));
    return reply.success({ id });
  });
}
