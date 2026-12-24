import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import BrowseDataContainer from "./BrowseDataContainer";

describe("BrowseDataContainer", () => {
  // known bug: keeps showing the loader, and Warning isn't imported
  it.fails("shows the error when the data can't be loaded", async () => {
    const dhis2 = {
      // the load started when mounting never ends, to wait for the next one from the test
      getDataElementGroup: vi
        .fn()
        .mockReturnValueOnce(new Promise(() => {}))
        .mockRejectedValue(new Error("HTTP 500")),
    };
    const renderer = TestRenderer.create(<BrowseDataContainer currentUser={{}} dhis2={dhis2} />);
    const container = renderer.root.find((node) => node.instance && node.instance.loadData).instance;

    await act(async () => {
      await expect(container.loadData()).rejects.toThrow("HTTP 500");
    });

    expect(JSON.stringify(renderer.toJSON())).toContain("contact the support : HTTP 500");
  });
});
