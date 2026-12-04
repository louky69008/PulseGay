---
name: Browser checks in this workspace
description: Browser and dependency compatibility lessons from port verification.
---
Prefer Replit's preinstalled Chromium for local Playwright checks rather than downloading a browser.

**Why:** Playwright's downloaded Linux browser could not start because its shared libraries were absent in this Nix environment; the provided Chromium includes compatible dependencies.

**How to apply:** Use the provided browser when present and allow an explicit executable-path override for other environments. Keep browser caches and screenshots out of Git and deployed files.
