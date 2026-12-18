using System.Windows.Controls.Primitives;

namespace GymAssistant;

partial class MainWindow
{
    DateTime selected = DateTime.Today;
    static readonly DayOfWeek[] Weekdays = [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday,
        DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday];

    static string DayName(DayOfWeek day) => CultureInfo.CurrentCulture.TextInfo.ToTitleCase(
        CultureInfo.CurrentCulture.DateTimeFormat.GetDayName(day));

    void Schedule()
    {
        content.Children.Add(Label(T("weekly")));
        if (P.Plans.Count == 0)
        {
            Card(content, Label(T("noPlans")), Row(Btn("plans", () => Go("plans"), true)));
            return;
        }
        content.Children.Add(Row(Btn("editWeek", EditWeek, true), Btn("diary", () => Go("diary"))));
        var week = Card(content);
        foreach (var day in Weekdays)
        {
            var name = Label(DayName(day), 16, true);
            name.Width = 165;
            var plan = P.Plans.Find(p => p.Id == P.Week.GetValueOrDefault(day));
            var value = Label(plan?.Name ?? T("rest"), 16, plan != null);
            if (plan == null) value.Opacity = 0.65;
            week.Children.Add(Row(name, value));
            if (day != DayOfWeek.Sunday) week.Children.Add(new Separator { Margin = new(4, 6, 4, 6) });
        }
    }

    void EditWeek() => Form("schedule", panel =>
    {
        panel.Children.Add(Label(T("weekly")));
        var choices = new Dictionary<DayOfWeek, ComboBox>();
        var week = Card(panel);
        foreach (var day in Weekdays)
        {
            var label = Label(DayName(day), 16, true);
            label.Width = 180;
            var choice = new ComboBox { Width = 340, Margin = new(6), MinHeight = 36 };
            choice.Items.Add(T("rest"));
            foreach (var plan in P.Plans) choice.Items.Add(plan.Name);
            choice.SelectedIndex = P.Plans.FindIndex(p => p.Id == P.Week.GetValueOrDefault(day)) + 1;
            choices.Add(day, choice);
            week.Children.Add(Row(label, choice));
        }
        return () =>
        {
            var updated = choices.Where(x => x.Value.SelectedIndex > 0)
                .ToDictionary(x => x.Key, x => P.Plans[x.Value.SelectedIndex - 1].Id);
            return () =>
            {
                P.Week.Clear();
                foreach (var pair in updated) P.Week.Add(pair.Key, pair.Value);
            };
        };
    });

    void Diary()
    {
        var month = new DateTime(selected.Year, selected.Month, 1);
        void SelectDate(DateTime date) { selected = date; Draw(); }
        var previous = ButtonFor("‹", () => SelectDate(selected.AddMonths(-1)));
        var next = ButtonFor("›", () => SelectDate(selected.AddMonths(1)));
        previous.ToolTip = T("prevMonth");
        next.ToolTip = T("nextMonth");
        previous.IsEnabled = month > DateTime.MinValue;
        next.IsEnabled = month < new DateTime(9999, 12, 1);
        var title = Label(CultureInfo.CurrentCulture.TextInfo.ToTitleCase(month.ToString("MMMM yyyy")), 19, true);
        title.Width = 190;
        title.TextAlignment = TextAlignment.Center;
        var grid = new UniformGrid { Columns = 7 };
        Card(content, Row(previous, title, next, Btn("today", () => SelectDate(DateTime.Today))), grid, Label(T("legend"), 12));
        foreach (var weekday in Weekdays)
        {
            var label = Label(CultureInfo.CurrentCulture.DateTimeFormat.GetAbbreviatedDayName(weekday), 13, true);
            label.TextAlignment = TextAlignment.Center;
            grid.Children.Add(label);
        }
        var logged = P.History.Select(x => x.Start.Date).ToHashSet();
        for (int j = 0; j < Array.IndexOf(Weekdays, month.DayOfWeek); j++) grid.Children.Add(new Border());
        for (int j = 0; j < DateTime.DaysInMonth(month.Year, month.Month); j++)
        {
            var date = month.AddDays(j);
            var plan = P.Scheduled(date);
            var button = ButtonFor("", () => SelectDate(date), date == selected);
            button.HorizontalAlignment = HorizontalAlignment.Stretch;
            button.HorizontalContentAlignment = HorizontalAlignment.Stretch;
            button.Margin = new(2);
            button.Padding = new(4, 2, 4, 2);
            button.Height = 50;
            var number = new TextBlock
            {
                Text = date.Day + (logged.Contains(date) ? "  ✓" : ""),
                FontWeight = FontWeights.SemiBold,
                TextAlignment = TextAlignment.Center
            };
            var caption = new TextBlock
            {
                Text = plan?.Name ?? "–",
                FontSize = 12,
                TextAlignment = TextAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            button.Content = new StackPanel { Children = { number, caption } };
            button.ToolTip = Iso(date) + " · " + (plan?.Name ?? T("rest"));
            if (date == DateTime.Today) { button.BorderBrush = Accent; button.BorderThickness = new(2); }
            grid.Children.Add(button);
        }

        var planned = P.Scheduled(selected);
        var entries = P.History.Index().Where(x => x.Item.Start.Date == selected).OrderBy(x => x.Item.Start).ToList();
        var summary = Card(content, Label(DayName(selected.DayOfWeek) + "  ·  " + Iso(selected), 19, true));
        if (planned == null) summary.Children.Add(Label(T("rest")));
        else
        {
            summary.Children.Add(Label(T("planned") + "   " + planned.Name, 16, true));
            foreach (var item in planned.Days[0].Items)
                summary.Children.Add(Label(Display(item.Name) + "   " + Goal(item)));
        }
        var actions = RowIn(summary);
        void Log(Plan plan) => Workout(-1, plan.Name, plan.Days[0], selected);
        if (planned != null) actions.Children.Add(Btn("start", () => Log(planned), true));
        var others = P.Plans.Where(p => p.Id != planned?.Id).ToList();
        if (others.Count > 0)
        {
            var menu = new ContextMenu();
            foreach (var plan in others)
            {
                var item = new MenuItem { Header = new TextBlock { Text = plan.Name } };
                item.Click += (_, _) => Log(plan);
                menu.Items.Add(item);
            }
            var pick = Btn("another", () => menu.IsOpen = true);
            menu.PlacementTarget = pick;
            menu.Placement = PlacementMode.Bottom;
            actions.Children.Add(pick);
        }
        actions.Children.Add(Btn("free", () => Workout(dateChosen: selected)));
        if (entries.Count > 0) content.Children.Add(Label(T("logged"), 18, true));
        foreach (var (i, s) in entries) SessionCard(i, s);
    }
}
