# Root certificates

`roots.pem` is Mozilla's list of trusted root certificates (MPL 2.0), as carried by Node.js. The service uses it for GitHub and for link installs, because the Node versions on the TVs are too old to know current roots. For example, they lack ISRG Root X1, which GitHub's download hosts use.

`.github/scripts/update-root-certs.js` writes the file; the weekly `update-packages.yaml` workflow runs it.
