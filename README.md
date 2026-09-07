<p align="center">
  <img src="icon.svg" alt="StartOS Registry Logo" width="21%">
</p>

# StartOS Registry on StartOS

> Everything not listed in this document should behave the same as upstream
> StartOS Registry. If a feature, setting, or behavior is not mentioned here,
> the upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[StartOS Registry](https://github.com/Start9Labs/start-os/tree/master/projects/start-registry/) is the server behind a StartOS marketplace: it indexes signed `.s9pk` packages and serves them to StartOS servers that add it. This package runs your own, administered entirely by public key — there is no account, no password, and no login anywhere in it.

- **Upstream repo:** <https://github.com/Start9Labs/start-os/tree/master/projects/start-registry/>
- **Wrapper repo:** <https://github.com/Start9Labs/startos-registry-startos/>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

The backend image is pinned by digest to a verified StartOS Registry 1.1.0 build. A second image builds the brochure from monorepo commit `f7dcde71be804af424350b48c8b73aba03f41321`, applies `brochure/brochure-custom-registry.patch`, and serves it through nginx. See `UPDATING.md` for refreshing both pins.

| Property      | Value                                                               |
| ------------- | ------------------------------------------------------------------- |
| Image         | `ghcr.io/start9labs/startos-registry`                               |
| Architectures | x86_64 and aarch64 |
| Command       | `start-registryd`                                                   |

| Subcontainer                                                      | Purpose                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| `startos-registry-sub`                                            | The `primary` daemon — the one to `attach` to                    |
| `startos-registry-brochure-sub` | The `brochure` daemon, nginx on port 8080 |
| `get-info`, `set-info`, `add-admin`, `remove-admin`, `delete-key` | Temporary; one per action, each running the `start-registry` CLI |

The backend and temporary action subcontainers use `sharedRun: true`. The CLI reads the daemon's authcookie from shared `/run` and sends authenticated local HTTP requests. All actions therefore require the backend to be running. The brochure does not share the credential.

## Volume and Data Layout

Two volumes, one of which is mounted as a single file.

| Volume   | Mount Point                                                | Purpose                                                                     |
| -------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| `main`   | `/var/lib/startos`                                         | The registry database, package index, and admin/signer records |
| `config` | its `config.yaml` at `/etc/startos/config.yaml`, as a file | The daemon's configuration                                                  |

Package entries point to externally hosted `.s9pk` URLs. `start-cli registry package add` indexes those URLs; it does not upload the package file into this service.

## File Models

Two models hold daemon and brochure configuration. Registry metadata and administrators live in the daemon's store on `main`.

| File          | Volume   | Format | Modelled                | Written by             |
| ------------- | -------- | ------ | ----------------------- | ---------------------- |
| `config.yaml` | `config` | YAML   | Yes — `FileHelper.yaml` | Every init, and `main` |
| `config.json` | `config` | JSON | Yes — `FileHelper.json` | Configure Registry |

The JSON model stores `marketplace.default` and a registry name-to-URL map in `marketplace.registries`; the legacy `marketplace.custom` URL remains readable. The brochure receives these settings through `BROCHURE_CONFIG_JSON` and serves `/config.json` without caching. Changes restart the daemon chain. Before a URL is configured, the browser uses its own origin. The picker displays only configured registries and hides editing controls; explicit registry deep links remain supported.

| Key                 | Ownership | Notes                                                           |
| ------------------- | --------- | --------------------------------------------------------------- |
| `registry-listen`   | Enforced  | The address the daemon binds inside its container               |
| `datadir`           | Enforced  | The `main` volume's mount point                                 |
| `registry-hostname` | Derived   | Every non-local hostname the API interface publishes            |
| `tor-proxy`         | Derived   | Tor's SOCKS address over the LXC bridge, written on every start |

**`registry-hostname` is the one that matters operationally.** The daemon serves and signs against the hostnames it knows, so init rebuilds the list from the addresses actually published and rewrites the file whenever the set changes. Address changes update the config and restart the daemon chain automatically.

**`tor-proxy` is always written, even with Tor absent.** The bridge lookup carries a fallback port, so the address stays constant whether or not Tor is installed — which keeps a Tor install or uninstall from restarting the registry. With no Tor running, outbound requests through it simply get connection-refused, which the daemon tolerates.

The registry's name, icon, and administrators are **not** in this file. They live in the daemon's own store and are set through the actions.

## Dependencies

None declared. Tor is used if present — see `tor-proxy` above — but is deliberately not a dependency: the registry works without it, and declaring it would make an optional outbound path into an install-time requirement.

## Network Access and Interfaces

One interface. It is what a StartOS server adds as a marketplace, and what a publisher pushes to.

| Interface | Id    | Type | Port | Description                         |
| --------- | ----- | ---- | ---- | ----------------------------------- |
| Registry Browser | `api` | ui | 8080 | Browse packages and access registry RPC |

The port is bound on the existing `api-multi` MultiHost and is not masked. nginx serves the brochure and proxies `/rpc/`, `/rest/rpc/`, and `/ws/rpc/` to port 5959, including WebSocket upgrades, streamed transfers, and large uploads. The same interface URL works for browsing, publishing, and subscribing other StartOS servers.

**Publishing an address here is how the registry becomes usable to anyone else**, and it feeds `registry-hostname` directly. A registry only reachable on `.local` works, but only from the same LAN.

## Installation and First-Run Flow

Install starts the daemon and raises two tasks. Nothing is generated and no credential is shown — this service has no accounts.

1. **Configure Registry** — a name, optionally an icon, and a default browser URL chosen from public domains or plugin-provided URLs. This is what StartOS servers display when they add your registry.
2. **Add Administrator** — a label, a contact, and a **PEM-encoded public key**. That key is the whole of the authorization model: administration is proving possession of the matching private key, not logging in.

Both tasks require the service to be running, since both go through the CLI to the live daemon. Both are `important`: the registry serves an empty index perfectly well without them, it just has no identity and nobody who can administer it.

## Actions

Three actions, and **all three are only available while the service is running.**

### Configure Registry

Sets the registry's display name, icon, and default browser URL.

- **What it changes:** the daemon's own store, via `start-registry info set-name` / `set-icon`.
- **Cost:** seconds. Changing brochure configuration restarts the daemon chain.
- **Repeat safety:** idempotent, and the form is pre-filled from the live daemon rather than from a file.
- **The icon is a data URL or an http(s) URL**, validated by pattern before it is accepted. Leaving it blank leaves the existing icon in place rather than clearing it.

### Add Administrator

Registers a signer and grants it admin rights.

- **What it changes:** the daemon's store — it adds a signer record with the label, contact, and public key, then grants that signer id admin.
- **Cost:** seconds. No restart.
- **Repeat safety:** each run adds a new administrator; it is not an edit. Running it twice with the same key yields two records.
- **The contact is stored as a URL** — an email becomes `mailto:`, a Matrix username becomes a `matrix.to` link.
- **The key must be a PEM public key**, checked by pattern. There is no key generation here: the private half is yours and never touches this server.

### Remove Administrator

Revokes an administrator by removing their signer record.

- **What it changes:** the daemon's store, via `start-registry admin signer remove`.
- **Cost:** seconds. No restart.
- **Repeat safety:** idempotent per administrator; the dropdown is built from the live list.
- **Nothing stops you removing the last one.** Remote administration then requires adding an administrator again through the StartOS action, which uses local authentication.

## Tasks

Two tasks, both raised at install.

| Task               | Severity    | Raised when | Cleared when    |
| ------------------ | ----------- | ----------- | --------------- |
| Configure Registry | `important` | At install  | The action runs |
| Add Administrator  | `important` | At install  | The action runs |

`important` rather than `critical` because the daemon runs and serves regardless. What is missing without them is identity and the ability to publish, not function.

## Health Checks

Each daemon has a readiness check.

| Check     | Displayed | Method                 |
| --------- | --------- | ---------------------- |
| `primary` | "Web API" | Port 5959 is listening |
| `brochure` | "Registry Browser" | Port 8080 is listening |

The daemon binds quickly, so a failure means it did not start — most often a `config.yaml` value it rejects, which it names in the service logs. Actions failing while this check is green is a different symptom: check the local authcookie in shared `/run` and the CLI error as well as the daemon's logs.

## Backups and Restore

Both volumes are copied wholesale — `sdk.Backups.ofVolumes('config', 'main')`. No dump step and nothing excluded.

- **Included:** the registry data, whole index, administrator and signer records, and both configuration files.
- **External package files:** back up the hosting location of the indexed `.s9pk` URLs separately.
- **Restore:** complete, and no task is raised — the name, icon, and administrators come back with the store. If the restored server publishes different addresses, init rewrites `registry-hostname` from the live set on the first start.

## Limitations and Differences

1. **Administration is by public key only.** No accounts, no passwords, no web login — the private key is yours to keep.
2. **Removing the last administrator revokes remote administration.** The StartOS Add Administrator action remains available through local authentication.
3. **Every action needs the service running**, because they authenticate with the running daemon's local authcookie.
4. **Sources are pinned** to the backend digest and brochure commit recorded in the build configuration.
5. **Supported architectures are x86_64 and aarch64.**
6. **Categories are not configurable here yet** — the Configure Registry action sets name, icon, and browser URL.
7. **Tor is not a dependency**, and a `tor-proxy` value is written whether or not Tor is installed.
8. **The brochure's in-browser license preview is unavailable.** Upstream requests `/s9pk/proxy/<url>/LICENSE.md`, an endpoint provided by StartOS but absent from the registry backend. Package metadata, browsing, and registry RPC work independently of that endpoint.

---

## Quick Reference for AI Consumers

```yaml
package_id: startos-registry
image: ghcr.io/start9labs/startos-registry # pinned 1.1.0 digest
additional_images: [startos-registry-brochure]
architectures: [x86_64, aarch64]
subcontainers:
  - startos-registry-sub # the running daemon
  - startos-registry-brochure-sub # nginx and brochure
  - get-info # temporary; one per action, all sharedRun: true
  - set-info
  - add-admin
  - remove-admin
  - delete-key
volumes:
  main: /var/lib/startos
  config: its config.yaml at /etc/startos/config.yaml (file mount)
file_models:
  - config.yaml
  - config.json
startos_managed_env_vars: [BROCHURE_CONFIG_JSON]
dependencies: [] # tor is used when present but not declared
interfaces:
  api: { type: ui, port: 8080 }
actions:
  - config # only-running
  - add-admin # only-running
  - remove-admin # only-running
tasks:
  - { action: config, severity: important }
  - { action: add-admin, severity: important }
health_checks:
  - primary # displayed "Web API"
  - brochure # displayed "Registry Browser"
```
