import { eq } from "drizzle-orm";
import { z } from "zod";
import { storageFormSchema, type AuthMenuNode } from "@atoms/shared";
import { AppError } from "@/core/app_error";
import { storageConfigs, storageSelection } from "@/db/files";
import MenuService from "../menu/menu.service";
import { decrypt, encrypt, testStorage } from "./storage";

const auth = { auth: "admin" } as const;
function hasSettings(nodes: AuthMenuNode[]): boolean {
  return nodes.some((n) => (n.type === "page" && n.meta.path === "/system/setting") || hasSettings(n.children ?? []));
}
export default async function settingsRoutes(app: FastifyInstance) {
  const menus = new MenuService(app);
  app.addHook("preHandler", async (req) => {
    if (req.user!.parent_id !== 0 && !hasSettings((await menus.routesFor(req.user!)).list)) throw new AppError(403, "无权管理存储配置");
  });
  app.get("/api/storage/config", { config: auth }, async (_req, reply) => {
    const rows = await app.db.select().from(storageSelection).innerJoin(storageConfigs, eq(storageSelection.config_id, storageConfigs.id));
    const active = rows.find((r) => r.storage_selection.slot === "active")?.storage_config;
    const configs = rows
      .filter((r) => r.storage_selection.slot !== "active")
      .map(({ storage_config: c }) => ({
        id: c.id,
        provider: c.provider,
        bucket: c.bucket,
        region: c.region,
        endpoint: c.endpoint,
        accessKey: decrypt(c).accessKey,
      }));
    return reply.success({ configs, activeId: active?.id ?? null, activeProvider: active?.provider ?? null });
  });
  app.put("/api/storage/config", { config: auth, schema: { body: storageFormSchema } }, async (req, reply) => {
    const { accessKey, secret, ...location } = req.body;
    await app.db.transaction(async (tx) => {
      let password = secret;
      if (!password) {
        const [row] = await tx.select().from(storageSelection).innerJoin(storageConfigs, eq(storageSelection.config_id, storageConfigs.id)).where(eq(storageSelection.slot, location.provider));
        const old = row?.storage_config;
        if (!old || old.endpoint !== location.endpoint || decrypt(old).accessKey !== accessKey) throw new AppError(400, "请输入密钥");
        password = decrypt(old).secret;
      }
      const [saved] = await tx
        .insert(storageConfigs)
        .values({ ...location, credentials: encrypt({ accessKey, secret: password }) })
        .returning();
      await tx
        .insert(storageSelection)
        .values({ slot: location.provider, config_id: saved.id })
        .onConflictDoUpdate({ target: storageSelection.slot, set: { config_id: saved.id } });
    });
    return reply.success({});
  });
  const options = { config: auth, schema: { body: z.object({ id: z.number().int().positive() }) } };
  async function findConfig(id: number) {
    const [c] = await app.db.select().from(storageConfigs).where(eq(storageConfigs.id, id));
    if (!c) throw new AppError(404, "存储配置不存在");
    return c;
  }
  app.post("/api/storage/test", options, async (req, reply) => {
    await testStorage(await findConfig(req.body.id));
    return reply.success({});
  });
  app.put("/api/storage/active", options, async (req, reply) => {
    const c = await findConfig(req.body.id);
    await testStorage(c);
    await app.db
      .insert(storageSelection)
      .values({ slot: "active", config_id: c.id })
      .onConflictDoUpdate({ target: storageSelection.slot, set: { config_id: c.id } });
    return reply.success({});
  });
}
