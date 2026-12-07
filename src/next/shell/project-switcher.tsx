import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel } from '../ui/list';
import { Sheet } from '../ui/sheet';
import { Stamp } from '../ui/stamp';
import {
  type ProjectSwitcherItem,
  switcherGroups,
  switcherOrder,
  switcherSubtitle,
} from './project-items';
import styles from './project-switcher.module.css';

interface ProjectSwitcherProps {
  visible: boolean;
  onRequestClose: () => void;
  items: ProjectSwitcherItem[];
  currentId: string | null;
  singleMachineName?: string | null;
  onSelect: (item: ProjectSwitcherItem) => void;
  onAddMachine: () => void;
}

interface ProjectRowProps {
  item: ProjectSwitcherItem;
  current: boolean;
  onPress: () => void;
}

const currentDetail = (detail: string): string =>
  ['Open now', ...detail.split(' · ').slice(1)].join(' · ');

function ProjectRow({ item, current, onPress }: ProjectRowProps) {
  return (
    <button
      type="button"
      aria-pressed={current}
      onClick={onPress}
      className={current ? `${styles.row} ${styles.current}` : styles.row}
    >
      <span className={`${styles.tile} ${styles[item.tone]}`} aria-hidden="true">
        {item.monogram}
      </span>
      <span className={styles.main}>
        <Hand size="md" bold numberOfLines={1}>
          {item.projectName}
        </Hand>
        <Hand size="xs" color="inkSoft" numberOfLines={1}>
          {current && item.row.stamp.kind === 'idle' ? currentDetail(item.detail) : item.detail}
        </Hand>
      </span>
      <span className={styles.side}>
        {item.stamp ? <Stamp meaning={item.stamp.meaning}>{item.stamp.label}</Stamp> : null}
        {current ? <Stamp meaning="done">current</Stamp> : null}
      </span>
    </button>
  );
}

export function ProjectSwitcher({
  visible,
  onRequestClose,
  items,
  currentId,
  singleMachineName = null,
  onSelect,
  onAddMachine,
}: ProjectSwitcherProps) {
  const groups = switcherGroups(switcherOrder(items, currentId));
  const labelled = !singleMachineName && groups.length > 1;
  const pick = (item: ProjectSwitcherItem) => () => {
    onSelect(item);
    onRequestClose();
  };
  return (
    <Sheet visible={visible} onRequestClose={onRequestClose} label="Switch project">
      <div className={styles.head}>
        <Hand size="lg" bold>
          Switch project
        </Hand>
        {items.length > 0 ? (
          <Hand size="xs" color="inkSoft">
            {switcherSubtitle(items, singleMachineName)}
          </Hand>
        ) : null}
      </div>
      <div className={styles.list}>
        {items.length === 0 ? (
          <div className={styles.empty}>
            <Hand size="md" color="inkSoft">
              No projects paired yet.
            </Hand>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.machineUrl} className={styles.group}>
              {labelled ? <ListLabel>{group.machineName}</ListLabel> : null}
              <div className={styles.rows}>
                {group.items.map((item) => (
                  <ProjectRow
                    key={item.id}
                    item={item}
                    current={item.id === currentId}
                    onPress={pick(item)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
      <div className={styles.footer}>
        <Button
          label="+ Add a machine"
          variant="secondary"
          size="sm"
          onPress={() => {
            onRequestClose();
            onAddMachine();
          }}
        />
      </div>
    </Sheet>
  );
}
