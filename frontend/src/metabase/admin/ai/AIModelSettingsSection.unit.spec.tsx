import userEvent from "@testing-library/user-event";
import fetchMock from "fetch-mock";

import {
  setupPropertiesEndpoints,
  setupSettingsEndpoints,
  setupUpdateSettingEndpoint,
} from "__support__/server-mocks";
import {
  setupLlmModelsEndpoint,
  setupLlmProvidersEndpoint,
} from "__support__/server-mocks/metabot";
import { mockSettings } from "__support__/settings";
import { renderWithProviders, screen, waitFor, within } from "__support__/ui";
import { UndoListing } from "metabase/common/components/UndoListing";
import type {
  LlmConnectionModels,
  LlmProviderConnection,
} from "metabase-types/api";
import {
  createMockLlmConnectionModels,
  createMockLlmModel,
  createMockLlmProviderConnection,
  createMockSettingDefinition,
  createMockSettings,
  createMockUser,
} from "metabase-types/api/mocks";

import { AIModelSettingsSection } from "./AIModelSettingsSection";

const ANTHROPIC_CONNECTION = createMockLlmProviderConnection({
  key: "anthropic",
  type: "anthropic",
  name: "Anthropic",
});

const AZURE_CONNECTION = createMockLlmProviderConnection({
  key: "azure-prod",
  type: "azure",
  name: "Azure prod",
});

const CONNECTION_MODELS = [
  createMockLlmConnectionModels({
    key: "anthropic",
    name: "Anthropic",
    type: "anthropic",
    models: [
      createMockLlmModel({
        id: "claude-sonnet-4-5",
        display_name: "Claude Sonnet 4.5",
      }),
      createMockLlmModel({
        id: "claude-haiku-4-5",
        display_name: "Claude Haiku 4.5",
      }),
    ],
  }),
  createMockLlmConnectionModels({
    key: "azure-prod",
    name: "Azure prod",
    type: "azure",
    models: [createMockLlmModel({ id: "gpt-5", display_name: "GPT-5" })],
  }),
];

type SetupOpts = {
  connections?: LlmProviderConnection[];
  models?: LlmConnectionModels[];
  metabotModel?: string | null;
  metabotModelEnvVar?: string;
  titleModel?: string | null;
};

async function setup({
  connections = [ANTHROPIC_CONNECTION, AZURE_CONNECTION],
  models = CONNECTION_MODELS,
  metabotModel = "anthropic/claude-sonnet-4-5",
  metabotModelEnvVar,
  titleModel = "anthropic/claude-haiku-4-5",
}: SetupOpts = {}) {
  fetchMock.removeRoutes();
  fetchMock.clearHistory();

  const sessionProperties = createMockSettings({
    "llm-metabot-provider": metabotModel,
    "llm-title-model": titleModel,
  });

  setupPropertiesEndpoints(sessionProperties);
  setupSettingsEndpoints([
    createMockSettingDefinition({
      key: "llm-metabot-provider",
      value: metabotModel,
      is_env_setting: metabotModelEnvVar != null,
      env_name: metabotModelEnvVar,
    }),
    createMockSettingDefinition({ key: "llm-title-model", value: titleModel }),
  ]);
  setupUpdateSettingEndpoint();
  setupLlmProvidersEndpoint(connections);
  setupLlmModelsEndpoint(models);

  renderWithProviders(
    <>
      <AIModelSettingsSection />
      <UndoListing />
    </>,
    {
      storeInitialState: {
        settings: mockSettings(sessionProperties),
        currentUser: createMockUser({ is_superuser: true }),
      },
    },
  );

  await screen.findByText("Models");
  await waitFor(() =>
    expect(screen.getByLabelText("Default model")).not.toHaveValue(""),
  );
}

async function openPicker(label: string) {
  await userEvent.click(screen.getByLabelText(label));
  return await screen.findByRole("listbox");
}

describe("AIModelSettingsSection", () => {
  it("renders nothing until a provider is connected", () => {
    setupLlmProvidersEndpoint([]);
    setupLlmModelsEndpoint([]);
    setupPropertiesEndpoints(createMockSettings());
    setupSettingsEndpoints([]);

    renderWithProviders(<AIModelSettingsSection />);

    expect(screen.queryByText("Models")).not.toBeInTheDocument();
  });

  it("shows the model each use case runs on", async () => {
    await setup();

    expect(screen.getByLabelText("Default model")).toHaveValue(
      "Claude Sonnet 4.5",
    );
    expect(screen.getByLabelText("Conversation titles")).toHaveValue(
      "Claude Haiku 4.5",
    );
  });

  it("lists models grouped by connection and saves the picked default", async () => {
    await setup();

    const listbox = await openPicker("Default model");

    expect(within(listbox).getByText("Anthropic")).toBeInTheDocument();
    expect(within(listbox).getByText("Azure prod")).toBeInTheDocument();

    await userEvent.click(
      within(listbox).getByRole("option", { name: "GPT-5" }),
    );

    await waitFor(() => {
      expect(
        fetchMock.callHistory.called("path:/api/setting/llm-metabot-provider", {
          method: "PUT",
          body: { value: "azure-prod/gpt-5" },
        }),
      ).toBe(true);
    });

    expect(await screen.findAllByText("Changes saved")).toHaveLength(1);
  });

  it("surfaces a failure to save the picked model", async () => {
    await setup();

    fetchMock.modifyRoute("update-setting", {
      response: { status: 400, body: { message: "Unsupported model" } },
    });

    const listbox = await openPicker("Default model");
    await userEvent.click(
      within(listbox).getByRole("option", { name: "GPT-5" }),
    );

    expect(await screen.findByText("Unsupported model")).toBeInTheDocument();
    expect(screen.queryByText("Changes saved")).not.toBeInTheDocument();
  });

  it("locks the model picker and names the env var when the model is set by one", async () => {
    await setup({ metabotModelEnvVar: "MB_LLM_METABOT_PROVIDER" });

    expect(
      await screen.findByTestId("setting-env-var-message"),
    ).toHaveTextContent("MB_LLM_METABOT_PROVIDER");
    expect(screen.getByLabelText("Default model")).toBeDisabled();
  });

  it("saves the title model separately from the default model", async () => {
    await setup();

    const listbox = await openPicker("Conversation titles");

    await userEvent.click(
      within(listbox).getByRole("option", { name: "GPT-5" }),
    );

    await waitFor(() => {
      expect(
        fetchMock.callHistory.called("path:/api/setting/llm-title-model", {
          method: "PUT",
          body: { value: "azure-prod/gpt-5" },
        }),
      ).toBe(true);
    });

    expect(
      fetchMock.callHistory.called("path:/api/setting/llm-metabot-provider", {
        method: "PUT",
      }),
    ).toBe(false);
  });
});
