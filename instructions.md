# StartOS Registry

## Documentation

- [start-cli registry reference](https://docs.start9.com/start-os/cli-reference.html) — how to manage packages, categories, mirrors, and OS versions in your registry from the command line.

## What you get on StartOS

- A self-hosted package registry with a **Registry Browser** interface for browsing published packages.
- Registry RPC, downloads, uploads, and live index subscriptions are available from the same interface, so other StartOS servers can subscribe to it.
- A registry data store you control, so anyone who trusts your registry can install the packages you publish.
- Package curation is still done from `start-cli` on a machine that has your admin key.

## Getting set up

After install the service starts and shows two important setup tasks. Complete them to give your registry an identity and authorize publishing.

1. Run the **Configure Registry** task and set a registry name, optionally an icon, and the default registry URL for the browser.
2. Run the **Add Administrator** task to register the first admin. You'll need a label, a contact (email address or Matrix username), and a PEM-encoded ed25519 public key. Whoever holds the matching private key signs every package you publish through this registry.
3. Open **Registry Browser** to browse the packages. Before a default URL is configured, the browser connects to the address you opened.

## Using the registry

### Publishing and curating packages

From a workstation with `start-cli` and the admin's private key, point `start-cli` at the Registry Browser address shown on the interface and use the `start-cli registry` subcommands to add packages, categories, mirrors, and OS versions, and to sign releases. The browser interface is for browsing packages, not for publishing or signing them.

### Subscribing other servers

On a StartOS server that should install from your registry, add the Registry Browser address as a trusted registry source. From that point on, packages you publish appear in that server's marketplace.

The browser's license preview is unavailable in this package. Consult the service's upstream project for its license.

### Actions

- **Configure Registry** — change the registry's display name, icon, and default browser URL. The URL choices are public domains and plugin-provided URLs on the registry interface. Changing browser settings restarts the service. The registry picker shows the configured registry; visitors cannot add or remove saved registries.
- **Add Administrator** — register an additional admin signer. Each admin's public key, label, and contact are stored on the registry; the matching private key stays with the admin.
- **Remove Administrator** — remove an admin signer from the registry. Pick the admin to remove from the list of currently registered signers.
