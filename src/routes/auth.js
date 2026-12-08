export function registerAuthRoutes(router, { auth, sendResetLink }, { requireUser, limitLogin, limitReset }) {
  router.add('POST', '/api/auth/signup', async ({ body }) => ({ status: 201, body: await auth.signup(body) }));
  router.add('POST', '/api/auth/login', async ({ req, body }) => {
    limitLogin(req.socket.remoteAddress);
    return { body: await auth.login(body) };
  });
  router.add('GET', '/api/auth/me', async ({ req }) => ({ body: { user: await requireUser(req) } }));

  // The same answer whether or not the email exists, so nobody can probe for accounts.
  router.add('POST', '/api/auth/forgot', async ({ req, body }) => {
    limitReset(req.socket.remoteAddress);
    const reset = await auth.requestReset(body);
    if (reset) await sendResetLink(reset);
    return { body: { ok: true } };
  });
  router.add('POST', '/api/auth/reset', async ({ req, body }) => {
    limitReset(req.socket.remoteAddress);
    await auth.resetPassword(body);
    return { body: { ok: true } };
  });
}
