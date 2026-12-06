import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { adminUser } from "@/db/admin_user";
import { AppError } from "@/core/app_error";
import { hashPassword, verifyPassword } from "@/utils/password";
import { redisKeys } from "@/utils/redis_keys";
import { captchaRouteOptions, loginRouteOptions, logoutRouteOptions, profileRouteOptions, routesRouteOptions } from "./auth.schema";
import AuthService from "./auth.service";
import MenuService from "../menu/menu.service";

export default async function authRoutes(fastify: FastifyInstance) {
  const authService = new AuthService(fastify);

  const menuService = new MenuService(fastify);

  fastify.get("/api/auth/captcha", { ...captchaRouteOptions }, async function (request, reply) {
    return reply.success(await authService.issueCaptcha());
  });

  fastify.post("/api/auth/login", { ...loginRouteOptions }, async function (request, reply) {
    return reply.success(await authService.login(request.body));
  });

  fastify.get("/api/auth/profile", { ...profileRouteOptions }, async function (request, reply) {
    return reply.success(authService.getProfile(request.user!));
  });

  fastify.get("/api/auth/routes", { ...routesRouteOptions }, async function (request, reply) {
    return reply.success(await menuService.routesFor(request.user!));
  });

  fastify.put(
    "/api/auth/password",
    { config: { auth: "admin" }, schema: { body: z.object({ password: z.string().min(1).max(128), newPassword: z.string().min(6).max(128) }) } },
    async (request, reply) => {
      const user = request.user!;
      const { password, newPassword } = request.body;
      if (!(await verifyPassword(password, user.password)).valid) throw new AppError(400, "当前密码不正确");
      if (password === newPassword) throw new AppError(400, "新密码与当前密码相同");
      const updated = await fastify.db
        .update(adminUser)
        .set({ password: await hashPassword(newPassword) })
        .where(and(eq(adminUser.user_id, user.user_id), eq(adminUser.password, user.password)))
        .returning({ id: adminUser.user_id });
      if (!updated.length) throw new AppError(409, "账号信息已变更，请重试");
      const key = redisKeys.adminUserSessions(user.user_id);
      const sessions = await fastify.redis.smembers(key);
      if (sessions.length) await fastify.redis.del(...sessions, key);
      return reply.success({});
    },
  );
  fastify.post("/api/auth/logout", { ...logoutRouteOptions }, async function (request, reply) {
    await authService.logout(request.uid, request.user!.user_id);
    return reply.success({});
  });
}
