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
        disk.Save(d);
        d.Dark = d.English = true;
        p.History.Add(new("A", DateTime.Today, 1, 5, "", [new("@run", null, null, 60, 1)]));
        p.Measures.Add(new(DateTime.Today, 70, null, null, null, ""));
        p.Measures.Add(new(DateTime.Today.AddDays(-1), 71, null, null, null, ""));
        disk.Save(d);
        var loaded = disk.Load();
        Check(loaded.English && loaded.Dark && loaded.People[0].History.Single().Sets.Single().Km == 1 &&
            loaded.People[1].History.Count == 0 && disk.Load(true).People[0].History.Count == 0);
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
            foreach (var key in new[] { "profiles", "plans", "history", "body", "settings" })
            {
                w.Go(key);
                w.Measure(new Size(1080, 740)); w.Arrange(new Rect(0, 0, 1080, 740)); w.UpdateLayout();
            }
            Check(w.Number(new TextBox { Text = "2,5" }) == 2.5);
            w.from = DateTime.Today;
            Check(w.Within(DateTime.Today) && !w.Within(DateTime.Today.AddDays(-1)));
        }
        w.Close();
    }
}
