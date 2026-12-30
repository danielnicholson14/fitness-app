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

**Then build the shortcut.** In Shortcuts, make one called **Send health** with these actions:
1. **Find Health Samples** where Type is **Sleep** and Start Date is in the last **2 days**. Turn off Limit, and leave any grouping off.
2. **Repeat with Each** result. Inside it, a **Text** action reading `sleep|Start Date|End Date|Value|Unit`. Type the first word and the bars. The rest are details of Repeat Item. Set both dates to **ISO 8601** with the time included.
3. Still inside the repeat, **Add to Variable** called `Lines`.
4. Repeat steps 1 to 3 for the types below, changing the first word of the text:

   | Health type | First word |
   | --- | --- |
   | Weight | `weight` |
   | Dietary Energy | `calories` |
   | Protein | `protein` |
   | Carbohydrates | `carbs` |
   | Total Fat | `fat` |

5. **Combine Text**: `Lines`, with New Lines.
6. **Get Contents of URL**: your `/exec` link, Method **POST**, Request Body **JSON**, with three text fields: `key` (your sync key), `op` (`health`) and `lines` (the combined text).
7. **Show Result**, for testing only.

Run it and allow access. `"ok":true` with your numbers under `saved` means it worked. Anything under `skipped` says what to fix. If iOS refuses to share that much data, turn on Settings > Apps > Shortcuts > Advanced > Allow Sharing Large Amounts of Data.

**Last, make it run by itself.** Remove Show Result. In the Automation tab, add **App** twice, both on **Run Immediately** with **Send health**:
- an app you open every morning, **Is Opened**
- MyFitnessPal, **Is Closed**

It can run many times a day safely. Never share the shortcut: it holds your key. Action names vary a little between iOS versions.

## Changing the code

- `plans.js` workouts, `figure.js` the man on Today, `app.js` screens, `store.js` saving and offline queue, `apps-script/Code.gs` backend.
- After a change, raise `VERSION` in `sw.js`. After changing `Code.gs`, use Deploy > Manage deployments > Edit > New version, which keeps the same link.
- Tests: `node tests/backend.test.js` and, with Playwright installed, `node tests/app.test.js`.
