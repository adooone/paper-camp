import { useNavigate, useParams } from '@tanstack/react-router';
import { useProjectName } from '../hooks/use-project-name';
import { useRoadmapScreen } from '../hooks/use-roadmap-screen';
import { HorizonGroup } from '../roadmap/horizon-group';
import { ItemRow } from '../roadmap/item-row';
import { ItemView } from '../roadmap/item-view';
import styles from '../roadmap/roadmap.module.css';
import { BackHeader } from '../shell/back-header';
import {
  findItem,
  goalLine,
  ideaStatusStamp,
  matchesSearch,
  openUnfiled,
} from '../shell/roadmap-model';
import { ideaPath, roadmapItemPath, SCREEN_PATHS } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { Stamp } from '../ui/stamp';

export const RoadmapPage = () => {
  const screen = useRoadmapScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const { roadmap } = screen;
  const horizons =
    roadmap?.horizons.map((horizon) => ({
      ...horizon,
      items: horizon.items.filter((item) => matchesSearch(item, screen.search)),
    })) ?? [];
  const concerns = roadmap?.standingConcerns.filter((item) => matchesSearch(item, screen.search));
  const unfiled = roadmap ? openUnfiled(roadmap.unfiled) : [];
  const { item: itemName } = useParams({ strict: false }) as { item?: string };
  const place = roadmap && itemName ? findItem(roadmap, itemName) : null;
  const openIdea = (id: string) => void navigate({ to: ideaPath(id) });
  const openItem = (name: string) => void navigate({ to: roadmapItemPath(name) });
  const toList = () => void navigate({ to: SCREEN_PATHS.roadmap });

  const list = (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Roadmap'}
      />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <div className={styles.note}>
            <Hand size="sm" color="inkSoft">
              Couldn't load the roadmap.
            </Hand>
            <Button
              label="Try again"
              variant="secondary"
              size="sm"
              onPress={() => void screen.reload()}
              className={styles.inline}
            />
          </div>
        ) : null}
        {screen.load === 'missing' ? (
          <EmptyState title="No roadmap yet" line="There is no ROADMAP.md at the project root." />
        ) : null}
        {roadmap ? (
          <>
            {roadmap.goal ? (
              <Hand size="sm" color="inkSoft">
                {goalLine(roadmap.goal)}
              </Hand>
            ) : null}
            {/* folk-ui's Input is a sketched field; the phone's search is a plain stroked input. */}
            <input
              type="search"
              value={screen.search}
              onChange={(event) => screen.setSearch(event.target.value)}
              placeholder="Search roadmap…"
              aria-label="Search roadmap"
              className={styles.search}
            />
            {horizons.map((horizon) => (
              <HorizonGroup
                key={horizon.title}
                horizon={horizon}
                selected={itemName}
                onOpen={openItem}
              />
            ))}
            {concerns && concerns.length > 0 ? (
              <div className={styles.group}>
                <ListLabel>Standing concerns</ListLabel>
                <Rows>
                  {concerns.map((item) => (
                    <ItemRow
                      key={item.name}
                      item={item}
                      selected={item.name === itemName}
                      onOpen={openItem}
                    />
                  ))}
                </Rows>
              </div>
            ) : null}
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
    <SkeletonRows />
  ) : (
    <EmptyState
      title={itemName ? "Couldn't find that item" : 'Pick an item'}
      line={itemName ? 'It is no longer on the roadmap.' : 'Its ideas and thoughts open here.'}
      actionLabel={itemName ? 'Back to the roadmap' : undefined}
      onAction={itemName ? toList : undefined}
    />
  );

  return (
    <Split
      listLabel="Roadmap"
      detailLabel="Roadmap item"
      list={list}
      detail={detail}
      detailOpen={Boolean(itemName)}
    />
  );
};
