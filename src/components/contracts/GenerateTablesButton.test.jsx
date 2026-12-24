import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { QueryClient, QueryClientProvider } from "react-query";
import PluginRegistry from "../core/PluginRegistry";
import GenerateTablesButton from "./GenerateTablesButton";

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const step = (completed) => ({ id: "task1", completed, time: "2016-01-01" });

const render = async ({ task }) => {
  const clearCache = vi.fn();
  const api = { get: vi.fn(async (url) => (url.endsWith("/task1") ? [step(task.completed)] : { task1: [step(false)] })) };
  PluginRegistry.register({
    key: "test",
    extensions: { "core.dhis2": [{ api: async () => api }], "contracts.service": [{ clearCache }] },
  });
  let renderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <QueryClientProvider client={new QueryClient()}>
        <GenerateTablesButton creationDate="2015-01-01" />
      </QueryClientProvider>,
    );
  });
  await act(() => vi.waitFor(() => expect(api.get).toHaveBeenCalledWith("system/tasks/RESOURCE_TABLE/task1")));
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  renderer.unmount();
  return clearCache;
};

it("loads the contracts again once the tables used by their sql view are generated", async () => {
  expect(await render({ task: { completed: true } })).toHaveBeenCalled();
});

it("keeps the contracts while the tables are being generated", async () => {
  expect(await render({ task: { completed: false } })).not.toHaveBeenCalled();
});
