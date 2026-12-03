export function usePerms() {
  const route = useRoute();
  const permissions = computed(() => route.meta.permissions ?? []);

  function has(code: string) {
    return permissions.value.includes(code);
  }

  return { permissions, has };
}
