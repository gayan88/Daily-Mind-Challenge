# Badge posts

Facebook posts that celebrate a player who earned an achievement badge. Owner's idea, 24 Dec 2026.
They show that real people play every day, and they cheer on coming back.

## Rules

- **Never tag anyone.** Show a guest by screen name plus "Guest player" (for example "Snappy Panda 322");
  show an account holder by their leaderboard screen name only. Never a full real name: if a screen name
  looks like a real name, ask the player first or leave the post out.
- **Only badges worth celebrating:** streaks (7 days and up), Expert / Master / Grand Master, Daily /
  Weekly / Monthly Champion, and the site-wide badges (Perfect Day, All-Rounder and the rest).
- Never post the owner's own accounts ("Gayan", "Gayan Wickramasinghe").
- Every link carries `utm_source=facebook&utm_medium=group&utm_campaign=badges`, so the Stats page and
  Google Analytics show whether the posts bring anyone in.

## Making a post

```
cd tools
node make-badge-post.mjs "<OneDrive>/marketing/campaigns/badge-posts/<yyyy-mm-dd>" quilt-master "Snappy Panda 322" guest
node make-badge-post.mjs "<OneDrive>/marketing/campaigns/badge-posts/<yyyy-mm-dd>" --list posts.json
```

`posts.json` is a list like `[{ "id": "quilt-master", "name": "Snappy Panda 322", "guest": true }]`.
Each post is a 1080×1350 picture (the 4:5 size that fills a phone feed) made from the full-size badge art in
OneDrive `badges/`, plus a ready caption. The captions are printed and also added to `captions.md` in the
same folder. Images stay in OneDrive, never in git.

Who makes what: Claude finds the new badges in the database (`playerAchievements`), makes the pictures and
captions, and hands them over in a batch; the owner posts or schedules them (posting needs the owner's account).

## Open

- Where to post: our own Facebook group (to be set up?) and/or the Page.
- How many badges a week players earn, to decide between one post per badge or a weekly round-up.
