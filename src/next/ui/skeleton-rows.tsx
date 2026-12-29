import { ListRow, Rows } from './list';
import styles from './skeleton-rows.module.css';

interface SkeletonRowsProps {
  count?: number;
  /** Standing in for a whole page, so it brings the page's own margins. */
  page?: boolean;
}

// folk-ui's Skeleton is a shimmering bar; the phone's loading state is faded empty list rows.
export function SkeletonRows({ count = 3, page }: SkeletonRowsProps) {
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className={page ? `${styles.root} ${styles.page}` : styles.root}
    >
      <Rows>
        {Array.from({ length: count }, (_, index) => `skeleton-${index}`).map((key) => (
          <ListRow
            key={key}
            title={<span className={`${styles.bar} ${styles.titleBar}`} />}
            detail={<span className={`${styles.bar} ${styles.detailBar}`} />}
          />
        ))}
      </Rows>
    </div>
  );
}
