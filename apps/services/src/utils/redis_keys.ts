export const redisKeys = {
  adminCaptcha: (captchaId: string) => `admin:captcha:${captchaId}`,
  // Keep the UUID key format so existing issued tokens remain valid.
  adminSession: (uid: string) => uid,
  adminUserSessions: (userId: number) => `admin:user:sessions:${userId}`,
} as const;
