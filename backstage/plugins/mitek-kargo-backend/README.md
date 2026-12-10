# mitek-kargo-backend

Mitek Kargo integration for the Backstage backend. One package, two features:

| Export | What it adds |
|---|---|
| default (`mitekKargoPlugin`) | Routes at `/api/mitek-kargo` used by the `mitek-kargo` frontend fields |
| `mitekKargoScaffolderModule` | The `mitek:aws:secrets:sync` and `mitek:kargo:promote` scaffolder actions |

Routes:

- `GET /projects/:project/warehouses/:warehouse/freight` the 10 newest Freight of a Warehouse
- `GET /projects/:project/freight/:freight/stages` Stages the Freight can be promoted to (Kargo decides per Stage)
- `GET /secrets?entityRef=&stage=` the component's AWS secrets (Resources of type `aws-secret`) and the keys each lacks in the Stage, plus the Stage's AWS account and region (`mitek.io/aws-*` annotations)

Action (`mitek:aws:secrets:sync`): inputs `entityRef`, `stage`. Checks AWS
again and writes each missing key from the task's secrets
(`secrets["<resource>/<key>"]`); keys no longer in catalog-info only log a
warning. **AWS is mocked** (`secrets.ts`): secrets live in the backend's
memory, seeded with guestbook's three cases, and reset on restart.

Action (`mitek:kargo:promote`): inputs `entityRef`, `freight`, `stage`;
output `promotionUrl`. Reads the Kargo Project from the component, promotes,
logs each phase and waits up to 10 minutes. The component's owner gets a
Backstage notification (topic `kargo`) when it succeeds or fails. It doesn't repeat checks the form
already does: Kargo rejects invalid promotions and its message fails the step.

Files: `MitekKargoClient.ts` (Kargo REST API), `MitekKargoError.ts`,
`router.ts` + `plugin.ts`, `secrets.ts` (AWS mock and secrets plan),
`syncSecretsAction.ts` + `promoteAction.ts` + `scaffolderModule.ts`.

```yaml
mitek:
  kargo:
    baseUrl: http://kargo-api.apps-prd.svc.cluster.local
    token: ${KARGO_API_TOKEN}   # kargo-promoter API token
    uiUrl: http://localhost:8081
```
