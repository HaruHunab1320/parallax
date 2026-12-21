import type { APIRoute } from 'astro';
import { llms } from '../exports';
export const GET: APIRoute = async ({ site }) => new Response(await llms(site!, true), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
