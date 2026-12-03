import type { RouteRecordRaw } from "vue-router";

export default [
  {
    path: "/system",
    name: "system",
    meta: { title: "系统管理", icon: "Setting" },
    component: () => import("@/layout/index.vue"),
    redirect: "/system/setting",
    children: [
      {
        path: "permissions",
        name: "systemPermissions",
        meta: { title: "权限管理", icon: "Key" },
        component: () => import("@/view/system/permissions.vue"),
      },
      {
        path: "user",
        name: "systemUser",
        meta: { title: "用户管理", icon: "User" },
        component: () => import("@/view/system/user.vue"),
      },
      {
        path: "setting",
        name: "systemSetting",
        meta: { title: "系统设置", icon: "Tools" },
        component: () => import("@/view/system/setting.vue"),
      },
    ],
  },
] satisfies RouteRecordRaw[];
