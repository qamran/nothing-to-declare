# Releasing and rolling back

The live site is https://nothing-to-declare.vercel.app. Vercel publishes whatever is on the branch `main`, so merging a pull request into `main` is what makes a release.

## Making a release

There is one release for each deliverable. The versions are listed in [section 15 of the design](superpowers/specs/2026-12-22-nothing-to-declare-design.md#15-how-work-is-done-and-released).

1. On the deliverable's branch, set the new version in `web/`:

   ```
   npm version 0.2.0 --no-git-tag-version
   ```

2. Open the pull request. Vercel comments with a **preview address**, which is a private copy of the site to try before the merge.
3. When the checks have passed and the review is done, merge with a merge commit.
4. Watch the [Release workflow](https://github.com/qamran/nothing-to-declare/actions/workflows/release.yml). It does the rest:
   - It runs all checks again on `main`.
   - It waits up to 10 minutes until the live site shows the merged commit and version.
   - It creates a tag, such as `v0.2.0`, and release notes that list the finished tickets.

If the merge did not change the version, for example because only a document changed, the workflow still checks the live site but creates no release.

The release notes list tickets that a commit closed with `Closes #n`. Pull request text is not read.

## Checking the live site yourself

Open https://nothing-to-declare.vercel.app/version.json. It shows the version and the full id of the commit that the site was built from:

```json
{"version": "0.1.0", "commit": "6fc57817512fa9619cd3bd717360eabd1667850d"}
```

On your own computer the commit is `local`.

To play full shifts on the live site with an automatic test, run this in `web/` from the released commit:

```
LIVE_URL=https://nothing-to-declare.vercel.app npx playwright test play.spec.ts
```

## If the Release workflow fails

- **A check failed:** the site is already live, because Vercel does not wait for the workflow. Decide whether visitors are affected. If they are, roll back first and fix the problem afterwards.
- **The live site shows the wrong version:** the message names the expected and the last seen version. Look at the deployment in Vercel. When it is fixed, choose *Re-run failed jobs* on GitHub. Running the workflow twice is safe. If another merge followed shortly after, only the newest run counts, because the older commit is no longer live.

No tag is created in either case.

## Rolling back

Rolling back makes Vercel show the previous deployment again, without building anything. On the free plan, only the deployment directly before the current one can be restored. Every merge makes a new deployment, even if only a document changed. So do not merge anything else while you are unsure about a release, or you lose the working version you could go back to.

1. Open the project in Vercel and choose **Instant Rollback** on the Production Deployment tile.
2. Choose the previous deployment and confirm.
3. Open `/version.json` and check that it shows the older commit. The deployment before v0.1.0 has no such page, so rolling back v0.1.0 gives a "not found" page instead.

The same with the command line, using the address of the previous deployment: `vercel rollback <address>`.

**After a rollback, Vercel stops publishing `main`.** New merges stay invisible until you promote a deployment:

1. Fix the problem on a branch and merge it as usual. The Release workflow will fail, because the fix is not live yet.
2. In Vercel, choose **Manage** on the Production Deployment tile, choose the newest deployment and confirm. The command is `vercel promote <address>`. This also makes Vercel publish `main` again.
3. Re-run the failed Release workflow.

Tags and releases on GitHub are not changed by a rollback.

## The website and the API on one address

From deliverable 4 on, `vercel.json` in the main folder describes two services: `web`, the website, and `api`, the engine for Smuggler mode. Addresses that begin with `/api/` go to the engine, and all others go to the website. Both are built and rolled back together. Vercel calls this feature Services, and it is still in beta.

Vercel reads this file only when the project's **Root Directory** is the main folder. While it is `web`, the file is ignored and only the website is published.

**Switching it on:** in Vercel, under *Settings*, *Build and Deployment*, clear the Root Directory and choose *Services* as the framework. Do this only when `main` contains `vercel.json`, or right before merging it. Without the file, new builds of `main` fail. The site that is already live is not affected by the setting.

**Going back to the website alone:** set the Root Directory to `web` and the framework to *Next.js*, then redeploy `main`. Inspector mode keeps working, because it uses recordings only. Smuggler mode shows a connection error until the API is back.

**Trying it as a preview before the switch:** the folder cannot be set for one deployment alone. Vercel ignores an empty folder in the request and refuses `.`. Clear the project's Root Directory, start one preview of the branch with the framework *Services*, and set the folder back to `web` as soon as the build has finished. Push nothing in the meantime, because those builds could fail. The live site stays up.

**Trying it on your own computer:** run `vercel dev --local` in the main folder, then open `/api/health`. It answers `{"ok":true}`.
