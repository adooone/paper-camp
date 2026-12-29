import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import type { WorklistEntry } from '@/types/index';
import { useIdeasScreen } from '../hooks/use-ideas-screen';
import { NewIdeaSheet } from '../idea/new-idea-sheet';
import { SubjectFilter } from '../idea/subject-filter';
import {
  isFoldable,
  progressOf,
  rowFacts,
  STATUS_HEADING,
  subjectLabel,
  TAB_EMPTY,
  TAB_LABEL,
  WORK_TABS,
  type WorkTab,
} from '../shell/ideas-model';
import { PageControls } from '../shell/page-controls';
import { relativeDay } from '../shell/repo-status';
import { entityPath, ideaPath, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Field } from '../ui/form';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { SubIsland } from '../ui/sub-island';
import { IdeaColumn } from './idea-column';
import styles from './ideas-page.module.css';

const NAV_ISLAND_SPACE = 84;

const isWorkTab = (id: string): id is WorkTab => WORK_TABS.some((tab) => tab === id);

export const IdeasPage = () => {
  const screen = useIdeasScreen();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const params = useParams({ strict: false }) as { ideaId?: string; ticketId?: string };
  const ideaId = params.ticketId ?? params.ideaId;
  const boardId = params.ticketId ? params.ideaId : undefined;
  const back = () => void navigate({ to: boardId ? ideaPath(boardId) : SCREEN_PATHS.ideas });
  const open = (entry: WorklistEntry) => () => void navigate({ to: entityPath(entry) });
  const ready = screen.load === 'ready';
  const searching = screen.query.trim() !== '';
  const emptyLine = searching
    ? `Nothing matches “${screen.query.trim()}”.`
    : screen.subject !== null
      ? `Nothing here under “${subjectLabel(screen.subject)}”.`
      : TAB_EMPTY[screen.tab];
  const [adding, setAdding] = useState(false);
  const addIdea = async (title: string, content: string) => {
    const added = await screen.add(title, content);
    if ('error' in added) return added.error;
    void navigate({ to: ideaPath(added.id) });
    return null;
  };

  const segments = (
    <SubIsland
      segments={WORK_TABS.map((id) => ({
        id,
        label: TAB_LABEL[id],
        count: screen.counts?.[id],
      }))}
      current={screen.tab}
      onSelect={(id) => isWorkTab(id) && screen.selectTab(id)}
      bottomSpace={wide ? 0 : NAV_ISLAND_SPACE}
      docked={!wide}
    />
  );

  const groupRows = (entries: WorklistEntry[]) => (
    <Rows>
      {entries.map((entry) => (
        <ListRow
          key={entry.id}
          eyebrow={entry.id}
          title={entry.title}
          detail={wide ? undefined : (progressOf(entry) ?? undefined)}
          trailing={
            wide ? (
              <Hand size="xs" color="inkFaint">
                {rowFacts(entry, relativeDay(entry.updated ?? entry.created))}
              </Hand>
            ) : undefined
          }
          accessibilityLabel={`Open ${entry.title}`}
          onPress={open(entry)}
        />
      ))}
    </Rows>
  );

  const actions = (
    <div className={styles.toolbar}>
      <Field
        type="search"
        label="Search ideas"
        value={screen.query}
        onChange={screen.setQuery}
        placeholder="Search ideas…"
      />
      <Button
        label="New idea"
        size="sm"
        onPress={() => setAdding(true)}
        className={styles.newIdea}
      />
    </div>
  );

  const list = (
    <div className={styles.listColumn}>
      <PageControls tabs={wide ? segments : undefined} actions={actions} />
      <div className={styles.columns}>
        <SubjectFilter
          subjects={screen.subjects}
          current={screen.subject}
          onSelect={screen.selectSubject}
        />
        <div className={styles.main}>
          {screen.load === 'loading' ? <SkeletonRows /> : null}
          {screen.load === 'unreachable' ? (
            <LoadError
              line={`Couldn't reach ${screen.projectName ?? 'this project'}, so the ideas can't be read.`}
              onRetry={screen.retry}
            />
          ) : null}
          {ready && screen.entries.length === 0 ? (
            <EmptyState
              title="No ideas yet"
              line={`Ideas on ${screen.projectName ?? 'this project'} will show up here.`}
            />
          ) : null}
          {ready && screen.entries.length > 0 && screen.groups.length === 0 ? (
            <div className={styles.centered}>
              <Hand size="base" color="inkSoft">
                {emptyLine}
              </Hand>
            </div>
          ) : null}
          {screen.groups.map((group) => {
            const foldable = isFoldable(group.status) && !searching;
            const isOpen = searching || screen.isOpen(group.status);
            const count = group.entries.length;
            const hidden = count - screen.limitOf(group.status);
            return (
              <div key={group.status} className={styles.group}>
                <ListLabel
                  onPress={foldable ? () => screen.toggle(group.status) : undefined}
                  trailing={
                    <Hand size="sm" bold color="inkSoft">
                      {foldable ? `${count} ${isOpen ? '▾' : '▸'}` : String(count)}
                    </Hand>
                  }
                >
                  {STATUS_HEADING[group.status]}
                </ListLabel>
                {isOpen ? groupRows(group.entries.slice(0, screen.limitOf(group.status))) : null}
                {isOpen && hidden > 0 ? (
                  <Button
                    label={`Show more (${hidden})`}
                    accessibilityLabel={`Show more ${STATUS_HEADING[group.status].toLowerCase()}, ${hidden} hidden`}
                    variant="secondary"
                    size="sm"
                    onPress={() => screen.showMore(group.status)}
                    className={styles.more}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {wide ? null : segments}
    </div>
  );

  return (
    <>
      <Split
        listLabel="Ideas"
        detailLabel="Idea"
        list={list}
        detail={ideaId ? <IdeaColumn ideaId={ideaId} onBack={wide ? undefined : back} /> : null}
        detailOpen={Boolean(ideaId)}
      />
      <NewIdeaSheet visible={adding} onAdd={addIdea} onClose={() => setAdding(false)} />
    </>
  );
};
