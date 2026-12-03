import { useState } from 'react';
import { Button } from '../ui/button';
import { Field, SheetActions, SheetBody } from '../ui/form';
import { Hand } from '../ui/hand';
import { Sheet } from '../ui/sheet';

interface AddTicketSheetProps {
  visible: boolean;
  onAdd: (title: string) => Promise<string | null>;
  onClose: () => void;
}

function AddTicketForm({ onAdd, onClose }: Omit<AddTicketSheetProps, 'visible'>) {
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setSaving(true);
    setError(null);
    const failure = await onAdd(title.trim());
    setSaving(false);
    if (failure) setError(failure);
    else onClose();
  };

  return (
    <SheetBody>
      <Hand size="xl" bold>
        Add ticket
      </Hand>
      <Field
        label="Ticket title"
        value={title}
        onChange={setTitle}
        placeholder="Ticket title…"
        disabled={saving}
      />
      {error ? (
        <Hand size="sm" color="danger">
          {error}
        </Hand>
      ) : null}
      <SheetActions>
        <Button label="Cancel" variant="ghost" onPress={onClose} disabled={saving} />
        <Button
          label={saving ? 'Adding…' : 'Add'}
          onPress={() => void add()}
          disabled={saving || title.trim().length === 0}
        />
      </SheetActions>
    </SheetBody>
  );
}

export function AddTicketSheet({ visible, onAdd, onClose }: AddTicketSheetProps) {
  return (
    <Sheet visible={visible} onRequestClose={onClose} label="Add a ticket to this board">
      {visible ? <AddTicketForm onAdd={onAdd} onClose={onClose} /> : null}
    </Sheet>
  );
}
