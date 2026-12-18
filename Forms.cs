namespace GymAssistant;

partial class MainWindow
{
    class Invalid(string message) : Exception(message);
    void Require(bool ok, string key) { if (!ok) throw new Invalid(T(key)); }
    void Form(string title, Func<StackPanel, Func<Action>> build)
    {
        var w = Popup(T(title), 1020); w.Owner = this; w.Height = Math.Min(760, w.MaxHeight); w.SizeToContent = SizeToContent.Manual;
        var panel = new StackPanel { Margin = new(12) };
        var read = build(panel);
        bool saved = false;
        void Save()
        {
            try
            {
                var change = read();
                if (Commit(change)) { saved = true; w.Close(); }
            }
            catch (Invalid e) { Ask(e.Message, false); }
        }
        var footer = Row(Btn("save", Save, true), Btn("cancel", w.Close));
        footer.Margin = new(15, 6, 15, 12); DockPanel.SetDock(footer, Dock.Bottom);
        var header = Label(T(title), 23, true); header.Margin = new(20, 12, 10, 4); DockPanel.SetDock(header, Dock.Top);
        w.Content = new DockPanel { Children = { header, footer, Scroll(panel) } };
        w.Closing += (_, e) => { if (!saved) e.Cancel = !Ask(T("discard")); };
        w.ShowDialog();
    }
    TControl Field<TControl>(Panel parent, string key, TControl box, double width) where TControl : Control
    {
        box.Width = width; box.Margin = new(4); box.MinHeight = 34; box.ToolTip = T(key);
        parent.Children.Add(new StackPanel { Children = { Label(T(key), 13, true), box } });
        return box;
    }
    TextBox Input(Panel parent, string key, object? value = null, double width = 115) =>
        Field(parent, key, new TextBox { Text = value?.ToString() ?? "", MaxLength = key == "notes" ? 4000 : 100 }, width);
    Invalid Error(Control box)
    {
        box.BringIntoView(); box.Focus();
        return new Invalid(T("bad") + " — " + box.ToolTip);
    }
    string Required(TextBox box) => box.Text.Trim().Length > 0 ? box.Text.Trim() : throw Error(box);
    double? Number(TextBox box, bool zero = false, double limit = 1000000)
    {
        if (string.IsNullOrWhiteSpace(box.Text)) return null;
        if (!double.TryParse(box.Text.Trim().Replace(',', '.'), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out double n)
            || !double.IsFinite(n) || n > limit || n < 0 || (!zero && n == 0)) throw Error(box);
        return n;
    }
    int? Integer(TextBox box, int limit = 100000, bool required = false)
    {
        if (!required && string.IsNullOrWhiteSpace(box.Text)) return null;
        if (!int.TryParse(box.Text, out var n) || n < 1 || n > limit) throw Error(box);
        return n;
    }
    DateTime Date(TextBox box) => DateTime.TryParseExact(box.Text.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) ? date : throw Error(box);
    void Profile(int i) => Form(i < 0 ? "newPerson" : "edit", panel =>
    {
        var old = i < 0 ? new Person("", null, null, null) : data.People[i];
        var row = Row(); Card(panel, Label(T("optional")), row);
        var name = Input(row, "name", old.Name, 225); var age = Input(row, "age", old.Age);
        var height = Input(row, "height", old.Height); var weight = Input(row, "weight", old.Weight);
        return () =>
        {
            var person = old with { Name = Required(name), Age = Integer(age, 130), Height = Number(height, false, 300), Weight = Number(weight, false, 1000) };
            Require(!data.People.Where((_, j) => i != j).Any(p => string.Equals(person.Name, p.Name, StringComparison.OrdinalIgnoreCase)), "duplicate");
            return () =>
            {
                if (i < 0) data.People.Add(person);
                else { if (current == data.People[i]) current = person; data.People[i] = person; }
            };
        };
    });
    Func<string> Exercise(Panel row, string? initial)
    {
        var combo = Field(row, "exercise", new ComboBox { IsEditable = true, IsTextSearchEnabled = false }, 200);
        foreach (var k in defaults) combo.Items.Add(T(k));
        foreach (var k in P.Custom) combo.Items.Add(k);
        combo.Text = initial == null ? "" : Display(initial);
        return () =>
        {
            var s = combo.Text.Trim();
            if (s.Length is 0 or > 100) throw Error(combo);
            var key = defaults.FirstOrDefault(k => T(k).Equals(s, StringComparison.CurrentCultureIgnoreCase));
            return key == null ? "~" + s : "@" + key;
        };
    }
    void Remember(IEnumerable<string> names)
    {
        foreach (var n in names.Where(n => n.StartsWith('~')))
            if (!P.Custom.Contains(n[1..])) P.Custom.Add(n[1..]);
    }
    void Removable<T>(StackPanel host, List<Func<T>> readers, Func<StackPanel, Func<T>> build)
    {
        var box = Card(host);
        var read = build(box); readers.Add(read);
        box.Children.Add(Row(Btn("delete", () => { host.Children.Remove(box.Parent as UIElement); readers.Remove(read); })));
    }
    void Plans()
    {
        content.Children.Add(Row(Btn("addPlan", () => PlanForm(-1), true), Btn("free", () => Workout())));
        if (P.Plans.Count == 0) Card(content, Label(T("noPlans")));
        foreach (var (i, plan) in P.Plans.Index())
        {
            var card = Card(content, Label(plan.Name, 21, true), Row(Btn("edit", () => PlanForm(i)),
                Btn("copy", () => Commit(() => P.Plans.Add(Store.Clone(plan) with { Name = plan.Name + " · " + T("suffix") }))),
                Btn("delete", () => Delete(plan.Name, () => P.Plans.RemoveAt(i)))));
            foreach (var day in plan.Days)
            {
                card.Children.Add(Row(Label(day.Name, 17, true), Btn("start", () => Workout(-1, plan.Name + " / " + day.Name, day), true)));
                foreach (var e in day.Items) card.Children.Add(Label($"{e.Count} × {Display(e.Name)}   {Goal(e)}"));
            }
        }
    }
    string Goal(Target e) => string.Join("   ·   ", new[]{e.Min!=null?$"{e.Min}–{e.Max} {T("reps").ToLower()}":null,
        e.Kg+" kg",e.Seconds+" s",e.Km+" km"}.Where(s => s != null && !s.StartsWith(' ')));
    void PlanForm(int i) => Form(i < 0 ? "addPlan" : "edit", panel =>
    {
        Plan? old = i < 0 ? null : P.Plans[i];
        var name = Input(RowIn(panel), "name", old?.Name, 360);
        panel.Children.Add(Label(T("planHint")));
        var days = new List<Func<Day>>();
        var host = new StackPanel(); panel.Children.Add(host);
        void AddDay(Day? d) => Removable(host, days, box =>
        {
            var day = Input(RowIn(box), "day", d?.Name, 280);
            var exercises = new List<Func<Target>>();
            var items = new StackPanel(); box.Children.Add(items);
            void Add(Target? t) => Removable(items, exercises, group =>
            {
                var r = RowIn(group); var exercise = Exercise(r, t?.Name);
                var count = Input(r, "count", t?.Count ?? 3, 65);
                var min = Input(r, "min", t?.Min, 79); var max = Input(r, "max", t?.Max, 79);
                var kg = Input(r, "kg", t?.Kg, 94); var sec = Input(r, "sec", t?.Seconds, 84); var km = Input(r, "km", t?.Km, 100);
                return () =>
                {
                    var id = exercise(); var sets = Integer(count, 100, true)!.Value;
                    var lo = Integer(min); var hi = Integer(max) ?? lo; lo ??= hi;
                    Require(!(hi < lo), "range");
                    var target = new Target(id, sets, lo, hi, Number(kg, true), Number(sec), Number(km));
                    Require(lo != null || target.Seconds != null || target.Km != null, "missing");
                    return target;
                };
            });
            if (d == null) Add(null); else foreach (var t in d.Items) Add(t);
            box.Children.Add(Row(Btn("addEx", () => Add(null), true)));
            return () => { Require(exercises.Count > 0, "empty"); return new Day(Required(day), exercises.Select(f => f()).ToList()); };
        });
        if (old == null) AddDay(null); else foreach (var d in old.Days) AddDay(d);
        panel.Children.Add(Row(Btn("addDay", () => AddDay(null), true)));
        return () =>
        {
            Require(days.Count > 0, "empty");
            var plan = new Plan(Required(name), days.Select(f => f()).ToList());
            return () =>
            {
                Remember(plan.Days.SelectMany(d => d.Items).Select(e => e.Name));
                if (i < 0) P.Plans.Add(plan); else P.Plans[i] = plan;
            };
        };
    });
    static WrapPanel RowIn(Panel panel) { var r = Row(); panel.Children.Add(r); return r; }
}
