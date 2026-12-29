import { type DocMatch, HITS_PER_DOC, resultsLine } from '../shell/docs-model';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import styles from './docs.module.css';

interface DocResultsProps {
  matches: DocMatch[];
  query: string;
  onOpen: (name: string, id: string) => void;
}

export function DocResults({ matches, query, onOpen }: DocResultsProps) {
  if (matches.length === 0) {
    return (
      <EmptyState title="No results" line={`Nothing in the docs matches "${query.trim()}".`} />
    );
  }
  return (
    <>
      <div className={styles.note} role="status">
        <Hand size="sm" color="inkSoft">
          {resultsLine(matches, query)}
        </Hand>
      </div>
      {matches.map(({ name, title, hits }) => (
        <div key={name} className={styles.group}>
          <ListLabel
            trailing={
              <Hand size="xs" color="inkSoft">
                {hits.length > HITS_PER_DOC
                  ? `First ${HITS_PER_DOC} of ${hits.length}`
                  : String(hits.length)}
              </Hand>
            }
          >
            {title}
          </ListLabel>
          <Rows>
            {hits.slice(0, HITS_PER_DOC).map((hit) => (
              <ListRow
                key={hit.id}
                title={hit.section}
                detail={
                  hit.snippet ? (
                    <Hand size="sm" color="inkSoft">
                      {hit.snippet}
                    </Hand>
                  ) : undefined
                }
                accessibilityLabel={`Open ${hit.section} in ${name}`}
                onPress={() => onOpen(name, hit.id)}
              />
            ))}
          </Rows>
        </div>
      ))}
    </>
  );
}
