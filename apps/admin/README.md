# Admin authentication

Admin access and refresh tokens are held in page memory only, not in browser storage. Reloading
or closing the page requires signing in again. On load, the console also removes token keys
written by earlier versions from local and session storage. This limits persistent token
exposure but does not protect tokens from scripts running in the page; keep the console free of
untrusted HTML and address any cross-site scripting issues promptly.
