import { relative, resolve } from 'node:path';

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export default function parallaxMarkdown() {
  return (tree, file) => {
    const walk = (node) => {
      if (node.type === 'code' && node.lang === 'mermaid') {
        return { type: 'html', value: `<pre data-mermaid="source">${escape(node.value)}</pre>` };
      }
      if (node.type === 'code' && node.lang === 'prometheus') node.lang = 'text';
      if (node.type === 'html') {
        // The legacy MDX parser wrapped the introduction card's plain text in a paragraph.
        node.value = node.value.replace(/(<div className="card__body">)\s*([^<>]*?)\s*(<\/div>)/g, '$1<p>$2</p>$3');
      }
      if (node.type === 'link' && /^\.\.?\//.test(node.url)) {
        const path = relative(resolve('docs'), resolve(file.path)).replace(/\.md$/, '');
        if (path.startsWith('..')) throw new Error(`Unexpected Markdown source path: ${file.path}`);
        const url = new URL(node.url, `https://docs.parallaxai.dev/docs/${path}`);
        const pathname = url.pathname.replace(/\.md$/, '');
        node.url = `${pathname === '/docs/intro' ? '/docs/' : pathname}${url.search}${url.hash}`;
      }
      if (node.children) node.children = node.children.map(walk);
      return node;
    };
    walk(tree);
  };
}
