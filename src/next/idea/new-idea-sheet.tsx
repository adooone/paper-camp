import { useState } from 'react';
import { Button } from '../ui/button';
import { Field, SheetActions, SheetBody, TextArea } from '../ui/form';
import { Hand } from '../ui/hand';
import { Sheet } from '../ui/sheet';

interface NewIdeaSheetProps {
  visible: boolean;
  onAdd: (title: string, content: string) => Promise<string | null>;
  onClose: () => void;
}

function NewIdeaForm({ onAdd, onClose }: Omit<NewIdeaSheetProps, 'visible'>) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = !saving && title.trim().length > 0;

  const add = async () => {
    if (!ready) return;
    setSaving(true);
    setError(null);
    const failure = await onAdd(title.trim(), content.trim());
    setSaving(false);
    if (failure) setError(failure);
    else onClose();
  };

  return (
    <SheetBody>
      <Hand size="xl" bold>
        New idea
      </Hand>
      <Field
        label="Idea title"
        value={title}
        onChange={setTitle}
        onSubmit={() => void add()}
        placeholder="Short title, up to 40 characters"
        disabled={saving}
      />
      <TextArea
        label="Description"
        value={content}
        onChange={setContent}
        placeholder="Optional details…"
        disabled={saving}
      />
      {error ? (
        <Hand size="sm" color="danger">
          {error}
        </Hand>
      ) : null}
      <SheetActions>
        <Button label="Cancel" variant="ghost" onPress={onClose} disabled={saving} />
        <Button label={saving ? 'Adding…' : 'Add'} onPress={() => void add()} disabled={!ready} />
      </SheetActions>
    </SheetBody>
  );
}

export function NewIdeaSheet({ visible, onAdd, onClose }: NewIdeaSheetProps) {
  return (
    <Sheet visible={visible} onRequestClose={onClose} label="New idea">
      {visible ? <NewIdeaForm onAdd={onAdd} onClose={onClose} /> : null}
    </Sheet>
  );
}
