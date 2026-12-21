import type { APIRoute } from 'astro';
import { llms } from '../exports';
export const GET: APIRoute = async ({ site }) => new Response(await llms(site!), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
