export default defineNuxtRouteMiddleware(async (to) => {
  // 현재 데모 인증은 localStorage principal을 사용하므로 클라이언트에서 확인합니다.
  if (import.meta.server) {
    return;
  }

  const auth = useAuth();
  await auth.bootstrap();

  if (!auth.isAuthenticated.value) {
    return navigateTo({
      path: "/login",
      query: {
        redirect: to.fullPath,
      },
    });
  }
});
