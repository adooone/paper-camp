import { useNotificationsSection } from '@/app/features/settings/hooks/use-notifications-section';
import { NOTIFICATION_SETTING_KINDS, type NotificationSettingKind } from '@/types/index';
import { NOTIFICATION_KIND_LABELS, pushDetail } from '../shell/settings-model';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { Switch } from '../ui/switch';
import styles from './settings.module.css';

interface NotificationsSectionProps {
  label: string;
  kinds: Record<NotificationSettingKind, boolean>;
  busy: boolean;
  error: string | null;
  onToggle: (kind: NotificationSettingKind) => void;
}

export function NotificationsSection({
  label,
  kinds,
  busy,
  error,
  onToggle,
}: NotificationsSectionProps) {
  const push = useNotificationsSection();
  const secure = typeof window === 'undefined' || window.isSecureContext;
  return (
    <section className={styles.list} aria-label="Notifications">
      <ListLabel>Notifications · {label}</ListLabel>
      <Rows>
        <ListRow
          title="Push to this browser"
          detail={pushDetail(push, secure)}
          trailing={
            <Switch
              value={push.supported && push.subscribed}
              label="Push to this browser"
              disabled={!push.supported || push.busyDevice || push.permission === 'denied'}
              onChange={() => void push.handleToggleDevice()}
            />
          }
        />
      </Rows>
      <Rows>
        {NOTIFICATION_SETTING_KINDS.map((kind) => (
          <ListRow
            key={kind}
            title={NOTIFICATION_KIND_LABELS[kind].title}
            detail={NOTIFICATION_KIND_LABELS[kind].detail}
            trailing={
              <Switch
                value={kinds[kind]}
                label={NOTIFICATION_KIND_LABELS[kind].title}
                disabled={busy}
                onChange={() => onToggle(kind)}
              />
            }
          />
        ))}
      </Rows>
      {error ? (
        <div className={styles.note} role="alert">
          <Hand size="sm" color="danger">
            {error}
          </Hand>
        </div>
      ) : null}
    </section>
  );
}
