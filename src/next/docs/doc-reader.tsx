import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScrollSpy } from '../hooks/use-scroll-spy';
import { contentsOf, isMarkdownDoc, partsToShow, type ReadDoc } from '../shell/docs-model';
import { docPath, ideaPath } from '../shell/screens';
import { Button } from '../ui/button';
import { SideNav, type SideNavGroup } from '../ui/side-nav';
import { DocSection } from './doc-section';
import { DocSheet } from './doc-sheet';
import styles from './docs.module.css';

interface DocReaderProps {
  doc: ReadDoc;
  names: string[];
  nav: SideNavGroup;
  wide: boolean;
}

export function DocReader({ doc, names, nav, wide }: DocReaderProps) {
  const navigate = useNavigate();
  const { name, parts } = doc;
  const hash = useRouterState({ select: (state) => state.location.hash });
  const indexOf = useCallback(
    (id: string) =>
      id ? parts.findIndex((part) => part.id === id || encodeURI(part.id) === id) : -1,
    [parts],
  );
  const [shown, setShown] = useState(() => partsToShow(parts, Math.max(0, indexOf(hash))));
  const [target, setTarget] = useState<{ id: string } | null>(null);
  const [reached, setReached] = useState('');
  const body = useRef<HTMLDivElement>(null);
  useScrollSpy(body, shown, setReached);

  const jump = useCallback(
    (id: string) => {
      const index = indexOf(id);
      const part = parts[index];
      if (!part) return;
      setShown((count) => (index < count ? count : partsToShow(parts, index)));
      setTarget({ id: part.id });
    },
    [parts, indexOf],
  );

  // A doc opens in the page the last one was scrolled in, so it has to start at its own top.
  useEffect(() => window.scrollTo({ top: 0 }), []);
  useEffect(() => jump(hash), [hash, jump]);
  useEffect(() => {
    if (target) document.getElementById(target.id)?.scrollIntoView({ block: 'start' });
  }, [target]);

  const openSection = useCallback(
    (id: string) => {
      void navigate({ to: docPath(name), hash: id, replace: true });
      jump(id);
    },
    [navigate, name, jump],
  );
  const openDoc = useCallback(
    (other: string, id: string) => void navigate({ to: docPath(other), hash: id || undefined }),
    [navigate],
  );
  const openIdea = useCallback((id: string) => void navigate({ to: ideaPath(id) }), [navigate]);

  const contents = useMemo(() => contentsOf(doc), [doc]);
  const at = indexOf(reached);
  const current = contents.filter((part) => parts.indexOf(part) <= at).at(-1)?.id;
  const left = parts.length - shown;

  return (
    <div className={styles.columns}>
      {wide ? (
        <SideNav
          label="Docs and contents"
          groups={[
            nav,
            {
              title: 'On this page',
              items: contents.map((part) => ({
                id: part.id,
                label: part.title,
                nested: part.level === 3,
                current: part.id === current,
                onOpen: () => openSection(part.id),
              })),
            },
          ]}
        />
      ) : null}
      <div className={styles.main}>
        <DocSheet title={doc.title} note={doc.title === name ? undefined : name}>
          {isMarkdownDoc(name) ? (
            <div ref={body} className={styles.sections}>
              {parts.slice(0, shown).map((part) => (
                <DocSection
                  key={part.id}
                  part={part}
                  names={names}
                  onOpenDoc={openDoc}
                  onOpenSection={openSection}
                  onOpenIdea={openIdea}
                />
              ))}
            </div>
          ) : (
            <pre className={styles.plain}>{parts[0]?.text}</pre>
          )}
        </DocSheet>
        {left > 0 ? (
          <div className={styles.centered}>
            <Button
              label="Show more"
              accessibilityLabel={`Show more, ${left} sections left`}
              variant="secondary"
              size="sm"
              onPress={() => setShown((count) => partsToShow(parts, count))}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
