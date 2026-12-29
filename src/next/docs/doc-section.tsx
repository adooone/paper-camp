import { memo, useMemo } from 'react';
import type { Components } from 'react-markdown';
import { linkedComponents } from '../chat/linked-components';
import type { DocPart } from '../shell/docs-model';
import { resolveDocLink } from '../shell/docs-model';
import { Hand } from '../ui/hand';
import { DocMarkdown } from './doc-markdown';
import styles from './docs.module.css';
import prose from './prose.module.css';

interface DocSectionProps {
  part: DocPart;
  names: string[];
  onOpenDoc: (name: string, id: string) => void;
  onOpenSection: (id: string) => void;
  onOpenIdea: (ideaId: string) => void;
}

/** One heading and its text. Memoised: scrolling marks the current section and must not reparse. */
export const DocSection = memo(function DocSection({
  part,
  names,
  onOpenDoc,
  onOpenSection,
  onOpenIdea,
}: DocSectionProps) {
  const components = useMemo<Components>(
    () => ({
      ...linkedComponents(onOpenIdea),
      a: ({ href, children }) => {
        const link = resolveDocLink(href, names);
        if (link.kind === 'web')
          return (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          );
        if (link.kind === 'elsewhere') return <span title={href}>{children}</span>;
        return (
          <button
            type="button"
            onClick={() =>
              link.kind === 'doc' ? onOpenDoc(link.name, link.id) : onOpenSection(link.id)
            }
            className={prose.link}
          >
            {children}
          </button>
        );
      },
    }),
    [names, onOpenDoc, onOpenSection, onOpenIdea],
  );
  return (
    <section id={part.id || undefined} data-spy={part.id} className={styles.section}>
      {part.title ? (
        <Hand as={part.level < 3 ? 'h3' : 'h4'} size={part.level < 3 ? 'lg' : 'md'} bold>
          {part.title}
        </Hand>
      ) : null}
      {part.text ? <DocMarkdown components={components}>{part.text}</DocMarkdown> : null}
    </section>
  );
});
