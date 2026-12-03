import { useState } from 'react';
import type { RoadmapItemActions } from '../hooks/use-roadmap-item-screen';
import { Button } from '../ui/button';
import { Field } from '../ui/form';
import { ListLabel, ListRow, Rows } from '../ui/list';
import styles from './roadmap.module.css';

interface ThoughtsSectionProps {
  thoughts: string[];
  editable: boolean;
  actions: RoadmapItemActions;
  onPromote: (thought: string) => void;
}

function AddThought({ actions }: { actions: RoadmapItemActions }) {
  const [name, setName] = useState('');
  const add = async () => {
    if (!name.trim()) return;
    const failure = await actions.addThought(name.trim());
    if (!failure) setName('');
  };
  return (
    <div className={styles.addThought}>
      <Field
        label="Add a thought"
        placeholder="Add a thought"
        value={name}
        onChange={setName}
        onSubmit={() => void add()}
        disabled={actions.busy}
      />
      <Button
        label="Add"
        variant="secondary"
        size="sm"
        onPress={() => void add()}
        disabled={actions.busy || name.trim().length === 0}
      />
    </div>
  );
}

export function ThoughtsSection({ thoughts, editable, actions, onPromote }: ThoughtsSectionProps) {
  if (!editable && thoughts.length === 0) return null;
  return (
    <div className={styles.group}>
      <ListLabel>Thoughts</ListLabel>
      {thoughts.length > 0 ? (
        <Rows>
          {thoughts.map((thought) => (
            <ListRow
              key={thought}
              title={thought}
              trailing={
                editable ? (
                  <>
                    <Button
                      label="Promote"
                      variant="ghost"
                      size="xs"
                      accessibilityLabel={`Promote ${thought}`}
                      onPress={() => onPromote(thought)}
                      disabled={actions.busy}
                    />
                    <Button
                      label="Remove"
                      variant="ghost"
                      size="xs"
                      accessibilityLabel={`Remove ${thought}`}
                      onPress={() => void actions.removeThought(thought)}
                      disabled={actions.busy}
                    />
                  </>
                ) : undefined
              }
            />
          ))}
        </Rows>
      ) : null}
      {editable ? <AddThought actions={actions} /> : null}
    </div>
  );
}
