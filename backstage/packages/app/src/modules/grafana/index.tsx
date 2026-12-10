import { useLayoutEffect, useRef, useState } from 'react';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  EntityDashboardViewer,
  EntityGrafanaDashboardsCard,
  isDashboardSelectorAvailable,
  isOverviewDashboardAvailable,
} from '@backstage-community/plugin-grafana';

/**
 * The tab's content fills the window from where it starts: the links card on
 * top, and the embedded dashboard taking the rest of the height. The
 * dashboard's iframe has no height of its own (about 150px), and its height
 * can't follow the dashboard (another origin), so a dashboard taller than the
 * window scrolls inside it. At least 400px on short windows.
 */
function GrafanaTab() {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    setTop(ref.current?.getBoundingClientRect().top ?? 0);
  }, []);
  return (
    <div
      ref={ref}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
        height: `calc(100vh - ${top}px - 32px)`, // 32px: the page's bottom padding
      }}
    >
      <EntityGrafanaDashboardsCard />
      <div style={{ flex: 1, minHeight: 400 }}>
        <EntityDashboardViewer />
      </div>
    </div>
  );
}

/**
 * Grafana tab on entity pages (entity-content:grafana): links to the
 * dashboards matching grafana/dashboard-selector on top, and the dashboard in
 * grafana/overview-dashboard embedded below. Shown on entities with either
 * annotation.
 */
const grafanaContent = EntityContentBlueprint.make({
  params: {
    path: '/grafana',
    title: 'Grafana',
    filter: entity =>
      Boolean(isDashboardSelectorAvailable(entity)) ||
      isOverviewDashboardAvailable(entity),
    loader: async () => <GrafanaTab />,
  },
});

export const grafanaModule = createFrontendModule({
  pluginId: 'grafana',
  extensions: [grafanaContent],
});
