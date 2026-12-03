import UserService from "./user.service";
import { userCreateRouteOptions, userDeleteRouteOptions, userListRouteOptions, userPermissionGetRouteOptions, userPermissionPutRouteOptions, userUpdateRouteOptions } from "./user.schema";

export default async function userRoutes(fastify: FastifyInstance) {
  const userService = new UserService(fastify);

  fastify.get("/api/user/list", { ...userListRouteOptions }, async function (request, reply) {
    return reply.success(await userService.list(request.query, request.user!));
  });

  fastify.post("/api/user/create", { ...userCreateRouteOptions }, async function (request, reply) {
    return reply.success(await userService.create(request.body, request.user!));
  });

  fastify.put("/api/user/update", { ...userUpdateRouteOptions }, async function (request, reply) {
    return reply.success(await userService.update(request.body, request.user!));
  });

  fastify.delete("/api/user/:user_id", { ...userDeleteRouteOptions }, async function (request, reply) {
    return reply.success(await userService.remove(request.params.user_id, request.user!));
  });

  fastify.get("/api/user/:user_id/permission", { ...userPermissionGetRouteOptions }, async function (request, reply) {
    return reply.success(await userService.permissionDetail(request.params.user_id, request.user!));
  });

  fastify.put("/api/user/permission", { ...userPermissionPutRouteOptions }, async function (request, reply) {
    return reply.success(await userService.savePermission(request.body, request.user!));
  });
}
