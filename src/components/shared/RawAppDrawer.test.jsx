import React from "react";
import TestRenderer from "react-test-renderer";
import { Provider } from "react-redux";
import { createStore } from "redux";
import { I18nextProvider } from "react-i18next";
import i18next from "i18next";
import en from "../../locales/en.json";
import PluginRegistry from "../core/PluginRegistry";
import RawAppDrawer from "./RawAppDrawer";

// the drawer is rendered outside of the page by material-ui, which react-test-renderer doesn't support
vi.mock("@material-ui/core", async (original) => ({ ...(await original()), Drawer: ({ children }) => children }));

const i18n = i18next.createInstance();
i18n.init({ lng: "en", resources: { en: { translation: en } } });

afterEach(() => vi.unstubAllGlobals());

it("the menu reloads the page, to load again the data kept in memory", () => {
  PluginRegistry.register({ key: "test", extensions: { "core.drawerLinks": [] } });
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  const store = createStore(() => ({ drawer: { isOpen: true }, period: { current: "2016Q1" } }));
  const { root } = TestRenderer.create(
    <Provider store={store}>
      <I18nextProvider i18n={i18n}>
        <RawAppDrawer />
      </I18nextProvider>
    </Provider>,
  );

  const isReload = (node) => node.type === "div" && node.props.role === "button" && textOf(node) === "Reload the data";
  root.find(isReload).props.onClick({});

  expect(reload).toHaveBeenCalledOnce();
});

const textOf = (node) => (typeof node === "string" ? node : node.children.map(textOf).join(""));
