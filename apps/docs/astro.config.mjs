import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { unified } from '@astrojs/markdown-remark';
import sidebars from './sidebars.ts';
import parallaxMarkdown from './starlight-src/parallax-markdown.mjs';

const slug = (id) => id === 'intro' ? 'docs' : `docs/${id}`;

export default defineConfig({
  srcDir: './starlight-src',
  publicDir: './static',
  outDir: './build',
  output: 'static',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
  site: 'https://docs.parallaxai.dev',
  markdown: { processor: unified({ smartypants: false, remarkPlugins: [parallaxMarkdown] }) },
  integrations: [starlight({
    title: 'Parallax',
    favicon: '/img/favicon.ico',
    pagefind: false,
    disable404Route: true,
    expressiveCode: { frames: { extractFileNameFromCode: false } },
    routeMiddleware: './starlight-src/route-middleware.ts',
    customCss: ['./starlight-src/docs.css'],
    components: {
      Head: './starlight-src/Head.astro',
      Header: './starlight-src/DocsHeader.astro',
      Footer: './starlight-src/DocsFooter.astro',
      MarkdownContent: './starlight-src/MarkdownContent.astro',
      PageTitle: './starlight-src/PageTitle.astro',
      Sidebar: './starlight-src/Sidebar.astro',
    },
    editLink: { baseUrl: 'https://github.com/HaruHunab1320/parallax/tree/main/apps/docs/' },
    sidebar: sidebars.docsSidebar.map((item) => typeof item === 'string' ? { slug: slug(item) } : ({
      label: item.label,
      collapsed: item.collapsed ?? true,
      items: item.items.map((id) => ({ slug: slug(id) })),
    })),
  })],
});
