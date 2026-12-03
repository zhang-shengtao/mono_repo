import { and, asc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { BusinessCode } from "@atoms/shared";
import type { CreateUserBody, RoleOption, UpdateUserBody, UserItem, UserListQuery, UserListResult, UserMenuGrant, UserPermissionBody, UserPermissionDetail, UserRole } from "@atoms/shared";
import { AppError } from "@/core/app_error";
import { menuTitleOf, resolveMenuScope, transmittableMenuIds } from "@/core/menu-scope";
import { adminMenus } from "@/db/admin_menus";
import { adminUser, type AdminUser } from "@/db/admin_user";
import { permissions } from "@/db/permissions";
import { roleMenus } from "@/db/role_menus";
import { roles } from "@/db/roles";
import { hashPassword } from "@/utils/password";
import { redisKeys } from "@/utils/redis_keys";

const userColumns = {
  user_id: adminUser.user_id,
  parent_id: adminUser.parent_id,
  account: adminUser.account,
  nickname: adminUser.nickname,
  status: adminUser.status,
  remark: adminUser.remark,
  created_at: adminUser.created_at,
  updated_at: adminUser.updated_at,
};

export default class UserService {
  constructor(private readonly fastify: FastifyInstance) {}

  async list(query: UserListQuery, operator: AdminUser): Promise<UserListResult> {
    const filters: SQL[] = [ne(adminUser.status, "deleted"), ne(adminUser.user_id, operator.user_id)];
    if (operator.parent_id !== 0) filters.push(eq(adminUser.parent_id, operator.user_id));

    const keyword = query.keyword?.trim();
    if (keyword) {
      const like = `%${keyword}%`;
      const matched = or(ilike(adminUser.account, like), ilike(adminUser.nickname, like));
      if (matched) filters.push(matched);
    }
    if (query.status) filters.push(eq(adminUser.status, query.status));

    const rows = await this.fastify.db
      .select(userColumns)
      .from(adminUser)
      .where(and(...filters))
      .orderBy(asc(adminUser.user_id));

    const userIds = rows.map((row) => row.user_id);
    const grants =
      userIds.length > 0 ? await this.fastify.db.select({ user_id: permissions.user_id, roles_id: permissions.roles_id }).from(permissions).where(inArray(permissions.user_id, userIds)) : [];
    const roleRows = await this.fastify.db.select({ roles_id: roles.roles_id, roles_name: roles.roles_name }).from(roles);
    const roleName = new Map(roleRows.map((row) => [row.roles_id, row.roles_name]));

    const rolesByUser = new Map<number, UserRole[]>();
    const menuCount = new Map<number, number>();
    for (const grant of grants) {
      menuCount.set(grant.user_id, (menuCount.get(grant.user_id) ?? 0) + 1);
      const list = rolesByUser.get(grant.user_id) ?? [];
      if (!list.some((item) => item.roles_id === grant.roles_id)) {
        list.push({ roles_id: grant.roles_id, roles_name: roleName.get(grant.roles_id) ?? `角色 ${grant.roles_id}` });
      }
      rolesByUser.set(grant.user_id, list);
    }

    return {
      list: rows.map((row) => ({
        ...row,
        roles: rolesByUser.get(row.user_id) ?? [],
        menus_count: menuCount.get(row.user_id) ?? 0,
      })),
      total: rows.length,
    };
  }

  async create(body: CreateUserBody, operator: AdminUser): Promise<UserItem> {
    const account = body.account.trim();

    const [existing] = await this.fastify.db.select({ user_id: adminUser.user_id }).from(adminUser).where(eq(adminUser.account, account)).limit(1);
    if (existing) throw new AppError(BusinessCode.CONFLICT, `账号「${account}」已被占用，请换一个`);

    const [row] = await this.fastify.db
      .insert(adminUser)
      .values({
        parent_id: operator.user_id,
        account,
        nickname: body.nickname.trim(),
        password: await hashPassword(body.password),
        status: "normal",
        created_by: operator.user_id,
        remark: body.remark?.trim() || null,
      })
      .returning({ user_id: adminUser.user_id });

    return this.detail(row.user_id);
  }

  async update(body: UpdateUserBody, operator: AdminUser): Promise<UserItem> {
    const target = await this.findTarget(body.user_id, operator);

    const values: Partial<typeof adminUser.$inferInsert> = {
      nickname: body.nickname.trim(),
      status: body.status,
      remark: body.remark?.trim() || null,
    };
    if (body.password) values.password = await hashPassword(body.password);

    await this.fastify.db.update(adminUser).set(values).where(eq(adminUser.user_id, target.user_id));

    if (body.status === "disabled") await this.kickSessions(target.user_id);

    return this.detail(target.user_id);
  }

  async remove(user_id: number, operator: AdminUser): Promise<{ user_id: number }> {
    const target = await this.findTarget(user_id, operator);

    const [child] = await this.fastify.db
      .select({ user_id: adminUser.user_id })
      .from(adminUser)
      .where(and(eq(adminUser.parent_id, target.user_id), ne(adminUser.status, "deleted")))
      .limit(1);
    if (child) throw new AppError(BusinessCode.CONFLICT, "该账号下还有下级用户，请先处理下级再删除");

    await this.fastify.db.transaction(async (tx) => {
      await tx.delete(permissions).where(eq(permissions.user_id, target.user_id));
      await tx
        .update(adminUser)
        .set({ status: "deleted", deleted_at: sql`now()` })
        .where(eq(adminUser.user_id, target.user_id));
    });

    await this.kickSessions(target.user_id);

    return { user_id: target.user_id };
  }

  async permissionDetail(user_id: number, operator: AdminUser): Promise<UserPermissionDetail> {
    await this.findTarget(user_id, operator);

    const [permRows, roleOptions, scope] = await Promise.all([
      this.fastify.db.select({ menus_id: permissions.menus_id, roles_id: permissions.roles_id, is_transmit: permissions.is_transmit }).from(permissions).where(eq(permissions.user_id, user_id)),
      this.assignableRoles(operator),
      resolveMenuScope(this.fastify, operator),
    ]);

    const menus: UserMenuGrant[] = permRows.map((row) => ({ menus_id: row.menus_id, roles_id: row.roles_id, is_transmit: row.is_transmit })).sort((a, b) => a.menus_id - b.menus_id);

    return {
      user_id,
      roles_id: [...new Set(permRows.map((row) => row.roles_id))].sort((a, b) => a - b),
      menus,
      roles: roleOptions,
      scope,
    };
  }

  async savePermission(body: UserPermissionBody, operator: AdminUser): Promise<UserPermissionDetail> {
    await this.findTarget(body.user_id, operator);

    const assignable = new Map((await this.assignableRoles(operator)).map((role) => [role.roles_id, role]));
    const roleIds = [...new Set(body.roles_id)];
    const deniedRole = roleIds.filter((id) => !assignable.has(id));
    if (deniedRole.length > 0) throw new AppError(BusinessCode.FORBIDDEN, `角色 ${deniedRole.join("、")} 不能分配给别人，请刷新后重试`);

    const owner = new Map<number, number>();
    for (const roles_id of roleIds) {
      for (const menus_id of assignable.get(roles_id)!.menus_id) {
        if (!owner.has(menus_id)) owner.set(menus_id, roles_id);
      }
    }

    const menus_id = [...new Set(body.menus_id)].filter((id) => Number.isInteger(id) && id > 0).sort((a, b) => a - b);
    const outside = menus_id.filter((id) => !owner.has(id));
    if (outside.length > 0) {
      const titles = await this.menuTitles(outside);
      throw new AppError(BusinessCode.PARAM_ERROR, `菜单「${titles.join("」「")}」不在所选角色的范围里，请先勾上对应角色`);
    }

    const grantable = operator.parent_id === 0 ? null : new Set(await transmittableMenuIds(this.fastify, operator.user_id));
    if (grantable) {
      const denied = menus_id.filter((id) => !grantable.has(id));
      if (denied.length > 0) {
        const titles = await this.menuTitles(denied);
        throw new AppError(BusinessCode.FORBIDDEN, `菜单「${titles.join("」「")}」没有下放权限，不能分配给下级`);
      }
    }

    const grantedMenus = new Set(menus_id);
    const transmit = new Set(body.transmit_menus_id.filter((id) => grantedMenus.has(id) && (grantable === null || grantable.has(id))));

    await this.fastify.db.transaction(async (tx) => {
      await tx.delete(permissions).where(eq(permissions.user_id, body.user_id));
      if (menus_id.length === 0) return;

      await tx.insert(permissions).values(
        menus_id.map((menus_id) => ({
          user_id: body.user_id,
          menus_id,
          roles_id: owner.get(menus_id)!,
          is_transmit: transmit.has(menus_id),
          is_disabled: false,
          created_by: operator.user_id,
          updated_by: operator.user_id,
        })),
      );
    });

    return this.permissionDetail(body.user_id, operator);
  }

  private async detail(user_id: number): Promise<UserItem> {
    const [row] = await this.fastify.db.select(userColumns).from(adminUser).where(eq(adminUser.user_id, user_id)).limit(1);
    if (!row) throw new AppError(BusinessCode.NOT_FOUND, "用户不存在，请刷新后重试");

    const grants = await this.fastify.db.select({ roles_id: permissions.roles_id }).from(permissions).where(eq(permissions.user_id, user_id));
    const roles_id = [...new Set(grants.map((item) => item.roles_id))];
    const roleRows = roles_id.length > 0 ? await this.fastify.db.select({ roles_id: roles.roles_id, roles_name: roles.roles_name }).from(roles).where(inArray(roles.roles_id, roles_id)) : [];

    return { ...row, roles: roleRows, menus_count: grants.length };
  }

  private async assignableRoles(operator: AdminUser): Promise<RoleOption[]> {
    const rows = await this.fastify.db
      .select({ roles_id: roles.roles_id, roles_name: roles.roles_name })
      .from(roles)
      .where(operator.parent_id === 0 ? eq(roles.is_disabled, false) : and(eq(roles.is_disabled, false), eq(roles.created_by, operator.user_id)))
      .orderBy(asc(roles.roles_id));

    const menuRows = await this.fastify.db.select({ roles_id: roleMenus.roles_id, menus_id: roleMenus.menus_id }).from(roleMenus);
    const menusByRole = new Map<number, number[]>();
    for (const row of menuRows) {
      const list = menusByRole.get(row.roles_id) ?? [];
      list.push(row.menus_id);
      menusByRole.set(row.roles_id, list);
    }

    return rows.map((row) => ({ ...row, menus_id: (menusByRole.get(row.roles_id) ?? []).sort((a, b) => a - b) }));
  }

  private async findTarget(user_id: number, operator: AdminUser) {
    const [row] = await this.fastify.db.select().from(adminUser).where(eq(adminUser.user_id, user_id)).limit(1);
    if (!row || row.status === "deleted") throw new AppError(BusinessCode.NOT_FOUND, "用户不存在，请刷新后重试");
    if (row.user_id === operator.user_id) throw new AppError(BusinessCode.FORBIDDEN, "不能操作自己的账号");
    if (operator.parent_id !== 0 && row.parent_id !== operator.user_id) throw new AppError(BusinessCode.FORBIDDEN, "只能管理自己的直属下级");
    return row;
  }

  private async kickSessions(user_id: number) {
    const key = redisKeys.adminUserSessions(user_id);
    const uids = await this.fastify.redis.smembers(key);
    if (uids.length === 0) return;

    await this.fastify.redis
      .multi()
      .del(...uids)
      .del(key)
      .exec();
  }

  private async menuTitles(menus_id: number[]) {
    const rows = await this.fastify.db.select({ menus_id: adminMenus.menus_id, meta: adminMenus.meta }).from(adminMenus).where(inArray(adminMenus.menus_id, menus_id));
    const titles = new Map(rows.map((row) => [row.menus_id, menuTitleOf(row.meta)]));
    return menus_id.map((id) => titles.get(id) ?? `菜单 ${id}`);
  }
}
