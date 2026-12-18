namespace GymAssistant;

partial class MainWindow
{
    // Keep the original order of exercises in older journals.
    static List<List<Effort>> Blocks(List<Effort> sets)
    {
        List<List<Effort>> blocks = [];
        foreach (var set in sets)
        {
            if (blocks.Count == 0 || blocks[^1][0].Name != set.Name) blocks.Add([]);
            blocks[^1].Add(set);
        }
        return blocks;
    }

    record SetRow(TextBlock Index, TextBox Reps, TextBox Weight, TextBox Seconds, TextBox Km);

    Func<List<Effort>> ExerciseLog(StackPanel box, List<Effort>? previous, Target? goal)
    {
        var header = RowIn(box);
        var exercise = Exercise(header, previous?.FirstOrDefault()?.Name ?? goal?.Name);
        if (goal != null) header.Children.Add(Label(T("goal") + "   " + Goal(goal), 17, true));

        var options = RowIn(box);
        var same = new CheckBox { Content = T("same"), Margin = new(6,12,16,6), VerticalAlignment = VerticalAlignment.Center };
        options.Children.Add(same);
        var shared = Input(options, "kg", null, 130);
        var rows = new List<SetRow>();
        var host = new StackPanel();
        box.Children.Add(host);
        bool Common() => same.IsChecked == true;
        void Sync()
        {
            ((StackPanel)shared.Parent).Visibility = Common() ? Visibility.Visible : Visibility.Collapsed;
            foreach (var row in rows)
                ((StackPanel)row.Weight.Parent).Visibility = Common() ? Visibility.Collapsed : Visibility.Visible;
        }
        same.Checked += (_,_) =>
        {
            shared.Text = rows.Select(r => r.Weight.Text).FirstOrDefault(t => !string.IsNullOrWhiteSpace(t)) ?? "";
            Sync();
        };
        same.Unchecked += (_,_) =>
        {
            foreach (var row in rows)
                if (string.IsNullOrWhiteSpace(row.Weight.Text) &&
                    !string.IsNullOrWhiteSpace(row.Reps.Text + row.Seconds.Text + row.Km.Text))
                    row.Weight.Text = shared.Text;
            Sync();
        };

        void Add(Effort? e)
        {
            var line = RowIn(host);
            var index = Label($"{T("set")} {rows.Count+1}", 15, true);
            index.Width = 82;
            line.Children.Add(index);
            var reps = Input(line, "reps", e?.Reps, 135);
            var kg = Input(line, "kg", e?.Kg, 130);
            var extra = Row();
            var sec = Input(extra, "sec", e?.Seconds, 90);
            var km = Input(extra, "km", e?.Km, 112);
            line.Children.Add(new Expander { Header = T("cardio"), Content = extra, Width = 225,
                IsExpanded = e?.Seconds != null || e?.Km != null || goal?.Seconds != null || goal?.Km != null,
                VerticalAlignment = VerticalAlignment.Center, Margin = new(6) });
            var row = new SetRow(index,reps,kg,sec,km);
            rows.Add(row);
            line.Children.Add(Btn("delete", () =>
            {
                rows.Remove(row);
                host.Children.Remove(line);
                foreach (var (i,item) in rows.Index()) item.Index.Text = $"{T("set")} {i+1}";
            }));
            Sync();
        }
        if (previous != null) foreach (var e in previous) Add(e);
        else for (int j=0; j<(goal?.Count ?? 1); j++) Add(null);
        same.IsChecked = previous is { Count: > 1 } && previous[0].Kg != null && previous.All(e => e.Kg == previous[0].Kg);
        box.Children.Add(Row(Btn("addSet", () => Add(null))));
        return () =>
        {
            var results = new List<Effort>();
            foreach (var row in rows)
            {
                var reps = Integer(row.Reps);
                var seconds = Number(row.Seconds);
                var distance = Number(row.Km);
                if (reps == null && seconds == null && distance == null)
                {
                    if (!Common() && !string.IsNullOrWhiteSpace(row.Weight.Text)) throw Error(row.Reps);
                    continue;
                }
                results.Add(new Effort(exercise(), reps, Number(Common() ? shared : row.Weight, true), seconds, distance));
            }
            if (results.Count == 0 && Common() && !string.IsNullOrWhiteSpace(shared.Text)) throw new Invalid(T("missing"));
            return results;
        };
    }
}
