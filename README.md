# GymAssistant

A private, offline workout planner and training journal for Windows x64, with optional manual macOS builds. The app runs an ASP.NET Core server on IPv4 loopback and opens a standalone app window on Windows using an embedded Microsoft WebView2 control. No PWA installation is required. No account, external service, database server or internet connection is needed at runtime.

The original Windows desktop version is preserved on `legacy/wpf`. The web app is on `main`. The automated release workflow targets a React build. Local offline builds can use the separate DOM renderer described below.

## Run

* **Windows** — On a 64-bit Windows PC, extract GymAssistant-Windows-x64.zip and double-click GymAssistant.exe. The Windows edition needs Microsoft Edge WebView2 Runtime. It opens a native GymAssistant window with its own WebView2 data folder. It never falls back to a normal tab on startup. See startup.log in the data directory for diagnostics.
* **macOS (manual, unverified)** — Build the appropriate archive using the instructions below, unzip and move GymAssistant.app to Applications. Open it in Finder. Local bundles use an ad-hoc signature and have no Apple notarization. Gatekeeper may block downloaded builds. Only approve a build you trust in System Settings → Privacy & Security. No paid developer credentials are included.
* The packaged builds include .NET 11. The OS chooses a free local port at startup. Running the application again restores the existing window.
* Save your changes before closing the Windows app window. Closing it shuts down the local server. To use a regular browser instead, start GymAssistant.exe --browser with no instance running. macOS also uses the default browser. In browser mode use Settings → Quit application to stop the server.

## Training workflow

1. Choose or create a profile. Only the name is required. The profile and dashboard use the latest dated weight from Measurements. Entries without weight are skipped. For the same date, the last added weight wins. Edit measured weight in Measurements. The manual profile weight is used only when there are no weight readings. Enter an optional date of birth to show age in completed years. The app uses the current local date. Older profiles retain their previous age value until a birth date is supplied. No birth date is inferred. Use the profile selector to switch between independent plans, custom exercises, schedules, measurements and workout histories. Deleting a profile deletes its records.
2. **Dashboard** shows today's schedule, next workout, weekly and monthly counts, total minutes, latest weight and recent sessions. Select a weekday on the dashboard to open that date in the diary.
3. **Training plans** stores templates. Use **Choose from library** or type an exercise name. Set the number of sets and the target per set. Check **Timed exercise** to use seconds. Use the arrows or drag rows to reorder. Duplicate a plan to create a variation.
4. **Schedule** repeats every Monday through Sunday. Each selection saves immediately. Choose a rest day to clear an assignment. A renamed plan keeps its assignments. Deleting a plan clears them. Neither changes logged sessions.
5. In **Workout diary**, select a calendar date, then log the scheduled plan, a different plan or a free workout. Enter a name for free workouts. Record actual reps or seconds. Leave incomplete sets blank. Optional load accepts decimals with a comma or period. For rep-based exercises, use a shared load or enter individual weights. Timed exercises show seconds without load fields. Planned sessions keep a snapshot of the exercise list, set order and units. Enter results directly, leaving skipped sets blank. Choose a free workout to change exercises, units or set counts, or to record distance. Older sessions without a plan snapshot retain their original editor. Empty duration uses elapsed minutes since opening the editor. Save before closing.
6. **History** lets you search, filter and edit past sessions. Use Edit to correct a record. Logging another session adds a new record. Date bounds are inclusive.
7. **Progress** charts workouts by week and month and results by exercise. Volume sums actual reps multiplied by external load. Body weight is excluded. Regularity counts weeks with activity as a percentage of calendar weeks in the selected span, defaulting to the first and last session.
8. **Measurements** accepts any combination of weight and waist, hips, arm, thigh or chest circumference. Review chart points and changes from the previous available value.
9. **Settings** follows the OS interface language (Polish, otherwise English) and system theme by default. Choose an explicit language or light/dark theme for all profiles. User text is preserved.

## Changing a plan on a specific date

To start a plan on a future date, enter **Plan start date** on its card and click **Save start date**. Earlier calendar dates will not show the plan, even when it is assigned to that weekday. The start date itself is included. Clear the field and save to remove the restriction. Existing workout logs remain available. A start date does not assign a weekday automatically.

To change the contents of an existing plan while retaining its earlier version, set **New version from** and click **Change from date**. The editor starts with the plan that applies on that day. Change its name, exercises or targets and save. In **Schedule**, use the same controls to copy the weekly assignments effective on a chosen date, then change individual weekdays. Assignments save immediately. Plan versions and schedule versions are independent.

Each change starts on the selected calendar day, including midweek, and ends when the next version starts. The dashboard and diary use the applicable versions for each day. **Versions** lets you inspect or edit an existing period. Use **Change from date** to preserve the earlier period. Removing a version extends the previous period. Deleting the entire plan clears all its assignments. Saved workout results remain unchanged.

## Exercise library

Open **Exercise library** in the sidebar. Search by name, use **Add exercise** to create an entry, or select **Edit** beside a name. Leave **Timed exercise** unchecked for repetitions. Check it for seconds. A forearm plank, for example, uses seconds.

Each profile has a separate library. The first time an older journal is opened, the app reads exercise names and units from its plans, past sessions and custom names, then fills in missing defaults. The library is persisted on the next save. New profiles start with strength, bodyweight and cardio exercises. Built-in labels follow the interface language. Custom names keep their original spelling.

Choosing a library entry sets the default unit for a new plan row or empty workout row. You can override it for that row. Saving a plan adds unknown exercises to that profile's library with the chosen unit. Cancelling leaves the library unchanged. Use **Delete** and confirm to remove a default or custom exercise from this profile’s library. Editing or deleting a library entry never rewrites existing plans or historical results. Edit a plan explicitly to change its saved targets.

## Muscle groups

Open **Muscle groups** to manage the 17 default groups or add your own. In **Exercise library**, choose **Muscle groups** beside an exercise, check any number of groups and save. Uncheck all boxes to clear the assignment. The selected groups appear under the exercise. Renaming a group preserves its links. Deleting a group removes only that group and its links in the current profile. Exercises, workout plans and recorded sessions stay intact.

### Plan focus and weekly activity

Each plan version lists the muscle groups covered by its exercises. On first opening an older journal the app backs it up, merges equivalent exercise names (including plank and forearm plank, and push-up and standard push-up) and fills missing assignments for recognized exercises. Existing assignments are combined when merging duplicates. The original plan and workout records remain intact. Review or change suggested groups in the exercise library.

In **Progress**, select any date to see its Monday–Sunday week. Each logged session counts once per muscle group regardless of how many exercises or sets trained it. Two separate workouts on the same day count twice. Scheduled workouts with no results do not count. The weekly selector is independent of the date filters below. New sets store their assigned groups. Older sets without group information use the exercise library or known defaults. Unmapped exercises are listed separately.

## Storage, recovery and migration

Windows uses `%LOCALAPPDATA%\GymAssistant`. macOS uses `~/Library/Application Support/GymAssistant/`. These are unencrypted per-OS-user files. Profiles are organizational, not access controls. Other local processes with access to the account can read the journal. Browser storage is unnecessary. The server verifies the host, origin and custom API header. Concurrent stale saves are rejected. Reload after a conflict once you have copied any unsaved input.

Before upgrading, close WPF and make an independent copy of the folder. Never run both editions against the same journal simultaneously. The first successful version 1 migration copies the original to `gym.json.original.<ticks>` and upgrades to version 2. Old multi-day plans are split. Existing seconds remain timed, and rep goals use the upper bound when present. Existing English and dark flags enable those overrides. False flags use automatic settings. Older WPF builds cannot open version 2. To roll back, close the web version, preserve its files separately and restore the original version 1 copy as gym.json.

Each save flushes a temporary file before replacing `gym.json`. The previous save becomes `gym.json.bak`. **Settings → Export JSON** downloads all profiles. Store that file privately. **Import JSON** validates and replaces all profiles after saving a snapshot. **Restore backup** loads the rolling backup and retains the replaced file with a timestamped .bad suffix. When startup detects a damaged or missing journal with a backup, restore or import before editing. If recovery fails, close the server, copy the folder, check access permissions and disk space, then copy a known good export to gym.json.

## Build and test

Install .NET 11 SDK, Node.js 24 and npm. From the repository root:

```sh
cd web
npm install
npm run build
cd ..
dotnet build -c Release
dotnet run -c Release --no-build
```

Rebuild the frontend before compiling .NET after any UI changes. The server embeds web/dist at build time. The primary UI uses React, TypeScript, Vite, Tailwind utilities, Radix Dialog, Lucide, React Router, Recharts and i18next. Dependencies are resolved during installation. There is no committed npm lockfile yet.

Publish Windows from PowerShell after building the frontend:

```powershell
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o artifacts/win
Compress-Archive artifacts/win/GymAssistant.exe artifacts/GymAssistant-Windows-x64.zip
$env:NODE_PATH="$PWD/web/node_modules"
node tests/browser.cjs artifacts/win/GymAssistant.exe
```

The test launches Chrome locally. On CI install Playwright Chromium in web instead. The test overrides GYM_HOME with a disposable synthetic journal, checks migration, API rejection, concurrent writes, recovery, profiles, exercise library defaults, editing, automatic additions, plans, tracking, statistics, themes and restart, and captures screenshots under artifacts. Never point tests at a personal journal.

On macOS run `bash scripts/mac.sh osx-arm64` and `bash scripts/mac.sh osx-x64` after building the frontend. Archives appear in artifacts. GitHub Actions builds and tests Windows x64 only. Pushes to main or the migration branch and manual runs produce a Windows ZIP. A v-prefixed tag publishes the Windows ZIP to GitHub Releases after the checks pass. No macOS runner is used.

## Source map

* Model.cs contains the WPF-derived records, JSON migration, validation and storage. AppWindow.cs manages the standalone Windows window. Program.cs handles startup, single-instance locking, static assets and the version-checked REST API.
* web/app.tsx implements screens, form handling and statistics. web/main.tsx integrates React and the component libraries. web/locales contains both language files.
* tests/browser.cjs runs the browser and storage checks. scripts/mac.sh packages macOS. .github/workflows/build.yml defines build and release jobs.
* For restricted Windows environments, `node scripts/offline.cjs` compiles the same TSX screens using a locally installed TypeScript compiler (or TS_PATH pointing to typescript.js). scripts/dom.js provides native DOM controls, symbols and interactive SVG charts in place of npm UI dependencies. This variant has different icons, dialogs and charts. With the x64 11.0.100 SDK and 11.0.0 shared frameworks installed in the standard location, publish a framework-dependent build to artifacts/NativeFiles with -p:WebViewSdk pointing to a local WebView2 SDK folder containing the Core and WinForms DLLs and runtimes/win-x64/native/WebView2Loader.dll. Run scripts/bundle-local.ps1 in PowerShell 7 to bundle it under artifacts/WebView. The normal distribution workflow uses dotnet publish directly.
