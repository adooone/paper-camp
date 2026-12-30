import { nightFindingKey } from '@/core/night-findings';
import {
  type ChunkFindings,
  findingLocation,
  foundEarlier,
  SEVERITY_MEANING,
} from '../shell/night-model';
import { Hand } from '../ui/hand';
import { ListLabel } from '../ui/list';
import { Stamp } from '../ui/stamp';
import { FindingActions, FixAll } from './finding-actions';
import styles from './night.module.css';

interface ChunkGroupProps {
  group: ChunkFindings;
  reportDate: string;
  /** False when a filter hides some findings: a finished "Fix all" clears the whole area. */
  whole: boolean;
}

export function ChunkGroup({ group: { chunk, findings }, reportDate, whole }: ChunkGroupProps) {
  return (
    <section className={styles.group} aria-label={chunk}>
      {/* A lone finding shares its fix run with "Fix all", so the two never show together. */}
      <ListLabel
        trailing={whole && findings.length > 1 ? <FixAll findings={findings} /> : undefined}
      >
        {chunk}
      </ListLabel>
      <div className={styles.findings}>
        {findings.map((finding) => {
          const earlier = foundEarlier(finding, reportDate);
          return (
            <article key={nightFindingKey(finding)} className={styles.finding}>
              <div className={styles.findingHead}>
                <Stamp meaning={SEVERITY_MEANING[finding.severity]}>{finding.severity}</Stamp>
                <Hand size="xs" color="inkSoft">
                  {[finding.check, earlier].filter(Boolean).join(' · ')}
                </Hand>
                <span className={styles.location} title={finding.file}>
                  {findingLocation(finding)}
                </span>
                <FindingActions finding={finding} />
              </div>
              <Hand size="sm">{finding.message}</Hand>
            </article>
          );
        })}
      </div>
    </section>
  );
}
