import { useMemo } from "react";
import { t } from "ttag";

import { useListLlmModelsQuery } from "metabase/api";
import { getErrorMessage, useAdminSetting } from "metabase/api/utils";
import { SetByEnvVar } from "metabase/common/components/SetByEnvVar";
import { Select, Stack, Text } from "metabase/ui";
import type { LlmConnectionModels } from "metabase-types/api";

export type LlmModelSettingKey = "llm-metabot-provider" | "llm-title-model";

export function LlmModelPicker({
  settingKey = "llm-metabot-provider",
  label = t`Model`,
  description = t`Metabot uses this model by default. Models are listed per connected provider.`,
}: {
  settingKey?: LlmModelSettingKey;
  label?: string;
  description?: string;
}) {
  const {
    value: modelRef,
    updateSetting,
    settingDetails,
  } = useAdminSetting(settingKey);
  const { data: connections = [], isLoading, error } = useListLlmModelsQuery();

  const options = useMemo(() => getModelOptions(connections), [connections]);
  const failed = connections.filter((connection) => connection.error);

  const isEnvSetting = !!settingDetails?.is_env_setting;
  const envVarName = isEnvSetting ? settingDetails?.env_name : undefined;

  const handleChange = async (value: string | null) => {
    if (!value) {
      return;
    }
    await updateSetting({ key: settingKey, value });
  };

  return (
    <Stack gap="sm">
      <Select
        label={label}
        description={description}
        placeholder={isLoading ? t`Loading models...` : t`Select a model`}
        error={error ? getErrorMessage(error, t`Unable to load models.`) : null}
        data={options}
        value={modelRef ?? null}
        onChange={handleChange}
        disabled={isEnvSetting || isLoading}
        searchable
        nothingFoundMessage={t`No models found`}
      />
      {envVarName && <SetByEnvVar varName={envVarName} />}
      {failed.map((connection) => (
        <Text key={connection.key} size="sm" c="error">
          {t`Couldn't load models from ${connection.name}: ${connection.error}`}
        </Text>
      ))}
    </Stack>
  );
}

function getModelOptions(connections: LlmConnectionModels[]) {
  return connections
    .filter((connection) => connection.models.length > 0)
    .map((connection) => ({
      group: connection.name,
      items: connection.models.map((model) => ({
        value: `${connection.key}/${model.id}`,
        label: model.display_name,
      })),
    }));
}
