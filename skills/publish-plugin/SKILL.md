---
name: publish-plugin
description: >-
  Distribute a Claude Code or Codex plugin via a Git marketplace or the
  host's public directory. Get owner approval before publishing or submitting.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# Publish a Claude Code or Codex plugin

Pick the destination first. Do not submit until the owner approves.

## Route

Choose the target host and audience. For a team or a repo, use a Git marketplace. For public discovery, use the selected host's directory submission process.

## Prepare the package

- Validate the chosen manifest and its components with `prove-plugin-local`.
- Unique lowercase kebab-case `name`
- Clear `description`; components have valid frontmatter
- `README.md` covers usage and config
- Verify that the host injects required secrets and keep their values out of the package.
- Relative paths only (no `..`, no absolutes)
- Proven local load, including a skill invocation and a safe MCP call when applicable.

## Distribute through a Git marketplace

1. Put the package in a Git repository accessible to the intended users. Add a marketplace entry pointing at the plugin.
2. For Claude Code, use `.claude-plugin/marketplace.json`. In a test session, run `/plugin marketplace add owner/repo` and `/plugin install plugin-name@marketplace-name`. See [Create a marketplace](https://code.claude.com/docs/en/plugins/create-marketplace).
3. For Codex, use `.agents/plugins/marketplace.json`. Register it with `codex plugin marketplace add owner/repo`, then install it from the Plugins Directory in the ChatGPT desktop app. See [Package your plugin](https://developers.openai.com/plugins/build/plugins#add-a-marketplace-from-the-cli).
4. Preview what the host loaded and fix missing components before asking the owner to publish the release. Report the repository and install steps once approved and published.

## Submit to a public directory

- Claude Code. Use Anthropic's [developer portal](https://claude.ai/directory/manage). Follow its [directory submission guide](https://code.claude.com/docs/en/plugins/publish#submit-to-anthropics-directory) for account access, validation, and listing fields.
- Codex. Upload the package ZIP to the [OpenAI plugin portal](https://platform.openai.com/plugins). Resolve automated findings and complete the review details. If the package needs local MCP or desktop execution, check eligibility in [the desktop-only submission guide](https://developers.openai.com/plugins/deploy/desktop-only). See [Upload and submit your plugin](https://developers.openai.com/plugins/deploy/submission).

Have the owner sign in directly if needed. Preview the selected package and directory entry with the owner. Ask for explicit approval before submission. Leave the entry in draft if the owner asks to hold. After submission, report the review state or the exact error. Publish an approved package only with the owner's authorization.

## Do not

- Assume access to a publishing account or attest on the owner's behalf
- Submit for review or publish without explicit owner approval
- Publish to a team marketplace unless the owner explicitly asks
