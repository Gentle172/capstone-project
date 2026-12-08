// Method plus path, with :params. Nothing else.
export function createRouter() {
  const routes = [];

  return {
    add(method, pattern, handler) {
      routes.push({ method, parts: pattern.split('/'), handler });
    },

    match(method, path) {
      const parts = path.split('/');
      for (const route of routes) {
        if (route.method !== method || route.parts.length !== parts.length) continue;
        const params = {};
        const matches = route.parts.every((expected, i) => {
          if (!expected.startsWith(':')) return expected === parts[i];
          params[expected.slice(1)] = parts[i];
          return parts[i] !== '';
        });
        if (matches) return { handler: route.handler, params };
      }
      return null;
    },
  };
}
