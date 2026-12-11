import { useEffect, useState } from 'react';
import { z } from 'zod/v4';
import {
  createFrontendPlugin,
  fetchApiRef,
  useApi,
} from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  Card,
  CardBody,
  CardHeader,
  Cell,
  CellText,
  Flex,
  Grid,
  Link,
  SearchField,
  Table,
  Text,
  useTable,
} from '@backstage/ui';

/** The tab's config in app-config (entity-content:mitek-jira). */
const configSchema = z.object({
  jql: z.string(),
  jiraUrl: z.string(),
  severityField: z.string(),
  severities: z.array(z.string()),
  columns: z.array(z.object({ field: z.string(), title: z.string() })),
});
type Config = z.infer<typeof configSchema>;

/** An issue as table row: its key as id, plus each field's display text. */
type Row = { id: string } & Record<string, string>;

// Severity colors (cards and Severity column), in app-config order.
const colors = ['#9c27b0', '#e53935', '#fb8c00', '#fdd835', '#4fc3f7'];

// Display text of a Jira field value: user, option, list, date (YYYY-MM-DD,
// so it also sorts as text)...
const text = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(text).join(', ');
  if (typeof value === 'object')
    return value.displayName ?? value.name ?? value.value ?? '';
  return /^\d{4}-\d\d-\d\dT/.test(value) ? value.slice(0, 10) : String(value);
};

/** All issues matching the JQL as rows, through the /jira proxy. */
async function searchIssues(
  fetch: typeof window.fetch,
  jql: string,
  fields: string[],
): Promise<Row[]> {
  const rows: Row[] = [];
  let nextPageToken = '';
  do {
    const params = new URLSearchParams({ jql, maxResults: '100' });
    params.set('fields', fields.join(','));
    if (nextPageToken) params.set('nextPageToken', nextPageToken);
    const res = await fetch(`plugin://proxy/jira/search/jql?${params}`);
    if (!res.ok) throw new Error(`Jira search failed: ${res.status}`);
    const page = await res.json();
    for (const issue of page.issues)
      rows.push({
        id: issue.key,
        ...Object.fromEntries(fields.map(f => [f, text(issue.fields[f])])),
      });
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return rows;
}

function JiraTab({ config }: { config: Config }) {
  const { entity } = useEntity();
  const fetchApi = useApi(fetchApiRef);
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState<Error>();
  const jql = config.jql.replaceAll('{{component}}', entity.metadata.name);
  const severity = config.severityField;
  const colorOf = (value: string) => colors[config.severities.indexOf(value)];

  useEffect(() => {
    const fields = [severity, ...config.columns.map(c => c.field)];
    searchIssues(fetchApi.fetch, jql, fields).then(setRows, setError);
  }, [jql]); // eslint-disable-line react-hooks/exhaustive-deps

  // filter: the severity of the selected card ('' = all).
  const { tableProps, search, filter } = useTable<Row, string>({
    mode: 'complete',
    data: rows,
    paginationOptions: { pageSize: 20 },
    filterFn: (data, value) =>
      value ? data.filter(r => r[severity] === value) : data,
    searchFn: (data, query) =>
      data.filter(r =>
        Object.values(r).join(' ').toLowerCase().includes(query.toLowerCase()),
      ),
    sortFn: (data, { column, direction }) =>
      [...data].sort(
        (a, b) =>
          // numeric: VULNV2-2 before VULNV2-10, 9.8 before 10.0
          a[column].localeCompare(b[column], undefined, { numeric: true }) *
          (direction === 'ascending' ? 1 : -1),
      ),
  });

  return (
    <Flex direction="column" gap="4">
      <Grid.Root columns="5" gap="4">
        {config.severities.map(value => (
          <Card
            key={value}
            label={`Show ${value} issues`}
            onPress={() => filter.onChange(filter.value === value ? '' : value)}
            style={{
              borderLeft: `6px solid ${colorOf(value)}`,
              background: `color-mix(in srgb, ${colorOf(
                value,
              )} 18%, transparent)`,
              outline:
                filter.value === value
                  ? `2px solid ${colorOf(value)}`
                  : undefined,
            }}
          >
            <CardHeader>
              <Text variant="title-x-small">{value}</Text>
            </CardHeader>
            <CardBody>
              <Text variant="title-large">
                {rows?.filter(r => r[severity] === value).length ?? '–'}
              </Text>
            </CardBody>
          </Card>
        ))}
      </Grid.Root>
      <SearchField
        aria-label="Search issues"
        placeholder="Search issues"
        value={search.value}
        onChange={search.onChange}
      />
      <Table
        {...tableProps}
        error={error}
        columnConfig={[
          {
            id: 'id',
            label: 'Key',
            isRowHeader: true,
            isSortable: true,
            cell: r => (
              <Cell>
                <Link href={`${config.jiraUrl}/browse/${r.id}`} target="_blank">
                  {r.id}
                </Link>
              </Cell>
            ),
          },
          ...config.columns.map(c => ({
            id: c.field,
            label: c.title,
            isSortable: true,
            cell: (r: Row) => (
              <CellText
                title={r[c.field]}
                leadingIcon={
                  c.field === severity && (
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: colorOf(r[c.field]),
                      }}
                    />
                  )
                }
              />
            ),
          })),
        ]}
      />
    </Flex>
  );
}

/**
 * Jira tab on component pages (entity-content:mitek-jira): the issues of the
 * JQL in app-config, with {{component}} replaced by the component's name. One
 * colored card per severity with its count on top (click one to show only that
 * severity, again to show all), and a searchable, sortable table below. Jira
 * is reached through the /jira proxy.
 */
const jiraContent = EntityContentBlueprint.makeWithOverrides({
  configSchema: configSchema.shape,
  factory(originalFactory, { config }) {
    return originalFactory({
      path: '/jira',
      title: 'VULNV2',
      filter: 'kind:component',
      loader: async () => <JiraTab config={config} />,
    });
  },
});

export const mitekJiraPlugin = createFrontendPlugin({
  pluginId: 'mitek-jira',
  extensions: [jiraContent],
});
