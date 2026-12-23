# Contribution guidelines

- Use entirely fictional examples and fixtures. Do not publish personal conversations, settings, identifiers, credentials, local paths or any private input files.
- Use independent Chat Kit namespaces. Respect SillyTavern and other extensions' ownership of data; do not remove other extension data directly.
- Keep the composer unchanged. Use delegated events and host lifecycle events; do not add continuous observers or polling.
- Validate targets and swipe identity before mutations. Keep formatting and use native delete/save APIs. Treat unverifiable translation alignment as unavailable.
- Test changes using `npm run check`; also exercise desktop and narrow mobile layouts. Review all outgoing changes and commit messages before publication.
- Keep manifest and package versions consistent. Do not publish a user guide or interactive demo unless requested.
