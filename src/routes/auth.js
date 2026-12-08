export function registerAuthRoutes(router, { auth }, { requireUser }) {
  router.add('POST', '/api/auth/signup', async ({ body }) => ({ status: 201, body: await auth.signup(body) }));
  router.add('POST', '/api/auth/login', async ({ body }) => ({ body: await auth.login(body) }));
  router.add('GET', '/api/auth/me', async ({ req }) => ({ body: { user: await requireUser(req) } }));
}
