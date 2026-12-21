import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
  docs: defineCollection({
    loader: glob({
      base: './docs',
      pattern: '**/[^_]*.md',
      generateId: ({ entry }) => entry === 'intro.md' ? 'docs' : `docs/${entry.replace(/\.md$/, '')}`,
    }),
    schema: docsSchema(),
  }),
};
