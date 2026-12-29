import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { useAddRoadmapItem } from '../hooks/use-add-roadmap-item';
import { useProjectName } from '../hooks/use-project-name';
import { useRoadmapScreen } from '../hooks/use-roadmap-screen';
import { HorizonGroup } from '../roadmap/horizon-group';
import { ItemRow } from '../roadmap/item-row';
import { AddForm } from '../roadmap/item-sheets';
import { ItemView } from '../roadmap/item-view';
import styles from '../roadmap/roadmap.module.css';
import { BackHeader } from '../shell/back-header';
import { PageControls } from '../shell/page-controls';
import {
  findItem,
  goalLine,
  ideaStatusStamp,
  itemDetail,
  matchesSearch,
  openUnfiled,
  stateOptions,
  visibleHorizons,
} from '../shell/roadmap-model';
import { ideaPath, roadmapItemPath, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Field } from '../ui/form';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { Sheet } from '../ui/sheet';
import { SideFilter } from '../ui/side-filter';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { Stamp } from '../ui/stamp';

export const RoadmapPage = () => {
  const screen = useRoadmapScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const { roadmap } = screen;
  const wide = useMediaQuery(WIDE_QUERY);
  const addItem = useAddRoadmapItem();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const states = roadmap && wide ? stateOptions(roadmap) : [];
  const state = states.some((option) => option.id === picked) ? picked : null;
  const searching = screen.search.trim() !== '';
  const narrowed = searching || state !== null;
  const horizons = visibleHorizons(roadmap?.horizons ?? [], screen.search, state);
  // The state filter is about horizon items, so only a search narrows these two.
  const concerns =
    roadmap?.standingConcerns.filter((item) => matchesSearch(item, screen.search)) ?? [];
  const unfiled = roadmap
    ? openUnfiled(roadmap.unfiled).filter((entity) =>
        entity.title.toLowerCase().includes(screen.search.trim().toLowerCase()),
      )
    : [];
  const { item: itemName } = useParams({ strict: false }) as { item?: string };
  const place = roadmap && itemName ? findItem(roadmap, itemName) : null;
  const openIdea = (id: string) => void navigate({ to: ideaPath(id) });
  const openItem = (name: string) => void navigate({ to: roadmapItemPath(name) });
  const toList = () => void navigate({ to: SCREEN_PATHS.roadmap });

  const concernRows =
    concerns.length > 0 ? (
      <div className={styles.group}>
        <ListLabel>Standing concerns</ListLabel>
        <Rows>
          {concerns.map((item) =>
            wide ? (
              <ListRow
                key={item.name}
                title={item.name}
                detail={itemDetail(item)}
                accessibilityLabel={`Open ${item.name}`}
                onPress={() => openItem(item.name)}
              />
            ) : (
              <ItemRow key={item.name} item={item} wide={false} onOpen={openItem} />
            ),
          )}
        </Rows>
      </div>
    ) : null;

  const list = (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Roadmap'}
      />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError line="Couldn't load the roadmap." onRetry={() => void screen.reload()} />
        ) : null}
        {screen.load === 'missing' ? (
          <EmptyState title="No roadmap yet" line="There is no ROADMAP.md at the project root." />
        ) : null}
        {roadmap ? (
          <>
            {roadmap.goal && !wide ? (
              <Hand size="sm" color="inkSoft">
                {goalLine(roadmap.goal)}
              </Hand>
            ) : null}
            <PageControls
              actions={
                <div className={styles.toolbar}>
                  <Field
                    type="search"
                    label="Search roadmap"
                    value={screen.search}
                    onChange={screen.setSearch}
                    placeholder="Search roadmap…"
                  />
                  {roadmap.horizons.length > 0 ? (
                    <Button
                      label="Add item"
                      size="sm"
                      onPress={() => setAdding(true)}
                      className={styles.addItem}
                    />
                  ) : null}
                </div>
              }
            />
            <div className={styles.columns}>
              {wide ? (
                <aside className={styles.side} aria-label="About the roadmap">
                  {roadmap.goal ? (
                    <div className={styles.group}>
                      <ListLabel>Goal</ListLabel>
                      <div className={styles.note}>
                        <Hand size="sm">{goalLine(roadmap.goal)}</Hand>
                      </div>
                    </div>
                  ) : null}
                  <SideFilter
                    title="State"
                    label="Filter by state"
                    clearHint="Show every item"
                    options={states}
                    current={state}
                    onSelect={setPicked}
                    narrow="all"
                  />
                  {concernRows}
                </aside>
              ) : null}
              <div className={styles.main}>
                {narrowed && horizons.length === 0 ? (
                  <div className={styles.note}>
                    <Hand size="sm" color="inkSoft">
                      {searching
                        ? `No item matches “${screen.search.trim()}”.`
                        : 'No item is in this state.'}
                    </Hand>
                  </div>
                ) : null}
                {horizons.map((horizon) => (
                  <HorizonGroup
                    key={horizon.title}
                    horizon={horizon}
                    wide={wide}
                    narrowed={narrowed}
                    onOpen={openItem}
                  />
                ))}
                {wide ? null : concernRows}
                {unfiled.length > 0 ? (
                  <div className={styles.group}>
                    <ListLabel trailing={<Stamp meaning="parked">{String(unfiled.length)}</Stamp>}>
                      Unfiled
                    </ListLabel>
                    <div className={styles.note}>
                      <Hand size="xs" color="inkFaint">
                        Ideas with no subject on the map.
                      </Hand>
                    </div>
                    <Rows>
                      {unfiled.map((entity) => {
                        const stamp = ideaStatusStamp(entity.status);
                        return (
                          <ListRow
                            key={entity.id}
                            title={entity.title}
                            eyebrow={entity.id}
                            trailing={<Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>}
                            accessibilityLabel={`Open ${entity.id}`}
                            onPress={() => openIdea(entity.id)}
                          />
                        );
                      })}
                    </Rows>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );

  const detail = place ? (
    <ItemView
      key={place.item.name}
      place={place}
      otherHorizons={(roadmap?.horizons ?? [])
        .map((horizon) => horizon.title)
        .filter((title) => title !== place.horizonTitle)}
      onBack={toList}
      onOpenIdea={openIdea}
      onRenamed={(name) => void navigate({ to: roadmapItemPath(name), replace: true })}
      onRemoved={toList}
    />
  ) : itemName && screen.load === 'loading' ? (
    <SkeletonRows page />
  ) : (
    <EmptyState
      title="Couldn't find that item"
      line="It is no longer on the roadmap."
      actionLabel="Back to the roadmap"
      onAction={toList}
    />
  );

  return (
    <>
      <Split
        listLabel="Roadmap"
        detailLabel="Roadmap item"
        list={list}
        detail={detail}
        detailOpen={Boolean(itemName)}
      />
      <Sheet visible={adding} onRequestClose={() => setAdding(false)} label="Add to the roadmap">
        {roadmap && adding ? (
          <AddForm roadmap={roadmap} onAdd={addItem} onClose={() => setAdding(false)} />
        ) : null}
      </Sheet>
    </>
  );
};
