using System.Windows.Shapes;
namespace GymAssistant;

partial class MainWindow
{
    DateTime? from, to;
    static string Iso(DateTime d) => d.ToString("yyyy-MM-dd");
    void Workout(int i = -1, string? title = null, Day? day = null) => Form(i >= 0 ? "edit" : day == null ? "free" : "start", panel =>
    {
        Session? old = i < 0 ? null : P.History[i];
        var start = old?.Start ?? DateTime.Now;
        var elapsed = System.Diagnostics.Stopwatch.StartNew();
        var top = Card(panel); var r = RowIn(top);
        var name = Input(r, "name", old?.Name ?? title, 230); name.MaxLength = 250;
        var date = Input(r, "date", Iso(start), 155); var time = Input(r, "time", start.ToString("HH:mm"), 135);
        var minutes = Input(r, "minutes", old?.Minutes); var rating = Input(r, "rating", old?.Rating ?? 5, 145);
        if (i < 0) top.Children.Add(Label(T("clock")));
        Notes(top, old?.Notes, out var notes);
        panel.Children.Add(Label(T("mark"), 15, true));
        var host = new StackPanel(); panel.Children.Add(host);
        var sets = new List<Func<Effort?>>();
        void Add(Effort? set, Target? goal = null) => Removable(host, sets, box =>
        {
            if (goal != null) box.Children.Add(Label(Goal(goal), 14, true));
            var row = RowIn(box);
            var done = Field(row, "done", new CheckBox { IsChecked = goal == null }, 95);
            var ex = Exercise(row, set?.Name ?? goal?.Name);
            var reps = Input(row, "reps", set?.Reps ?? goal?.Min, 105);
            var kg = Input(row, "kg", set?.Kg ?? goal?.Kg, 105);
            var sec = Input(row, "sec", set?.Seconds ?? goal?.Seconds, 95);
            var km = Input(row, "km", set?.Km ?? goal?.Km, 110);
            return () =>
            {
                if (done.IsChecked != true) return null;
                var e = new Effort(ex(), Integer(reps), Number(kg, true), Number(sec), Number(km));
                Require(e.Reps != null || e.Seconds != null || e.Km != null, "missing");
                return e;
            };
        });
        if (old != null) foreach (var e in old.Sets) Add(e);
        else if (day != null) foreach (var t in day.Items) for (int j = 0; j < t.Count; j++) Add(null, t);
        else Add(null);
        panel.Children.Add(Row(Btn("addSet", () => Add(null), true)));
        return () =>
        {
            var label = Required(name); var d = Date(date);
            if (!TimeOnly.TryParseExact(time.Text.Trim(), "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var h)) throw Error(time);
            var duration = Integer(minutes, 1440, old != null) ?? Math.Clamp((int)Math.Ceiling(elapsed.Elapsed.TotalMinutes), 1, 1440);
            var difficulty = Integer(rating, 10, true)!.Value;
            var results = sets.Select(f => f()).OfType<Effort>().ToList();
            Require(results.Count > 0, "atLeast");
            var log = new Session(label, d + h.ToTimeSpan(), duration, difficulty, notes.Text, results);
            return () =>
            {
                Remember(results.Select(e => e.Name));
                if (i < 0) P.History.Add(log); else P.History[i] = log;
            };
        };
    });
    void Notes(Panel p, string? value, out TextBox box)
    {
        box = Input(RowIn(p), "notes", value, 545); box.AcceptsReturn = true; box.TextWrapping = TextWrapping.Wrap; box.Height = 64;
        box.VerticalScrollBarVisibility = ScrollBarVisibility.Auto;
    }
    void MeasureForm(int i) => Form(i < 0 ? "addMeasure" : "edit", panel =>
    {
        var old = i < 0 ? null : P.Measures[i];
        var r = RowIn(panel);
        var date = Input(r, "date", Iso(old?.Date ?? DateTime.Today), 160);
        var kg = Input(r, "weight", old?.Kg); var waist = Input(r, "waist", old?.Waist);
        var hips = Input(r, "hips", old?.Hips); var arm = Input(r, "arm", old?.Arm);
        Notes(panel, old?.Notes, out var notes);
        return () =>
        {
            var m = new Measure(Date(date), Number(kg, false, 1000), Number(waist), Number(hips), Number(arm), notes.Text);
            Require((m.Kg ?? m.Waist ?? m.Hips ?? m.Arm) != null, "needMeasure");
            return () => { if (i < 0) P.Measures.Add(m); else P.Measures[i] = m; };
        };
    });
    bool Within(DateTime d) => (from == null || d.Date >= from) && (to == null || d.Date <= to);
    void Journal()
    {
        bool body = page == "body";
        var row = Row(); Card(content, row);
        var a = Input(row, "from", from?.ToString("yyyy-MM-dd"), 132);
        var b = Input(row, "to", to?.ToString("yyyy-MM-dd"), 132);
        a.ToolTip = T("date"); b.ToolTip = T("date");
        row.Children.Add(Btn("apply", () =>
        {
            try
            {
                DateTime? l = a.Text.Trim() == "" ? null : Date(a), u = b.Text.Trim() == "" ? null : Date(b);
                Require(!(l > u), "range"); from = l; to = u; Draw();
            }
            catch (Invalid ex) { Ask(ex.Message, false); }
        }, true));
        row.Children.Add(Btn("reset", () => Go(page)));
        if (body)
        {
            content.Children.Add(Row(Btn("addMeasure", () => MeasureForm(-1), true)));
            var list = P.Measures.Index().Where(x => Within(x.Item.Date)).OrderByDescending(x => x.Item.Date).ToList();
            if (list.Count == 0) Card(content, Label(T("none")));
            Chart(list.Select(x => x.Item).Reverse().ToList());
            foreach (var (i, m) in list)
            {
                var values = Row();
                foreach (var (key, value) in new[] { ("weight", m.Kg), ("waist", m.Waist), ("hips", m.Hips), ("arm", m.Arm) })
                    if (value != null) values.Children.Add(Label($"{T(key)}  {value}    ", 15, true));
                var card = Card(content, Row(Label(Iso(m.Date), 17, true), Btn("edit", () => MeasureForm(i)),
                    Btn("delete", () => Delete(Iso(m.Date), () => P.Measures.RemoveAt(i)))), values);
                if (!string.IsNullOrEmpty(m.Notes)) card.Children.Add(Label(m.Notes));
            }
        }
        else
        {
            content.Children.Add(Row(Btn("free", () => Workout(), true)));
            var list = P.History.Index().Where(x => Within(x.Item.Start)).OrderByDescending(x => x.Item.Start).ToList();
            var stats = RowIn(content);
            void Stat(string key, long n) => Card(stats, Label(T(key)), Label(n.ToString(), 25, true));
            Stat("total", list.Count); Stat("duration", list.Sum(x => (long)x.Item.Minutes));
            Stat("active", list.Select(x => x.Item.Start.Date).Distinct().Count());
            if (list.Count == 0) Card(content, Label(T("none")));
            foreach (var (i, s) in list)
            {
                var card = Card(content, Label(s.Name, 19, true), Label($"{s.Start:yyyy-MM-dd HH:mm}    ·    {s.Minutes} min    ·    {T("rating")}   {s.Rating}"));
                foreach (var e in s.Sets) card.Children.Add(Label(Display(e.Name) + "    " + string.Join("   ·   ",
                    new[] { e.Reps + " " + T("reps").ToLower(), e.Kg + " kg", e.Seconds + " s", e.Km + " km" }.Where(v => !v.StartsWith(' ')))));
                if (!string.IsNullOrEmpty(s.Notes)) card.Children.Add(Label(s.Notes));
                card.Children.Add(Row(Btn("edit", () => Workout(i)), Btn("delete", () => Delete(s.Name, () => P.History.RemoveAt(i)))));
            }
        }
    }
    void Chart(List<Measure> list)
    {
        foreach (var key in new[] { "weight", "waist", "hips", "arm" })
        {
            var points = list.Select(m => (m.Date, V: key switch { "weight" => m.Kg, "waist" => m.Waist, "hips" => m.Hips, _ => m.Arm }))
                .Where(x => x.V.HasValue).Select(x => (x.Date, V: x.V!.Value)).ToArray();
            if (points.Length < 2) continue;
            var canvas = new Canvas { Height = 139, Margin = new(12, 5, 12, 4) };
            var lo = points.Min(x => x.V); var hi = points.Max(x => x.V);
            Card(content, Label($"{T(key)}     {points[0].V} → {points[^1].V}", 17, true), canvas,
                Label($"{Iso(points[0].Date)}   —   {Iso(points[^1].Date)}"));
            canvas.SizeChanged += (_, _) =>
            {
                canvas.Children.Clear();
                var line = new Polyline { Stroke = ColorOf("#2464DA", "#7FB2FF"), StrokeThickness = 3 };
                canvas.Children.Add(line);
                double span = (points[^1].Date - points[0].Date).TotalDays;
                foreach (var (i, p) in points.Index())
                {
                    var x = 40 + (canvas.ActualWidth - 80) * (span == 0 ? i / (points.Length - 1.0) : (p.Date - points[0].Date).TotalDays / span);
                    var y = hi == lo ? 70 : 113 - 90 * (p.V - lo) / (hi - lo);
                    line.Points.Add(new Point(x, y));
                    var dot = new Ellipse { Width = 10, Height = 10, Fill = line.Stroke, ToolTip = $"{Iso(p.Date)} · {p.V}" };
                    Canvas.SetLeft(dot, x - 5); Canvas.SetTop(dot, y - 5); canvas.Children.Add(dot);
                    if (points.Length < 8 || i == 0 || i == points.Length - 1)
                    {
                        var label = Label(p.V.ToString(), 12, true); Canvas.SetLeft(label, x - 18); Canvas.SetTop(label, y - 28); canvas.Children.Add(label);
                    }
                }
            };
        }
    }
}
