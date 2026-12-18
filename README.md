# GymAssistant

A Windows workout journal built in C# with WPF and the built-in Fluent theme. It works offline and stores profiles under the current Windows account. No application account, subscription or server is required.

## Install and run

Use Windows 11 x64. Install the **.NET 11 Desktop Runtime** for Windows x64 from [Microsoft](https://dotnet.microsoft.com/download/dotnet/11.0) if you have a framework-dependent build. Run the downloaded installer, then keep the entire published folder together and open `GymAssistant.exe`.

To build from source, install the **.NET 11 SDK** for Windows instead. Open PowerShell in the folder containing GymAssistant.csproj and run

```powershell
dotnet --list-sdks
dotnet run -c Release
```

The project uses the Windows Desktop SDK without third-party packages. WPF marks its ThemeMode switch as experimental. The diagnostic suppression is scoped to the switch.

## Publish for Windows

For a small build that uses the installed Desktop Runtime, run

```powershell
dotnet publish -c Release --self-contained false -o publish
```

For a standalone x64 folder with its own runtime, run

```powershell
dotnet publish -c Release -r win-x64 --self-contained true -o artifacts/standalone
```

The standalone build may need internet access to download runtime packs during compilation. Copy the full output directory to the target PC and launch GymAssistant.exe.

## Using the journal

1. The first launch is in Polish. Choose **Ustawienia** and **Zmień na angielski** for English. Language and theme apply to all profiles and persist after restart.
2. Open **Profiles**, add a unique name and optionally enter age, height and weight. Click the person's name to open their plans. Return to Profiles to switch. Deleting a profile also removes its journal and plans.
3. In **Training plans**, create one named workout per plan. Add exercises and set the target number of sets and reps per set. Older multi-day plans are split into individual workouts on load. The upper end of an old rep range becomes the displayed goal.
4. In **Schedule**, choose **Edit week**. Assign one workout or a rest day to each weekday and save. This repeating template applies to every week, including past dates. Renaming a plan keeps its assignments. Deleting a plan clears its assignments. Neither operation changes saved results.
5. In **Workout diary**, select a calendar date. A workout name shows the current weekly schedule. A check mark means that at least one session was recorded. Choose **Log results** for the scheduled workout, **Other plan** for a substitution or **Free workout**. Enter actual reps and weight separately for each set or check **Same weight for every set** for one exercise. Blank sets are skipped. The date comes from the calendar. Enter the actual start time and duration for past workouts. Leaving duration blank uses elapsed time since opening the form, rounded up to whole minutes. Save before closing. Edit existing sessions below the selected date to avoid adding a duplicate.
6. **History** shows saved results, total minutes and distinct active dates. Edit or delete individual entries here. Changes to a plan do not rewrite past sessions.
7. **Measurements** tracks dated weight, waist, hips and arm values separately from profile details. Enter at least one value. A chart appears for each metric with at least two visible readings. Hover over points for details.
8. History and Measurements accept inclusive optional date bounds in YYYY-MM-DD format. Click **Apply** to update the view or **All dates** to clear the filter. Times use HH:mm. Decimal fields accept a comma or a period.

## Data and recovery

Open `%LOCALAPPDATA%\GymAssistant` in Explorer. The app writes `gym.json` through a temporary file. The rolling `gym.json.bak` holds the previous save, initially a copy of the first save. Settings changes also rotate this backup. Keep separate periodic copies of the folder while the app is closed.

A missing file without a backup starts an empty journal. If the file is missing with a backup present, empty, unreadable or damaged, the app offers recovery. A replaced damaged file is retained with a .bad timestamp suffix. If recovery fails, close the app, preserve the folder, check access permissions and restore a known good copy as gym.json.

Profiles organize records within a shared Windows login. Files are plain JSON and anyone using that login can open all profiles and backups. Never commit or share the data directory.

## Development

- Model.cs defines records, validation on load and file replacement.
- Main.cs contains startup, navigation, theme and save handling.
- Forms.cs builds the profile and plan editors and shared validation.
- Schedule.cs implements the repeating weekly schedule and monthly workout diary.
- ExerciseLog.cs handles individual and shared set weights.
- Journal.cs implements sessions, measurements, filters and charts.
- Strings.tsv contains the translation key, Polish text and English text separated by tabs. Built-in exercise IDs are translated at display time. User text is preserved.
- Checks.cs runs isolated storage and WPF layout checks using synthetic records.

Run the smoke tests on Windows from PowerShell

```powershell
dotnet build -c Release
dotnet bin/Release/net11.0-windows/GymAssistant.dll --self-test
$LASTEXITCODE
```

Exit code 0 indicates success. The test uses a disposable directory and does not access the normal journal.
