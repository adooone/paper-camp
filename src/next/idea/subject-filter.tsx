import { NO_SUBJECT, type SubjectCount, subjectLabel } from '../shell/ideas-model';
import { SideFilter } from '../ui/side-filter';

interface SubjectFilterProps {
  subjects: SubjectCount[];
  current: string | null;
  onSelect: (subject: string | null) => void;
}

export function SubjectFilter({ subjects, current, onSelect }: SubjectFilterProps) {
  return (
    <SideFilter
      title="Subjects"
      label="Filter by subject"
      clearHint="Show every subject"
      options={subjects.map(({ subject, count }) => ({
        id: subject,
        label: subjectLabel(subject),
        count,
        soft: subject === NO_SUBJECT,
      }))}
      current={current}
      onSelect={onSelect}
      narrow="active"
    />
  );
}
