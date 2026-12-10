import { useEffect, useState } from 'react';
import {
  type FieldExtensionComponentProps,
  useTemplateSecrets,
} from '@backstage/plugin-scaffolder-react';
import { createFormField } from '@backstage/plugin-scaffolder-react/alpha';
import type { MitekSecretsPlan } from '@internal/backstage-plugin-mitek-kargo-common';
import Box from '@material-ui/core/Box';
import FormControl from '@material-ui/core/FormControl';
import FormHelperText from '@material-ui/core/FormHelperText';
import FormLabel from '@material-ui/core/FormLabel';
import TextField from '@material-ui/core/TextField';
import Typography from '@material-ui/core/Typography';
import { useTheme } from '@material-ui/core/styles';
import { RiCheckboxCircleFill, RiErrorWarningFill } from '@remixicon/react';
import { useMitekKargo } from '../useMitekKargo';
import { formValue } from './KargoSelect';

type Options = { entityField?: string; stageField?: string };

/**
 * Mitek: the AWS secrets the component in another field depends on, as they
 * stand in the Stage chosen in another field (`ui:options.entityField` /
 * `stageField`, defaults `component` / `stage`).
 *
 * A green check marks a secret with all its keys; a warning, one that doesn't
 * exist, lacks keys, or has keys no longer in catalog-info. Each missing key
 * gets a password field. Values go to the task's secrets as
 * `secrets["<resource>/<key>"]`, never into the form data, so they are not
 * shown or stored with the task. The form data lists the keys to write and
 * stays empty until every missing key has a value: mark the field `required`.
 */
function MitekSecretsInput(
  field: FieldExtensionComponentProps<Record<string, string[]>, Options>,
) {
  const kargo = useMitekKargo();
  const theme = useTheme();
  const { setSecrets } = useTemplateSecrets();
  const options = field.uiSchema['ui:options'];
  const entityRef = formValue(field, options?.entityField ?? 'component');
  const stage = formValue(field, options?.stageField ?? 'stage');
  const [plan, setPlan] = useState<MitekSecretsPlan>(); // undefined while loading
  const [values, setValues] = useState<Record<string, string>>({}); // "<resource>/<key>" → value
  const [error, setError] = useState<string>();

  useEffect(() => {
    setPlan(undefined);
    setValues({});
    setError(undefined);
    if (!entityRef || !stage) return undefined;

    let current = true;
    kargo
      .planSecrets(entityRef, stage)
      .then(result => current && setPlan(result))
      .catch((e: Error) => current && setError(e.message));
    return () => {
      current = false;
    };
    // `kargo` is a new object every render; the two fields say when to reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityRef, stage]);

  const setValue = (id: string, value: string) => {
    setValues(prev => ({ ...prev, [id]: value }));
    setSecrets({ [id]: value });
  };

  // Form data: the keys to write per secret, once every one has a value.
  const { formData, onChange } = field;
  const keys =
    plan &&
    plan.items.every(s =>
      s.missingKeys.every(k => values[`${s.resource}/${k}`]),
    )
      ? Object.fromEntries(plan.items.map(s => [s.resource, s.missingKeys]))
      : undefined;
  useEffect(() => {
    if (JSON.stringify(keys) !== JSON.stringify(formData)) onChange(keys);
  }, [keys, formData, onChange]);

  let helperText = field.schema.description;
  if (error) helperText = error;
  else if (!entityRef || !stage)
    helperText = 'Select a component and Stage first';
  else if (!plan) helperText = "Checking the component's secrets in AWS…";
  else if (plan.items.length === 0)
    helperText = 'This component depends on no AWS Secrets';

  return (
    <FormControl
      fullWidth
      margin="normal"
      required={field.required}
      error={!!error || !!field.rawErrors?.length}
    >
      <FormLabel>{field.schema.title}</FormLabel>
      <FormHelperText>{helperText}</FormHelperText>
      {plan?.region && (
        <Typography variant="caption" color="textSecondary">
          AWS Account: {plan.accountName} ({plan.accountId}) - Region:{' '}
          {plan.region}
        </Typography>
      )}
      {plan?.items.map(s => {
        const ok = !s.missingKeys.length && !s.extraKeys.length;
        let status = 'AWS Secret exists with all its keys';
        if (!s.exists)
          status =
            'AWS Secret does NOT exist. Enter the secret values for its keys below and it will be created.';
        else if (s.missingKeys.length)
          status = `AWS Secret keys MISSING. Enter the secret values below.`;
        return (
          <Box key={s.resource} mt={2}>
            <Box display="flex" alignItems="center" style={{ gap: 8 }}>
              {ok ? (
                <RiCheckboxCircleFill
                  size={18}
                  color={theme.palette.success.main}
                />
              ) : (
                <RiErrorWarningFill
                  size={18}
                  color={theme.palette.warning.main}
                />
              )}
              <Typography variant="subtitle2">{s.awsName}</Typography>
            </Box>
            <Typography variant="body2">{status}</Typography>
            {s.extraKeys.length > 0 && (
              <Typography variant="body2">
                Keys no longer in catalog-info are kept:{' '}
                {s.extraKeys.join(', ')}
              </Typography>
            )}
            {s.missingKeys.map(key => (
              <TextField
                key={key}
                label={key}
                type="password"
                autoComplete="new-password"
                margin="dense"
                fullWidth
                value={values[`${s.resource}/${key}`] ?? ''}
                onChange={e => setValue(`${s.resource}/${key}`, e.target.value)}
              />
            ))}
          </Box>
        );
      })}
    </FormControl>
  );
}

export const mitekSecretsInputField = createFormField({
  name: 'MitekSecretsInput',
  component: MitekSecretsInput,
});
