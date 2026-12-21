import type { APIRoute } from 'astro';
import { sitemap } from '../exports';
export const GET: APIRoute = async ({ site }) => new Response(await sitemap(site!), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
