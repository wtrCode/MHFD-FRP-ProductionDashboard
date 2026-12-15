# MHFD Flood Risk Program Dashboard

The Flood Risk Program Dashboard is a read-only mapping application for exploring basin and project information associated with the Mile High Flood District (MHFD) Flood Risk Program. It brings spatial context, project status, and schedule information together in a browser-based production tracker.

The application is intended for informational and planning use. It is not a substitute for site-specific engineering, regulatory determinations, or emergency response information.

## What the application does

- Displays basin features on an interactive 2D map, with an optional 3D terrain view, topographic and aerial basemaps, and configurable reference overlays.
- Filters projects by name and status, with an option to limit summaries to the current map extent. Counts and status summaries are queried from the feature layer; the results list displays up to 50 matching records by default.
- Links map and list selections to project cards. The expanded dashboard presents configured overview attributes and schedule milestones from the selected feature.
- Stores optional map, filter, basemap, and welcome-message preferences locally in the browser.

The application does not provide report downloads or data exports, and does not edit or publish source data.

## Architecture and technology

The application is a static, no-build client written in HTML, CSS, and JavaScript ES modules. It uses the **ArcGIS Maps SDK for JavaScript 5.1**, loaded from Esri's CDN, for map components, feature layers, spatial queries, 3D terrain, and authentication. Node.js and its built-in test runner are used for automated tests, not to serve the production application.

The browser queries an ArcGIS Online hosted feature layer directly using its item ID. Optional hosted feature-layer overlays provide geographic context without changing project counts or filters. Esri services supply the basemaps and elevation data. The application has no custom backend or direct database connection and does not require a Web Map item.

The application requires network access to the ArcGIS SDK and map services.

## Data access and configuration

[app/config.js](app/config.js) defines the ArcGIS Online portal and layer IDs, reference overlays, field mappings, status values, and project overview and schedule fields.

Public layers can be accessed anonymously. For restricted layers, the ArcGIS SDK uses an OAuth authorization-code flow with PKCE and a separate sign-in popup. ArcGIS Online controls access to the underlying items and services; viewers must have the appropriate permissions. Available sign-in methods, including organizational SSO and ArcGIS accounts, depend on the organization's settings.

The OAuth client ID is public configuration. The callback URL must be registered for each deployment, and deployed environments should use HTTPS. Do not include passwords, client secrets, or private datasets in browser-delivered files or the repository. See the [setup guide](docs/SETUP_GUIDE.md) for deployment details.

## Deployment

The application can be hosted as static files; no application build or server-side runtime is required.

- **GitHub Pages:** The included [GitHub Actions workflow](.github/workflows/pages.yml) runs the Node.js tests, stages `index.html` and `app/`, and deploys to Pages on pushes to `main` or by manual workflow dispatch. Availability depends on the repository's Pages configuration.
- **Apache Tomcat:** The [PowerShell deployment script](scripts/deploy-tomcat.ps1) copies the same application files into a Tomcat web application context.
- **Other static hosts:** Any suitable static host can serve the application files. The browser must be able to reach the ArcGIS CDN, configured data services, and basemap services.

Each deployed environment needs its own registered OAuth popup callback URL when restricted content is used. Deployment of the static application does not itself publish data or change ArcGIS sharing permissions.

## Repository reference

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | Application layout and ArcGIS map components |
| [app/](app/) | Configuration, mapping and query logic, project panels, styling, and OAuth callback |
| [tests/](tests/) | Automated tests for application behavior and supporting logic |