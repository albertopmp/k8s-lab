import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  EntityDashboardViewer,
  EntityGrafanaDashboardsCard,
  isDashboardSelectorAvailable,
  isOverviewDashboardAvailable,
} from '@backstage-community/plugin-grafana';

/**
 * Grafana tab on entity pages (entity-content:grafana): links to the
 * dashboards matching grafana/dashboard-selector on top, and the dashboard in
 * grafana/overview-dashboard embedded below. Shown on entities with either
 * annotation. The embedded dashboard's iframe has no height of its own (about
 * 150px), so it gets a fixed-height box: 1180px fits the whole Service
 * overview dashboard in kiosk mode (it renders 1166px tall; Grafana rows have a
 * fixed height, so it doesn't change with the width).
 */
const grafanaContent = EntityContentBlueprint.make({
  params: {
    path: '/grafana',
    title: 'Grafana',
    filter: entity =>
      Boolean(isDashboardSelectorAvailable(entity)) ||
      isOverviewDashboardAvailable(entity),
    loader: async () => (
      <>
        <EntityGrafanaDashboardsCard />
        <div style={{ height: 1180, marginTop: 24 }}>
          <EntityDashboardViewer />
        </div>
      </>
    ),
  },
});

export const grafanaModule = createFrontendModule({
  pluginId: 'grafana',
  extensions: [grafanaContent],
});
