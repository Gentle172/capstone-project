export function registerAuthRoutes(router, { auth }, { requireUser, limitLogin }) {
  router.add('POST', '/api/auth/signup', async ({ body }) => ({ status: 201, body: await auth.signup(body) }));
  router.add('POST', '/api/auth/login', async ({ req, body }) => {
    limitLogin(req.socket.remoteAddress);
    return { body: await auth.login(body) };
  });
  router.add('GET', '/api/auth/me', async ({ req }) => ({ body: { user: await requireUser(req) } }));
}
