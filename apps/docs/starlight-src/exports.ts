import { getCollection } from 'astro:content';

const overview = 'Parallax is an orchestration layer for AI agents. It coordinates multiple agents/models, applies consensus and quality gates, and produces confidence-scored results. Patterns are defined in YAML or via the visual Pattern Builder.';
const byFile = (a: string, b: string) => a < b ? -1 : Number(a > b);
const documentPath = (id: string) => id === 'docs' ? '/docs/' : `/${id}`;

export async function documents() {
  const entries = await getCollection('docs');
  return entries.map((entry) => {
    if (entry.body === undefined || !entry.filePath) throw new Error(`Missing Markdown source for ${entry.id}`);
    return { id: entry.id, file: entry.filePath.replace(/^.*?(?=docs\/[^/])/, ''), title: entry.data.title,
      description: entry.data.description, body: entry.body };
  }).sort((a, b) => byFile(a.file, b.file));
}

function cleanLegacyExport(body: string) {
  // Mirror existing export formatting, not the document renderer. The old
  // export stripped import lines (including in examples) and common HTML tags.
  const lines = body.replace(/^\s*import\s+.*?;?\s*$/gm, '')
    .replace(/<\/?(?:div|span|p|br|hr|img|a|strong|em|b|i|u|h[1-6]|ul|ol|li|table|tr|td|th|thead|tbody)\b[^>]*>/gi, '')
    .split('\n');
  const output: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    output.push(lines[i]);
    const heading = lines[i].match(/^\s*#+\s+(.+)$/)?.[1].trim();
    if (!heading) continue;
    while (i + 1 < lines.length && lines[i + 1].trim() === '') output.push(lines[++i]);
    const next = lines[i + 1]?.trim();
    if (next === heading && !/^#+\s/.test(next)) i++;
  }
  return output.join('\n').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function llms(site: URL, full = false) {
  const entries = await documents();
  const headers = new Set<string>();
  const sections = entries.map(({ id, file, title, body, description }) => {
    if (!full) {
      const first = (description || body.split('\n\n').map((part) => part.trim())
        .find((part) => part && !part.startsWith('#')) || body.match(/^#\s+(.*?)$/m)?.[1] || '')
        .replace(/^#+\s+/gm, '').split('\n')[0];
      const teaser = first.length > 150 ? `${first.slice(0, 147)}...` : first;
      const url = new URL(documentPath(id), site);
      return `- [${title}](${url})${teaser ? `: ${teaser}` : ''}`;
    }
    const folder = file.split('/').at(-2) ?? '';
    let heading = title;
    for (let i = 2; headers.has(heading); i++) {
      heading = `${title}(${i === 2 && folder ? folder[0].toUpperCase() + folder.slice(1) : i})`;
    }
    headers.add(heading);
    let content = cleanLegacyExport(body);
    if (content.split('\n')[0].match(/^#+\s+(.+)$/)?.[1].trim() === title) {
      content = content.slice(content.indexOf('\n') + 1);
    }
    return `## ${heading}\n\n${content}`;
  });
  const intro = full ? 'This file contains all documentation content in a single document following the llmstxt.org standard.'
    : 'This file contains links to documentation sections following the llmstxt.org standard.\n\n## Table of Contents';
  return `# Parallax\n\n> ${overview}\n\n${intro}\n\n${sections.join(full ? '\n\n---\n\n' : '\n')}\n`;
}

export async function sitemap(site: URL) {
  const urls = (await documents()).map(({ id }) => documentPath(id)).sort();
  urls.push('/');
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const items = urls.map((path) => `<url><loc>${escape(new URL(path, site).href)}</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>`);
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">' + items.join('') + '</urlset>';
}
