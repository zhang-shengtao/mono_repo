import MenuService from "./menu.service";
import { menuCreateRouteOptions, menuDeleteRouteOptions, menuTreeRouteOptions, menuUpdateRouteOptions } from "./menu.schema";

export default async function menuRoutes(fastify: FastifyInstance) {
  const menuService = new MenuService(fastify);

  fastify.get("/api/menu/tree", { ...menuTreeRouteOptions }, async function (request, reply) {
    return reply.success(await menuService.tree(request.query));
  });

  fastify.post("/api/menu/create", { ...menuCreateRouteOptions }, async function (request, reply) {
    return reply.success(await menuService.create(request.body));
  });

  fastify.put("/api/menu/update", { ...menuUpdateRouteOptions }, async function (request, reply) {
    return reply.success(await menuService.update(request.body));
  });

  fastify.delete("/api/menu/:menus_id", { ...menuDeleteRouteOptions }, async function (request, reply) {
    return reply.success(await menuService.remove(request.params.menus_id));
  });
}
