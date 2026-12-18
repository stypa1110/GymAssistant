using System.IO;
using System.Text.Json;

namespace GymAssistant;

partial class MainWindow
{
    static void Check(bool ok)
    {
        if (!ok) throw new InvalidOperationException("Self-test failed");
    }
    public static void SelfTest()
    {
        var path = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString());
        var disk = new Store(path);
        var d = disk.Load();
        Check(d.People.Count == 0);
        var p = new Person("A", null, null, null);
        d.People.Add(p); d.People.Add(new("B", null, null, null));
        p.Plans.Add(new("A", [new("B", [new("@run", 1, null, null, null, 60, 1)])]));
        foreach (var title in new[] { "B", "C" })
            p.Plans.Add(new(title, [new(title, [new("@bench", 3, 10, 10, null, null, null)])]));
        p.Week[DayOfWeek.Monday] = p.Plans[0].Id;
        p.Week[DayOfWeek.Wednesday] = p.Plans[1].Id;
        p.Week[DayOfWeek.Friday] = p.Plans[2].Id;
        d.People[1].Plans.Add(new("Legacy", [p.Plans[0].Days[0], p.Plans[1].Days[0]]));
        disk.Save(d);
        d.Dark = d.English = true;
        p.History.Add(new("A", DateTime.Today, 1, 5, "", [new("@run", null, null, 60, 1)]));
        p.Measures.Add(new(DateTime.Today, 70, null, null, null, ""));
        p.Measures.Add(new(DateTime.Today.AddDays(-1), 71, null, null, null, ""));
        disk.Save(d);
        var loaded = disk.Load();
        Check(loaded.English && loaded.Dark && loaded.People[0].History.Single().Sets.Single().Km == 1 &&
            loaded.People[1].History.Count == 0 && disk.Load(true).People[0].History.Count == 0);
        var monday = new DateTime(2026, 12, 14);
        var person = loaded.People[0];
        Check(person.Scheduled(monday)?.Name == "A" && person.Scheduled(monday.AddDays(1)) == null);
        Check(person.Scheduled(monday.AddDays(9))?.Name == "B" && person.Scheduled(monday.AddDays(18))?.Name == "C");
        Check(loaded.People[1].Scheduled(monday) == null && loaded.People[1].Plans.Count == 2);
        var copy = Store.Clone(person);
        copy.Plans[0] = copy.Plans[0] with { Name = "Renamed" };
        Check(copy.Scheduled(monday)?.Name == "Renamed");
        copy.RemovePlan(0);
        Check(copy.Scheduled(monday) == null && copy.History.Single().Name == "A");
        var file = Path.Combine(path, "gym.json");
        foreach (var bad in new[] { "", "{" })
        {
            File.WriteAllText(file, bad);
            try { disk.Load(); Check(false); } catch (JsonException) { }
            disk.Save(disk.Load(true), true);
            Check(disk.Load().People.Count == 2);
        }
        Directory.Delete(path, true);
        var w = new MainWindow { data = loaded, current = loaded.People[0] };
        foreach (bool english in new[] { true, false })
        {
            loaded.English = loaded.Dark = english;
            Check(w.Display("@run") == (english ? "Running" : "Bieg"));
            foreach (var key in new[] { "profiles", "plans", "schedule", "diary", "history", "body", "settings" })
            {
                w.Go(key);
                w.Measure(new Size(1080, 740)); w.Arrange(new Rect(0, 0, 1080, 740)); w.UpdateLayout();
            }
            Check(w.Number(new TextBox { Text = "2,5" }) == 2.5);
            var box = new StackPanel();
            var read = w.ExerciseLog(box, null, new Target("@bench", 3, 10, 10, 75, null, null));
            var options = (WrapPanel)box.Children[1];
            var common = (CheckBox)options.Children[0];
            static TextBox FieldAt(Panel parent, int index) =>
                (TextBox)((StackPanel)parent.Children[index]).Children[1];
            var lines = (StackPanel)box.Children[2];
            Check(lines.Children.Count == 3 && read().Count == 0);
            var first = (Panel)lines.Children[0];
            var second = (Panel)lines.Children[1];
            FieldAt(first, 1).Text = "10";
            FieldAt(second, 1).Text = "8";
            FieldAt(first, 2).Text = "40";
            FieldAt(second, 2).Text = "35";
            Check(read().Select(e => e.Kg).SequenceEqual(new double?[] { 40, 35 }));
            common.IsChecked = true;
            FieldAt(options, 1).Text = "42,5";
            var saved = Store.Clone(read());
            Check(saved.Count == 2 && saved.All(e => e.Kg == 42.5) && saved[1].Reps == 8);
            Check(w.ExerciseLog(new StackPanel(), saved, null)().SequenceEqual(saved));
            common.IsChecked = false;
            Check(read()[1].Kg == 35);
            w.from = DateTime.Today;
            Check(w.Within(DateTime.Today) && !w.Within(DateTime.Today.AddDays(-1)));
        }
        w.Close();
    }
}
