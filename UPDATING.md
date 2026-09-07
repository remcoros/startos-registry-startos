# Updating the upstream version

The registry backend and brochure are built from [start-technologies](https://github.com/Start9Labs/start-technologies). The backend is a published image; the brochure is built from source with a package-local patch.

## Registry backend

1. Fetch upstream tags and read `projects/start-registry/CHANGELOG.md`. The registry is versioned independently in `projects/start-registry/Cargo.toml`, with tags named `start-registry/vX.Y.Z`.
2. Resolve `ghcr.io/start9labs/startos-registry:master` with `docker buildx imagetools inspect`. Upstream publishes a moving `master` image; record its multi-platform digest in `startos/manifest/index.ts`.
3. Pull that digest and run `start-registry --version` from it. A source release alone does not prove the image contains that version. Confirm both linux/amd64 and linux/arm64 are published.
4. Update `startos/versions/current.ts` and its release notes. This brochure package uses `1.1.0:1`, following upstream packaging `1.1.0:0`; use the next available wrapper revision for further changes. Follow the packaging guide before introducing a migration or historical version file.

## Brochure

1. Fetch monorepo `master` and record its full commit as `START_OS_REF` in `brochure/Dockerfile`.
2. In a disposable checkout of that commit, apply `brochure/brochure-custom-registry.patch`. Reconcile changes against upstream rather than replacing upstream files with old patched copies.
3. Preserve runtime `/config.json` loading, the configured default and registry map, legacy configuration compatibility, and explicit registry deep links. The picker uses its read-only input to hide add/save/delete controls. Empty configuration falls back to the current browser origin.
4. Run `npm ci`, `npm run build:deps`, `npm run check:brochure`, and `npm run build:brochure`. Format touched files and regenerate the patch against the pinned commit. Verify it with `git apply --check` on an unmodified checkout.
5. Build `brochure/Dockerfile` and exercise the built app against the pinned backend. Check RPC, uploads larger than 1 MiB, REST downloads, WebSocket subscriptions, and browser navigation. nginx must preserve the request host and forward all three backend route families.
6. Run the package type check, build the `.s9pk`, then verify install/update, Configure Registry, hostname changes, and restart persistence on StartOS. Keep `README.md` and `instructions.md` aligned with any behavior changes.
