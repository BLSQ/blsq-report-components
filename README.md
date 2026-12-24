# blsq-report-components

> blsq-report-components

[![NPM](https://img.shields.io/npm/v/@blsq/blsq-report-components.svg)](https://www.npmjs.com/package/@blsq/blsq-report-components) [![Build](https://github.com/BLSQ/blsq-report-components/actions/workflows/build.yml/badge.svg)](https://github.com/BLSQ/blsq-report-components/actions/workflows/build.yml)

## Install

```bash
yarn add "@blsq/blsq-report-components"
```

or if you are more extreme, living on the edge, use the github repo and yarn

```bash
yarn add https://github.com/BLSQ/blsq-report-components
```

This builds the library during the install, so it needs node >= 20.19 or >= 22.12 (the npm release has no such constraint).

## Usage

Sorry we don't have yet documentation.

This is a skeleton app component where you can contribute custom routes, invoices & reports.

![Sample invoice app](./doc/sample-invoice.png)


Your best chance is to look at the code and running the example app:
 - generic app : https://github.com/BLSQ/blsq-report-app/ and
 - specific plugin for a sandbox dhis2 : https://github.com/BLSQ/blsq-report-specific-sandox/

It's now "plugin" based.

a npm module can contain several plugins
- [invoices]([https://github.com/BLSQ/blsq-report-components/tree/master/src/components/invoices) : orgunit selector and specific plugin can contribute "invoices" to it
- [incentives](https://github.com/BLSQ/blsq-report-components/tree/master/src/components/incentives) : a special data entry to fill in incentives for a pbf (seeing future and past values in the same screen)
- [contracts](https://github.com/BLSQ/blsq-report-components/tree/master/src/components/contracts) : dhis2 contract management (stored as event, allowing a kind of versionning of groups)
- [dataentry](https://github.com/BLSQ/blsq-report-components/tree/master/src/components/dataentry) : can contribute custom data entry (optionally linked to hesabu)
- [browsedata](https://github.com/BLSQ/blsq-report-components/tree/master/src/components/browsedata) : allow clients to access their data (through datavaluesets api, no analytics required)

then a specific plugins can "configure/define/wire" all these plugins into a working pbf manager.
see https://github.com/BLSQ/blsq-report-specific-sandox

the plugin system allows theses plugins to contribute to each others

### core plugin contributions

```json
 "core.dhis2": [dhis2], // some dhis2 need extra config, enforce https, use categoryCombo for multipayer scheme,...
 "core.routes": [defaultRoute], // all plugins contributes to this, by adding their own routes
 "core.headerRoutes": [customHeader] // plugins can fill the header with custom components depending of their needs.
 "core.drawerLinks": [DrawerLinks], // left menu content in the app
 "core.config": [config],  // general config for date formatting,...
 "core.i18n": [i18n],   // translations, containing the default but can provide their own
```


### invoices plugin contributions

```json
"invoices.invoices": [Invoices] // specific code contributing invoices to orgunit based on their contracts or groups and invoice templates/components
"invoices.actions": [BackBtn, Contract]   //
"invoices.orgUnitsResolver" : [new ContractBasedResolver()] // specific code to lookup orgunits for  eg consolidated invoices
"invoices.selectionLinks" : [ContractLink, DataEntryLink]  // when in orgunit selection page, show extra content (not only invoices, eg contrat or data entry links, receive orgUnit and period as props)
```

### contracts plugin contributions

```json
"contracts.config": [
    {
    programId: "xxx",
    allEventsSqlViewId: "xxxyyyy"
    }
],
"contracts.validator":  // custom validator for contract, field cross validation see
```

see [DefaultValidator](https://github.com/BLSQ/blsq-report-components/blob/master/src/components/contracts/validations/DefaultValidator.js)


### dataentry plugin contributions

```
"dataentry.dataEntries": [DataEntries]  // same role as for invoices but for data entry : which data entry is allowed per orgunit and which component, should be used.
```

### Allowing contribution points or access contributed items

if it's code or config data you can access it

```js
import { PluginRegistry } from "@blsq/blsq-report-components";

const i18n = PluginRegistry.extension("core.i18n");

const contractService = PluginRegistry.extension("contracts.service");
```

if its a component you can drop that in your jsx all the "core.drawerLinks" will be fetched

```jsx
<ExtensionsComponent extensionKey="core.drawerLinks" {...props} />
```


# Development

You need:
 - [node](https://nodejs.org) 22, to run the build and the tests
 - [bun](https://bun.sh/docs/installation) 1.3, to install the dependencies and run the scripts: `curl -fsSL https://bun.sh/install | bash`

```
git clone git@github.com:BLSQ/blsq-report-components.git
cd blsq-report-components
bun install
bun run test
```

| command                 | what it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `bun install`           | install the dependencies (`bun.lock`) and build `dist`    |
| `bun run test`          | run the tests once (vitest)                               |
| `bun run test:watch`    | rerun the tests when a file changes                       |
| `bun run test:coverage` | run them once with the coverage (`coverage/index.html`)    |
| `bun run lint`          | report the problems found by oxlint                       |
| `bun run build`         | build `dist`                                              |
| `bun run start`         | rebuild `dist` when a file changes                        |

Use `bun run test`, not `bun test`: the latter starts bun's own test runner instead of vitest.

To add or upgrade a dependency use `bun add`, `bun add --dev` or `bun update`, and commit `bun.lock`. `bun audit` lists the known vulnerabilities.

You might need to update the snapshots (assertion based on latest recorded data)

```
bun run test -u
```

## Build

[vite](https://vite.dev) builds `src/index.js`, see `vite.config.mjs`:

 - `dist/index.es.js` (es modules) and `dist/index.js` (commonjs), with their sourcemaps
 - the packages (react, material-ui, ...) are not bundled, the app provides them
 - the syntax is converted to es2015: the report apps use webpack 4, which can't parse recent syntax

Files containing jsx must have the `.jsx` extension, or the build fails with `Unexpected JSX expression`.

On each pull request, the CI comments the size of the bundle and the coverage, compared to the target branch (`scripts/buildReport.mjs`).

## Try your changes in a report app

The report apps still use yarn, so link with yarn (`bun link` isn't visible from them).

In blsq-report-components

```
yarn link
bun run start
```

In the report app

```
yarn link @blsq/blsq-report-components
yarn start
```

The app and the library must share the same react. If you get an "Invalid hook call" error, add an alias for `react` in the `config-overrides.js` of the app.

## Release

1. Adapt the CHANGELOG.md and commit
2. Bump the version (creates a commit and a tag), then release the package on npm (builds `dist` first)
```
npm version patch
npm publish
git push --follow-tags
```
3. Update downstream application using it : https://bitbucket.org/bluesquare_org/report-inventory/src/master/

## License

MIT © [BLSQ](https://github.com/BLSQ)
