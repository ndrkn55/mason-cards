# Mason's Cards admin

Open `https://ndrkn55.github.io/mason-cards/admin/` and paste the admin key.
Add cards (with a photo), edit prices, mark sold, delete. Changes go live about a minute after saving.

## Make the admin key (one time)
Do this on the GitHub account that owns or has write access to `ndrkn55/mason-cards`.

1. GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
2. Resource owner: `ndrkn55`. Repository access: Only select repositories > `mason-cards`.
3. Permissions > Repository permissions > **Contents: Read and write**. Nothing else.
4. Set an expiration (up to 1 year). Generate and copy the key (`github_pat_...`).
5. Paste it on the admin login page. It is stored only in that browser.

Anyone with the key can edit the shop. Do not post it. If it leaks, delete it in GitHub and make a new one.
