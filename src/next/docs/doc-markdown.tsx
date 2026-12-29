import ReactMarkdown, { type Components, type Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import styles from './prose.module.css';

const remarkPlugins: Options['remarkPlugins'] = [[remarkGfm, { singleTilde: false }]];

const components: Components = {
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className={styles.scroll}>
      <table>{children}</table>
    </div>
  ),
};

interface DocMarkdownProps {
  children: string;
  components?: Components;
}

export function DocMarkdown({ children, components: extra }: DocMarkdownProps) {
  return (
    <div className={styles.prose}>
      <ReactMarkdown
        components={extra ? { ...components, ...extra } : components}
        remarkPlugins={remarkPlugins}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
