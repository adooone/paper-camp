import { type ReactNode, useState } from 'react';
import { stripHorizonPrefix } from '@/app/features/roadmap/helpers';
import { useSubjectVocabulary } from '@/app/hooks/use-subject-vocabulary';
import type { ResolvedRoadmap } from '@/types/index';
import type { RoadmapItemActions } from '../hooks/use-roadmap-item-screen';
import {
  isNameTaken,
  NO_SUBJECT,
  oneLine,
  type RoadmapItemPlace,
  subjectChoices,
} from '../shell/roadmap-model';
import { Button } from '../ui/button';
import { ChoiceChips, Field, SheetActions, SheetBody, TextArea } from '../ui/form';
import { Hand } from '../ui/hand';

interface SheetFormProps {
  place: RoadmapItemPlace;
  actions: RoadmapItemActions;
  onClose: () => void;
}

interface FormFrameProps {
  title: string;
  error: string | null;
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  disabled?: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children?: ReactNode;
}

function FormFrame({
  title,
  error,
  submitLabel,
  busyLabel,
  busy,
  disabled,
  onSubmit,
  onClose,
  children,
}: FormFrameProps) {
  return (
    <SheetBody>
      <Hand size="xl" bold>
        {title}
      </Hand>
      {children}
      {error ? (
        <Hand size="sm" color="danger">
          {error}
        </Hand>
      ) : null}
      <SheetActions>
        <Button label="Cancel" variant="ghost" onPress={onClose} disabled={busy} />
        <Button
          label={busy ? busyLabel : submitLabel}
          onPress={onSubmit}
          disabled={busy || disabled}
        />
      </SheetActions>
    </SheetBody>
  );
}

const useSubmit = (onClose: () => void) => {
  const [error, setError] = useState<string | null>(null);
  const submit = async (run: () => Promise<string | null>, onDone = onClose) => {
    setError(null);
    const failure = await run();
    if (failure) setError(failure);
    else onDone();
  };
  return { error, submit };
};

interface EditFormProps extends SheetFormProps {
  onRenamed: (name: string) => void;
}

export function EditForm({ place, actions, onClose, onRenamed }: EditFormProps) {
  const { item } = place;
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(oneLine(item.description));
  const [confirming, setConfirming] = useState(false);
  const { error, submit } = useSubmit(onClose);
  const renamed = name.trim() !== item.name;
  const affected = item.ideas.length;

  const save = () => {
    if (renamed && affected > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    void submit(
      () => actions.save(name.trim(), oneLine(description)),
      () => {
        onClose();
        if (renamed) onRenamed(name.trim());
      },
    );
  };

  return (
    <FormFrame
      title="Edit roadmap item"
      error={error}
      submitLabel={confirming ? 'Rename' : 'Save'}
      busyLabel="Saving…"
      busy={actions.busy}
      disabled={name.trim().length === 0}
      onSubmit={save}
      onClose={onClose}
    >
      <Field label="Name" value={name} onChange={setName} disabled={actions.busy || confirming} />
      <TextArea
        label="Description"
        value={description}
        onChange={setDescription}
        placeholder="Description…"
        disabled={actions.busy || confirming}
      />
      {confirming ? (
        <Hand size="sm" color="inkSoft">
          Renames the subject of {affected} {affected === 1 ? 'idea' : 'ideas'}.
        </Hand>
      ) : null}
    </FormFrame>
  );
}

interface AddFormProps {
  roadmap: ResolvedRoadmap;
  onAdd: (horizon: string, name: string, description: string) => Promise<string | null>;
  onClose: () => void;
}

export function AddForm({ roadmap, onAdd, onClose }: AddFormProps) {
  const [horizon, setHorizon] = useState(roadmap.horizons[0]?.title);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const { error, submit } = useSubmit(onClose);
  const taken = isNameTaken(roadmap, name);
  const ready = horizon !== undefined && name.trim() !== '' && !taken;

  const add = async () => {
    if (!ready || busy) return;
    setBusy(true);
    await submit(() => onAdd(horizon, name.trim(), oneLine(description)));
    setBusy(false);
  };

  return (
    <FormFrame
      title="Add to the roadmap"
      error={taken ? 'The roadmap already has an item with this name.' : error}
      submitLabel="Add item"
      busyLabel="Adding…"
      busy={busy}
      disabled={!ready}
      onSubmit={() => void add()}
      onClose={onClose}
    >
      <ChoiceChips
        label="Horizon"
        options={roadmap.horizons.map(({ title }) => ({
          value: title,
          label: stripHorizonPrefix(title),
        }))}
        value={horizon}
        onChange={setHorizon}
        disabled={busy}
      />
      <Field
        label="Name"
        value={name}
        onChange={setName}
        onSubmit={() => void add()}
        placeholder="Item name…"
        disabled={busy}
      />
      <TextArea
        label="Description"
        value={description}
        onChange={setDescription}
        placeholder="What it is for, in a sentence or two…"
        disabled={busy}
      />
    </FormFrame>
  );
}

interface MoveFormProps extends SheetFormProps {
  horizons: string[];
}

export function MoveForm({ actions, onClose, horizons }: MoveFormProps) {
  const [target, setTarget] = useState<string | undefined>(horizons[0]);
  const { error, submit } = useSubmit(onClose);
  return (
    <FormFrame
      title="Move to another horizon"
      error={error}
      submitLabel="Move"
      busyLabel="Moving…"
      busy={actions.busy}
      disabled={!target}
      onSubmit={() => {
        if (target) void submit(() => actions.move(target));
      }}
      onClose={onClose}
    >
      <ChoiceChips
        label="Horizon"
        options={horizons.map((title) => ({ value: title, label: title }))}
        value={target}
        onChange={setTarget}
        disabled={actions.busy}
      />
    </FormFrame>
  );
}

interface RemoveFormProps extends SheetFormProps {
  onRemoved: () => void;
}

export function RemoveForm({ place, actions, onClose, onRemoved }: RemoveFormProps) {
  const { error, submit } = useSubmit(onClose);
  return (
    <FormFrame
      title={`Remove ${place.item.name}?`}
      error={error}
      submitLabel="Remove"
      busyLabel="Removing…"
      busy={actions.busy}
      onSubmit={() => void submit(actions.remove, onRemoved)}
      onClose={onClose}
    >
      <Hand size="sm" color="inkSoft">
        Its ideas keep their subject.
      </Hand>
    </FormFrame>
  );
}

interface PromoteFormProps extends SheetFormProps {
  thought?: string;
}

export function PromoteForm({ place, actions, onClose, thought }: PromoteFormProps) {
  const { item } = place;
  const { subjects } = useSubjectVocabulary();
  const [subject, setSubject] = useState(item.name);
  const { error, submit } = useSubmit(onClose);
  return (
    <FormFrame
      title={thought ?? item.name}
      error={error}
      submitLabel="Promote to idea"
      busyLabel="Promoting…"
      busy={actions.busy}
      onSubmit={() =>
        void submit(() => actions.promote(subject === NO_SUBJECT ? undefined : subject, thought))
      }
      onClose={onClose}
    >
      {!thought && item.description ? (
        <Hand size="sm" color="inkSoft">
          {item.description}
        </Hand>
      ) : null}
      <ChoiceChips
        label="Subject"
        options={subjectChoices(subjects, item.name)}
        value={subject}
        onChange={setSubject}
        disabled={actions.busy}
      />
    </FormFrame>
  );
}
