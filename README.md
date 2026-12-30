# Fitness app

A small workout and habits app for one phone. It is a static site. The data lives in a private Google Sheet, reached through an Apps Script link and a sync key.

**No health data, names, links or keys belong in this repository.** The code and the site are public.

## Set up

1. **Make the sheet.** Create a blank Google Sheet, then open Extensions > Apps Script. Replace the sample code with [`apps-script/Code.gs`](apps-script/Code.gs) and save.
2. **Run `setup`.** Pick `setup` in the toolbar, press Run and approve access. The sync key appears in the execution log. Copy it.
3. **Deploy.** Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**. Copy the link ending in `/exec`.
4. **Turn on the site.** In this repository, Settings > Pages > Deploy from a branch > `main`, `/ (root)`.
5. **Connect.** Open the site on your phone, use Add to Home Screen, open it from there, then paste the link and key. If the app is already connected on another device, its Plan screen can copy the link and shows how it ends, so you can compare.

Use a new sheet, not the one another app uses. Anyone holding both the link and the key can read and change everything. If the key leaks, run `newKey` in Apps Script and reconnect.

The link, the key and a copy of the data are kept in the phone's browser so the app works without signal. Other sites on the same `github.io` address can read them, so only host pages you trust there. Disconnect, on the Plan screen, clears them.

## Sleep, weight and food from Apple Health

An iPhone shortcut reads these from Apple Health and sends them to the sheet. iOS hides Health data while the phone is locked, so it runs when you use an app, not at a set time.

**First, check the data reaches Apple Health.**
- Food: MyFitnessPal > More > Settings > Sharing & Privacy > HealthKit Sharing. Turn on the food categories.
- Weight: connect EufyLife to Apple Health. In the Health app, open Weight and check the newest entry is recent. If not, turn off all of EufyLife's categories in Health, then connect it again.

**Then build the first shortcut, for calories.** These steps were followed on a real iPhone in December 2026. In Shortcuts, tap the plus, name it **Send health**, and add each action from the search bar at the bottom.

A new action often fills itself in with the result of the one above. If that isn't what the step says, tap the filled-in word, choose **Clear**, and pick the right one. If a **Receive** block appears at the top, remove it with its X.

1. **Find Health Samples**. Tap **Steps** and change the type to **Dietary Energy**. Set Start Date to the last **2 days**, and leave Limit off and Group By on None. It should start with "Find", not "Filter Shortcut Input".
2. **Repeat with Each**, which picks up Health Samples.
3. **Text**, dragged between Repeat with Each and End Repeat. It reads `calories|Start Date|End Date|Value|Unit`. Type the first word and the bars. For the rest, choose **Select Variable**, then **Repeat Item**, then tap the bubble to pick the detail. Set both dates to **ISO 8601** with the time included. The Value bubble may keep saying "Repeat Item", which is fine.
4. **Add to Variable**, also inside the repeat: add **Text** to `Lines`.
5. **Combine Text**, below End Repeat: `Lines`, with New Lines. It starts with Repeat Results, so clear that and select the variable `Lines`.
6. **URL**: paste your `/exec` link. The app copies it with **Copy link for another device** on Plan.
7. **Get Contents of URL**, which picks up the URL above. Open its options with the arrow. Method **POST**, Request Body **JSON**, and three Text fields, with the name on the left and the value on the right: `op` is `health`, `lines` is the variable Combined Text, and `key` is your sync key (**Copy key** on Plan).
8. **Show Content** (called Show Result on older versions) with Contents of URL, for testing only.

Press play and allow access. `"ok":true` with your numbers under `saved` means it worked. Anything under `skipped` says what to fix. If iOS refuses to share that much data, turn on Settings > Apps > Shortcuts > Advanced > Allow Sharing Large Amounts of Data. Then delete Show Content.

**Copy it for everything else.** A single action can't be duplicated, but the whole shortcut can: open it, tap its name at the top and choose **Duplicate**. In each copy change the name, the health type and the first word of the text. The first word must match exactly, in lowercase.

| Health type | First word |
| --- | --- |
| Protein | `protein` |
| Carbohydrates | `carbs` |
| Total Fat | `fat` |
| Sleep | `sleep` |
| Weight | `weight` |

Sleep needs nothing extra for deep, REM and light sleep, because the shortcut already sends them. Health calls light sleep "Core". The weight copy hasn't been tried on an iPhone yet.

**Last, make them run by themselves.**
1. In the Automation tab, tap the plus and choose the trigger called **App**, not the Open App action.
2. Choose MyFitnessPal. Tick **Is Closed** and untick **Is Opened**.
3. Some versions then offer **Run Immediately** and **Next**. If yours doesn't, check that **Automation** is on, search for **Run Shortcut** at the bottom, add it, and tap its name to pick Send health.
4. Add **Run Shortcut** again for the protein, carbs and fat shortcuts. There may be no Done button, because it saves by itself.
5. For sleep and weight, make a second automation the same way, for an app you open every morning, with **Is Opened**.

They can run many times a day safely. Never share the shortcuts: they hold your key.

## Updating the script

Do this when the app says the sheet's script needs an update. The link, key and saved data stay the same.

1. Open the sheet, then Extensions > Apps Script. Replace all the code with [`apps-script/Code.gs`](apps-script/Code.gs) and save. Don't run `newKey`.
2. Deploy > **Manage deployments** > the pencil (Edit) > Version: **New version** > Deploy. Don't use New deployment, which makes a different link.

## Changing the code

- `plans.js` workouts, `figure.js` the man on Today, `app.js` screens, `store.js` saving and offline queue, `apps-script/Code.gs` backend.
- After a change, raise `VERSION` in `sw.js`. After changing what `Code.gs` saves, raise its `VERSION` too, then follow Updating the script.
- Tests: `node tests/backend.test.js` and, with Playwright installed, `node tests/app.test.js`.
