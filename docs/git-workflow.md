# Git workflow

## Review before commit

The maintainer reviews every change before it is committed.

- Make the change and run the quality gates, then stop: leave it uncommitted and summarise what
	changed (files, `git diff --stat`, test results) for review.
- Commit only when the maintainer asks or approves, and only what they approved.
- Never push without explicit approval. A push to `main` publishes
	`mcshaman/dashboard:latest` to Docker Hub, and a `v*` tag publishes a release.
- Approval covers the change that was reviewed, not later ones: ask again for the next change.

## Commit by concept

Each commit holds one concept: a feature, a fix, a refactor, a docs change. Code, tests and docs for
that concept go in the same commit; unrelated changes go in separate ones. When a task covers several
concepts, commit them one at a time, in an order where every commit works on its own.

Pull requests are squash merged, so a pull request also holds one concept: it becomes one commit on
`main`. The version bump and follow-up fixes can be separate commits on the branch.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.

- Types used here: `feat`, `fix`, `refactor`, `test`, `docs`, `build` (Dockerfile, nginx), `ci`
	(workflows), `chore`.
- Optional scopes: `layout` (`src/layout.ts`), `ui` (panes, dividers, controls), `store`.
- Summary in the imperative, lower case, no full stop, under ~70 characters.
- Add a body when the why isn't obvious from the summary: wrap at ~72 characters.

Examples from this repo: `feat(layout): split-tree layout model with tests`,
`build: Docker image served by unprivileged nginx`.

## Branches and releases

- `main` is always releasable: every push to it publishes `mcshaman/dashboard:latest`.
- Work on a branch (`feat/…`, `fix/…`) and open a pull request; CI runs the tests and builds the
	image without pushing it.
- **Squash merge** only, so each pull request is one commit on `main` with its own version.

### Version bump

Every pull request raises the version, as its last commit: `minor` for a feature, `patch` for
anything else.

```sh
npm version minor --no-git-tag-version
git commit -am "chore: bump version to X.Y.Z"
```

Don't tag on the branch: the squash makes a new commit, so the tag would point outside `main`. If
another pull request took the version first, update from `main` and bump again.

### Merge message

The squash commit reuses the pull request's title and description, so write them there, not in the
merge box. The description combines the messages of every commit on the branch, edited to describe
the end result: leave out fixes to work from the same branch, and anything a later commit undid.

1. Fix earlier work on the branch with `git commit --fixup <commit>`, then fold the fixes in before
	pushing, so they never reach the description:

	```sh
	git rebase --autosquash main
	```

2. Create the pull request with all the commit messages filled in, then edit what is left:

	```sh
	git push -u origin HEAD
	gh pr create --fill-verbose
	gh pr edit
	```

An agent asked for a pull request description drafts it from all the commit messages, checked
against the final diff (`git diff main...HEAD`), by the same rules.

This needs the GitHub setting Settings → General → Pull Requests → Allow squash merging → default
message "Pull request title and description".

### Release

After the merge, tag the squash commit. CI then publishes `:X.Y.Z` and `:X.Y`, and creates the GitHub
release with the squash commit's message as its notes:

```sh
git switch main && git pull
git tag -a vX.Y.Z -m vX.Y.Z && git push origin vX.Y.Z
```
