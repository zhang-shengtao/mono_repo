/*
 Navicat Premium Dump SQL

 Source Server         : 本地pg
 Source Server Type    : PostgreSQL
 Source Server Version : 180006 (180006)
 Source Host           : localhost:5432
 Source Catalog        : server_demo
 Source Schema         : public

 Target Server Type    : PostgreSQL
 Target Server Version : 180006 (180006)
 File Encoding         : 65001

 Date: 03/12/2026 17:26:53
*/


-- ----------------------------
-- Sequence structure for admin_menus_menus_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."admin_menus_menus_id_seq";
CREATE SEQUENCE "public"."admin_menus_menus_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for admin_user_user_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."admin_user_user_id_seq";
CREATE SEQUENCE "public"."admin_user_user_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for roles_roles_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."roles_roles_id_seq";
CREATE SEQUENCE "public"."roles_roles_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Table structure for admin_menus
-- ----------------------------
DROP TABLE IF EXISTS "public"."admin_menus";
CREATE TABLE "public"."admin_menus" (
  "menus_id" int4 NOT NULL DEFAULT nextval('admin_menus_menus_id_seq'::regclass),
  "type" text COLLATE "pg_catalog"."default" NOT NULL,
  "parent_id" int4 NOT NULL DEFAULT 0,
  "meta" jsonb NOT NULL,
  "permission" varchar(120) COLLATE "pg_catalog"."default",
  "sort" int4 NOT NULL DEFAULT 0,
  "is_disabled" bool NOT NULL DEFAULT false,
  "created_at" timestamp(6) NOT NULL DEFAULT now(),
  "updated_at" timestamp(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Records of admin_menus
-- ----------------------------
INSERT INTO "public"."admin_menus" VALUES (11, 'directory', 0, '{"icon": "Setting", "path": "/system", "title": "系统管理"}', NULL, 0, 'f', '2026-11-02 14:10:22.376223', '2026-11-02 14:44:04.940349');
INSERT INTO "public"."admin_menus" VALUES (32, 'page', 11, '{"name": "systemUser", "path": "/user", "title": "用户管理", "hidden": false, "target": false, "isScreen": false, "keepAlive": false}', 'system:user:get', 0, 'f', '2026-11-03 13:17:21.094354', '2026-11-03 13:17:56.243105');
INSERT INTO "public"."admin_menus" VALUES (21, 'page', 0, '{"name": "dashboard", "path": "/dashboard", "title": "仪表盘", "hidden": false, "target": false, "isScreen": false, "keepAlive": false}', 'system:user:permission:get', 0, 'f', '2026-11-02 15:45:03.415449', '2026-11-02 15:45:03.415449');
INSERT INTO "public"."admin_menus" VALUES (37, 'page', 11, '{"name": "systemSetting", "path": "/system/setting", "title": "系统设置"}', NULL, 0, 'f', '2026-11-03 14:27:41.340374', '2026-11-04 10:57:04.823593');
INSERT INTO "public"."admin_menus" VALUES (40, 'button', 39, '{"title": "菜单管理"}', 'system:menu:get', 0, 'f', '2026-12-03 10:27:02.586383', '2026-12-03 10:27:02.586383');
INSERT INTO "public"."admin_menus" VALUES (41, 'button', 39, '{"title": "删除菜单"}', 'system:menu:delete', 0, 'f', '2026-12-03 10:27:41.590922', '2026-12-03 10:27:41.590922');
INSERT INTO "public"."admin_menus" VALUES (42, 'button', 39, '{"title": "编辑菜单"}', 'system:menu:put', 0, 'f', '2026-12-03 10:28:04.616998', '2026-12-03 10:28:04.616998');
INSERT INTO "public"."admin_menus" VALUES (43, 'button', 39, '{"title": "新增菜单"}', 'system:menu:add', 0, 'f', '2026-12-03 10:28:16.078349', '2026-12-03 10:28:16.078349');
INSERT INTO "public"."admin_menus" VALUES (44, 'button', 39, '{"title": "新增角色"}', 'system:role:add', 0, 'f', '2026-12-03 10:29:46.858062', '2026-12-03 10:29:46.858062');
INSERT INTO "public"."admin_menus" VALUES (45, 'button', 39, '{"title": "删除角色"}', 'system:role:delete', 0, 'f', '2026-12-03 10:29:58.086464', '2026-12-03 10:29:58.086464');
INSERT INTO "public"."admin_menus" VALUES (47, 'button', 39, '{"title": "修改权限码信息"}', 'system:code:put', 0, 'f', '2026-12-03 10:30:44.064053', '2026-12-03 10:30:44.064053');
INSERT INTO "public"."admin_menus" VALUES (46, 'button', 39, '{"title": "获取权限码列表"}', 'system:code:get', 0, 'f', '2026-12-03 10:30:17.464664', '2026-12-03 10:31:01.554423');
INSERT INTO "public"."admin_menus" VALUES (48, 'button', 39, '{"title": "角色管理"}', 'system:role:get', 0, 'f', '2026-12-03 10:33:41.734953', '2026-12-03 10:33:41.734953');
INSERT INTO "public"."admin_menus" VALUES (49, 'button', 32, '{"title": "删除用户"}', 'system:user:delete', 0, 'f', '2026-12-03 10:34:17.29616', '2026-12-03 10:34:17.29616');
INSERT INTO "public"."admin_menus" VALUES (50, 'button', 32, '{"title": "修改用户"}', 'system:user:put', 0, 'f', '2026-12-03 10:34:32.362647', '2026-12-03 10:34:32.362647');
INSERT INTO "public"."admin_menus" VALUES (51, 'button', 32, '{"title": "分配用户权限"}', 'system:user:permission:put', 0, 'f', '2026-12-03 10:34:49.229878', '2026-12-03 10:34:49.229878');
INSERT INTO "public"."admin_menus" VALUES (52, 'button', 32, '{"title": "新增用户"}', 'system:user:add', 0, 'f', '2026-12-03 10:35:04.005497', '2026-12-03 10:35:04.005497');
INSERT INTO "public"."admin_menus" VALUES (53, 'button', 39, '{"title": "修改角色"}', 'system:role:put', 0, 'f', '2026-12-03 10:35:17.189586', '2026-12-03 10:35:17.189586');
INSERT INTO "public"."admin_menus" VALUES (39, 'page', 11, '{"path": "/permissions", "title": "权限管理", "hidden": false, "target": false, "isScreen": false, "keepAlive": false}', NULL, 1, 'f', '2026-12-03 10:26:32.845755', '2026-12-03 14:06:57.924213');

-- ----------------------------
-- Table structure for admin_user
-- ----------------------------
DROP TABLE IF EXISTS "public"."admin_user";
CREATE TABLE "public"."admin_user" (
  "user_id" int4 NOT NULL DEFAULT nextval('admin_user_user_id_seq'::regclass),
  "parent_id" int4 NOT NULL,
  "account" varchar(50) COLLATE "pg_catalog"."default" NOT NULL,
  "nickname" varchar(50) COLLATE "pg_catalog"."default" NOT NULL,
  "password" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "status" text COLLATE "pg_catalog"."default" NOT NULL DEFAULT 'normal'::text,
  "created_by" int4,
  "remark" varchar(255) COLLATE "pg_catalog"."default",
  "created_at" timestamp(6) NOT NULL DEFAULT now(),
  "updated_at" timestamp(6) NOT NULL DEFAULT now(),
  "deleted_at" timestamp(6)
)
;

-- ----------------------------
-- Records of admin_user
-- ----------------------------
INSERT INTO "public"."admin_user" VALUES (1, 0, 'admin', '系统管理员', '$argon2id$v=19$m=65536,t=3,p=1$HqRN2l9y6LM3MFRfSoV1iw$cCe7af7IS9W96CnMeGn5LGrQZfL0aZ0BWYZDIEK6GSI', 'normal', 0, '初始管理员账号', '2026-10-26 13:53:43.370461', '2026-10-26 13:54:37.03295', NULL);
INSERT INTO "public"."admin_user" VALUES (9, 1, 'zhansan', '张三', '$argon2id$v=19$m=65536,t=3,p=1$AmIQ6jo56XNTvLw0sRLNlA$twuWCmoJlVXQ7GfIH3xbxNmWfKU/8oxmPOmsUdrH5yY', 'normal', 1, NULL, '2026-12-03 10:37:50.838222', '2026-12-03 10:37:50.838222', NULL);

-- ----------------------------
-- Table structure for code
-- ----------------------------
DROP TABLE IF EXISTS "public"."code";
CREATE TABLE "public"."code" (
  "code" varchar(120) COLLATE "pg_catalog"."default" NOT NULL,
  "scope" varchar(120) COLLATE "pg_catalog"."default" NOT NULL,
  "name" varchar(120) COLLATE "pg_catalog"."default" NOT NULL,
  "bind_menu_id" int4,
  "is_disabled" bool NOT NULL DEFAULT false,
  "description" varchar(255) COLLATE "pg_catalog"."default",
  "created_at" timestamp(6) NOT NULL DEFAULT now(),
  "updated_at" timestamp(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Records of code
-- ----------------------------
INSERT INTO "public"."code" VALUES ('system:menu:get', 'menu', '获取菜单', 40, 'f', '管理员获取路由菜单', '2026-10-23 12:40:44.334981', '2026-12-03 10:27:02.586383');
INSERT INTO "public"."code" VALUES ('system:menu:delete', 'menu', '删除菜单', 41, 'f', '管理员删除路由菜单', '2026-10-23 12:40:44.334981', '2026-12-03 10:27:41.590922');
INSERT INTO "public"."code" VALUES ('system:menu:put', 'menu', '修改菜单', 42, 'f', '管理员修改路由菜单', '2026-10-23 12:40:44.334981', '2026-12-03 10:28:04.616998');
INSERT INTO "public"."code" VALUES ('system:menu:add', 'menu', '添加菜单', 43, 'f', '管理员添加路由菜单', '2026-10-23 12:40:44.334981', '2026-12-03 10:28:16.078349');
INSERT INTO "public"."code" VALUES ('system:role:add', 'role', '新增角色', 44, 'f', '管理员新增角色并配置菜单权限', '2026-11-03 10:43:24.915384', '2026-12-03 10:29:46.858062');
INSERT INTO "public"."code" VALUES ('system:code:put', 'code', '修改权限', 47, 'f', '管理员修改权限', '2026-10-23 12:40:44.334981', '2026-12-03 10:30:44.064053');
INSERT INTO "public"."code" VALUES ('system:code:get', 'code', '获取权限', 46, 'f', '管理员获取权限', '2026-10-23 12:40:44.334981', '2026-12-03 10:31:01.554423');
INSERT INTO "public"."code" VALUES ('system:user:add', 'user', '新增用户', 52, 'f', '管理员新增直属子用户', '2026-10-23 12:40:44.334981', '2026-12-03 10:35:04.005497');
INSERT INTO "public"."code" VALUES ('system:user:get', 'user', '查询用户', 32, 'f', '管理员查询直属子用户', '2026-10-23 12:40:44.334981', '2026-12-03 10:15:35.02574');
INSERT INTO "public"."code" VALUES ('system:user:permission:get', 'user', '查询用户权限', 21, 'f', '管理员查询直属子用户的可分配权限', '2026-10-23 12:40:44.334981', '2026-12-03 10:15:35.02574');
INSERT INTO "public"."code" VALUES ('system:role:delete', 'role', '删除角色', 45, 'f', '管理员删除角色，并清理该角色的分配关系', '2026-11-03 10:43:24.915384', '2026-12-03 10:29:58.086464');
INSERT INTO "public"."code" VALUES ('system:role:get', 'role', '查询角色', 48, 'f', '管理员查询角色列表与菜单配置', '2026-11-03 10:43:24.915384', '2026-12-03 10:33:41.734953');
INSERT INTO "public"."code" VALUES ('system:user:delete', 'user', '删除用户', 49, 'f', '管理员软删除直属子用户', '2026-10-23 12:40:44.334981', '2026-12-03 10:34:17.29616');
INSERT INTO "public"."code" VALUES ('system:user:put', 'user', '修改用户', 50, 'f', '管理员修改直属子用户资料和状态', '2026-10-23 12:40:44.334981', '2026-12-03 10:34:32.362647');
INSERT INTO "public"."code" VALUES ('system:user:permission:put', 'user', '分配用户权限', 51, 'f', '管理员设置直属子用户权限', '2026-10-23 12:40:44.334981', '2026-12-03 10:34:49.229878');
INSERT INTO "public"."code" VALUES ('system:role:put', 'role', '修改角色', 53, 'f', '管理员修改角色资料、菜单权限与启停状态', '2026-11-03 10:43:24.915384', '2026-12-03 10:35:17.189586');

-- ----------------------------
-- Table structure for permissions
-- ----------------------------
DROP TABLE IF EXISTS "public"."permissions";
CREATE TABLE "public"."permissions" (
  "user_id" int4 NOT NULL,
  "menus_id" int4 NOT NULL,
  "is_transmit" bool NOT NULL DEFAULT false,
  "is_disabled" bool NOT NULL DEFAULT false,
  "updated_by" int4 NOT NULL,
  "created_by" int4 NOT NULL,
  "created_at" timestamp(6) NOT NULL DEFAULT now(),
  "updated_at" timestamp(6) NOT NULL DEFAULT now(),
  "roles_id" int4 NOT NULL
)
;

-- ----------------------------
-- Records of permissions
-- ----------------------------
INSERT INTO "public"."permissions" VALUES (9, 11, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 21, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 32, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 37, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 39, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 40, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 41, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 42, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 43, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 44, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 45, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 46, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 47, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 48, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 49, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 50, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 51, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 52, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);
INSERT INTO "public"."permissions" VALUES (9, 53, 't', 'f', 1, 1, '2026-12-03 13:24:27.308423', '2026-12-03 13:24:27.308423', 4);

-- ----------------------------
-- Table structure for role_menus
-- ----------------------------
DROP TABLE IF EXISTS "public"."role_menus";
CREATE TABLE "public"."role_menus" (
  "roles_id" int4 NOT NULL,
  "menus_id" int4 NOT NULL
)
;

-- ----------------------------
-- Records of role_menus
-- ----------------------------
INSERT INTO "public"."role_menus" VALUES (4, 11);
INSERT INTO "public"."role_menus" VALUES (4, 21);
INSERT INTO "public"."role_menus" VALUES (4, 32);
INSERT INTO "public"."role_menus" VALUES (4, 37);
INSERT INTO "public"."role_menus" VALUES (4, 39);
INSERT INTO "public"."role_menus" VALUES (4, 40);
INSERT INTO "public"."role_menus" VALUES (4, 41);
INSERT INTO "public"."role_menus" VALUES (4, 42);
INSERT INTO "public"."role_menus" VALUES (4, 43);
INSERT INTO "public"."role_menus" VALUES (4, 44);
INSERT INTO "public"."role_menus" VALUES (4, 45);
INSERT INTO "public"."role_menus" VALUES (4, 46);
INSERT INTO "public"."role_menus" VALUES (4, 47);
INSERT INTO "public"."role_menus" VALUES (4, 48);
INSERT INTO "public"."role_menus" VALUES (4, 49);
INSERT INTO "public"."role_menus" VALUES (4, 50);
INSERT INTO "public"."role_menus" VALUES (4, 51);
INSERT INTO "public"."role_menus" VALUES (4, 52);
INSERT INTO "public"."role_menus" VALUES (4, 53);

-- ----------------------------
-- Table structure for roles
-- ----------------------------
DROP TABLE IF EXISTS "public"."roles";
CREATE TABLE "public"."roles" (
  "roles_id" int4 NOT NULL DEFAULT nextval('roles_roles_id_seq'::regclass),
  "roles_name" text COLLATE "pg_catalog"."default" NOT NULL,
  "roles_description" text COLLATE "pg_catalog"."default",
  "is_disabled" bool NOT NULL DEFAULT false,
  "updated_by" int4 NOT NULL,
  "created_by" int4 NOT NULL,
  "created_at" timestamp(6) NOT NULL DEFAULT now(),
  "updated_at" timestamp(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Records of roles
-- ----------------------------
INSERT INTO "public"."roles" VALUES (4, '二级管理员', '主要分摊超级管理员工作', 'f', 1, 1, '2026-12-03 13:24:07.291754', '2026-12-03 13:29:24.543166');

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."admin_menus_menus_id_seq"
OWNED BY "public"."admin_menus"."menus_id";
SELECT setval('"public"."admin_menus_menus_id_seq"', 53, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."admin_user_user_id_seq"
OWNED BY "public"."admin_user"."user_id";
SELECT setval('"public"."admin_user_user_id_seq"', 9, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."roles_roles_id_seq"
OWNED BY "public"."roles"."roles_id";
SELECT setval('"public"."roles_roles_id_seq"', 4, true);

-- ----------------------------
-- Indexes structure for table admin_menus
-- ----------------------------
CREATE INDEX "idx_admin_menus_parent_id" ON "public"."admin_menus" USING btree (
  "parent_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);
CREATE INDEX "idx_admin_menus_permission" ON "public"."admin_menus" USING btree (
  "permission" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table admin_menus
-- ----------------------------
ALTER TABLE "public"."admin_menus" ADD CONSTRAINT "admin_menus_pkey" PRIMARY KEY ("menus_id");

-- ----------------------------
-- Indexes structure for table admin_user
-- ----------------------------
CREATE INDEX "idx_admin_user_parent_id" ON "public"."admin_user" USING btree (
  "parent_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Uniques structure for table admin_user
-- ----------------------------
ALTER TABLE "public"."admin_user" ADD CONSTRAINT "admin_user_account_unique" UNIQUE ("account");

-- ----------------------------
-- Primary Key structure for table admin_user
-- ----------------------------
ALTER TABLE "public"."admin_user" ADD CONSTRAINT "admin_user_pkey" PRIMARY KEY ("user_id");

-- ----------------------------
-- Indexes structure for table code
-- ----------------------------
CREATE INDEX "idx_code_bind_menu_id" ON "public"."code" USING btree (
  "bind_menu_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);
CREATE INDEX "idx_code_scope" ON "public"."code" USING btree (
  "scope" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table code
-- ----------------------------
ALTER TABLE "public"."code" ADD CONSTRAINT "code_pkey" PRIMARY KEY ("code");

-- ----------------------------
-- Primary Key structure for table permissions
-- ----------------------------
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_user_id_menus_id_pk" PRIMARY KEY ("user_id", "menus_id");

-- ----------------------------
-- Indexes structure for table role_menus
-- ----------------------------
CREATE INDEX "idx_role_menus_menus_id" ON "public"."role_menus" USING btree (
  "menus_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table role_menus
-- ----------------------------
ALTER TABLE "public"."role_menus" ADD CONSTRAINT "role_menus_roles_id_menus_id_pk" PRIMARY KEY ("roles_id", "menus_id");

-- ----------------------------
-- Indexes structure for table roles
-- ----------------------------
CREATE INDEX "idx_roles_created_by" ON "public"."roles" USING btree (
  "created_by" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table roles
-- ----------------------------
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_pkey" PRIMARY KEY ("roles_id");

-- ----------------------------
-- Foreign Keys structure for table admin_menus
-- ----------------------------
ALTER TABLE "public"."admin_menus" ADD CONSTRAINT "admin_menus_permission_code_code_fk" FOREIGN KEY ("permission") REFERENCES "public"."code" ("code") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table permissions
-- ----------------------------
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_created_by_admin_user_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_user" ("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_menus_id_admin_menus_menus_id_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."admin_menus" ("menus_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_roles_id_roles_roles_id_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles" ("roles_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_updated_by_admin_user_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_user" ("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."permissions" ADD CONSTRAINT "permissions_user_id_admin_user_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."admin_user" ("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table role_menus
-- ----------------------------
ALTER TABLE "public"."role_menus" ADD CONSTRAINT "role_menus_menus_id_admin_menus_menus_id_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."admin_menus" ("menus_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."role_menus" ADD CONSTRAINT "role_menus_roles_id_roles_roles_id_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles" ("roles_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table roles
-- ----------------------------
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_created_by_admin_user_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_user" ("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_updated_by_admin_user_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_user" ("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
