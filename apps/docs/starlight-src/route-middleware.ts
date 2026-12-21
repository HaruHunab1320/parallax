import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

function useLegacyHrefs(entries: StarlightRouteData['sidebar']) {
  for (const item of entries) {
    if (item.type === 'group') useLegacyHrefs(item.entries);
    else if (item.href.startsWith('/docs/') && item.href !== '/docs/') item.href = item.href.replace(/\/$/, '');
  }
}

export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute;
  useLegacyHrefs(route.sidebar);
  for (const item of [route.pagination.prev, route.pagination.next]) if (item) useLegacyHrefs([item]);
});
