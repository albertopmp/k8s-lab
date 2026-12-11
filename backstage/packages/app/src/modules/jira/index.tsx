import { useEffect, useState } from 'react';
import { z } from 'zod/v4';
import {
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
  useApi,
} from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  Card,
  CardBody,
  CardHeader,
  CellText,
  ColumnConfig,
  Flex,
  Grid,
  SearchField,
  SortDescriptor,
  Table,
  Text,
  useTable,
} from '@backstage/ui';

type Issue = { id: string; fields: Record<string, any> };
type Config = {
  jql: string;
  jiraUrl: string;
  severityField: string;
  severities: string[];
  columns: { field: string; title: string }[];
};

// Display text of a Jira field value: user, option, status, date, list...
const text = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(text).join(', ');
  if (typeof value === 'object')
    return value.displayName ?? value.name ?? value.value ?? '';
  if (/^\d{4}-\d\d-\d\dT/.test(value))
    return new Date(value).toLocaleDateString();
  return String(value);
};
// Dates sort by their ISO value, everything else by its text.
const sortKey = (value: any) =>
  typeof value === 'string' ? value : text(value);

/** All issues matching the JQL, through the /jira proxy (pages of 100). */
async function searchIssues(
  proxyUrl: string,
  fetch: typeof window.fetch,
  jql: string,
  fields: string[],
): Promise<Issue[]> {
  const issues: Issue[] = [];
  let nextPageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      jql,
      fields: fields.join(','),
      maxResults: '100',
    });
    if (nextPageToken) params.set('nextPageToken', nextPageToken);
    const res = await fetch(`${proxyUrl}/jira/search/jql?${params}`);
    if (!res.ok) throw new Error(`Jira search failed: ${res.status}`);
    const page = await res.json();
    issues.push(...page.issues.map((i: any) => ({ id: i.key, ...i })));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return issues;
}

function JiraTab({ config }: { config: Config }) {
  const { entity } = useEntity();
  const discoveryApi = useApi(discoveryApiRef);
  const fetchApi = useApi(fetchApiRef);
  const [issues, setIssues] = useState<Issue[]>();
  const [error, setError] = useState<Error>();
  const jql = config.jql.replaceAll('{{component}}', entity.metadata.name);
  const fields = [config.severityField, ...config.columns.map(c => c.field)];

  useEffect(() => {
    discoveryApi
      .getBaseUrl('proxy')
      .then(url => searchIssues(url, fetchApi.fetch, jql, fields))
      .then(setIssues, setError);
  }, [jql]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns: ColumnConfig<Issue>[] = [
    {
      id: 'key',
      label: 'Key',
      isRowHeader: true,
      isSortable: true,
      cell: i => (
        <CellText title={i.id} href={`${config.jiraUrl}/browse/${i.id}`} />
      ),
    },
    ...config.columns.map(c => ({
      id: c.field,
      label: c.title,
      isSortable: true,
      cell: (i: Issue) => <CellText title={text(i.fields[c.field])} />,
    })),
  ];
  const value = (i: Issue, column: string) =>
    column === 'key' ? i.id : i.fields[column];

  const { tableProps, search } = useTable<Issue>({
    mode: 'complete',
    data: issues,
    paginationOptions: { pageSize: 20 },
    searchFn: (rows, query) =>
      rows.filter(i =>
        [i.id, ...fields.map(f => text(i.fields[f]))]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    sortFn: (rows, { column, direction }: SortDescriptor) =>
      [...rows].sort((a, b) => {
        const order = String(sortKey(value(a, String(column)))).localeCompare(
          String(sortKey(value(b, String(column)))),
          undefined,
          { numeric: true }, // GB-2 before GB-10
        );
        return direction === 'ascending' ? order : -order;
      }),
  });

  return (
    <Flex direction="column" gap="4">
      <Grid.Root columns="5" gap="4">
        {config.severities.map(severity => (
          <Card key={severity}>
            <CardHeader>
              <Text variant="title-x-small">{severity}</Text>
            </CardHeader>
            <CardBody>
              <Text variant="title-large">
                {issues
                  ? issues.filter(
                      i => text(i.fields[config.severityField]) === severity,
                    ).length
                  : '–'}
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
      <Table columnConfig={columns} {...tableProps} error={error} />
    </Flex>
  );
}

/**
 * Jira tab on component pages (entity-content:mitek-jira): the open issues
 * of the JQL in app-config, with {{component}} replaced by the component's
 * name. One card per severity with its count on top, and a searchable,
 * sortable table of the issues below. Jira is reached through the /jira proxy.
 */
const jiraContent = EntityContentBlueprint.makeWithOverrides({
  configSchema: {
    jql: z.string(),
    jiraUrl: z.string(),
    severityField: z.string(),
    severities: z.array(z.string()),
    columns: z.array(z.object({ field: z.string(), title: z.string() })),
  },
  factory(originalFactory, { config }) {
    return originalFactory({
      path: '/jira',
      title: 'Jira',
      filter: 'kind:component',
      loader: async () => <JiraTab config={config} />,
    });
  },
});

export const mitekJiraPlugin = createFrontendPlugin({
  pluginId: 'mitek-jira',
  extensions: [jiraContent],
});
