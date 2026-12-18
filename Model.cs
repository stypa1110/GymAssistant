using System.IO;
using System.Text.Json;

namespace GymAssistant;

public record Person(string Name, int? Age, double? Height, double? Weight)
{
    public Dictionary<DayOfWeek, Guid> Week { get; init; } = [];
    public Plan? Scheduled(DateTime date) =>
        Week.TryGetValue(date.DayOfWeek, out var id) ? Plans.Find(plan => plan.Id == id) : null;

    public void RemovePlan(int index)
    {
        foreach (var day in Week.Where(pair => pair.Value == Plans[index].Id).Select(pair => pair.Key).ToList())
            Week.Remove(day);
        Plans.RemoveAt(index);
    }
    public List<Plan> Plans { get; init; } = [];
    public List<Session> History { get; init; } = [];
    public List<Measure> Measures { get; init; } = [];
    public List<string> Custom { get; init; } = [];
}
public record Plan(string Name, List<Day> Days)
{
    public Guid Id { get; init; } = Guid.NewGuid();
}
public record Day(string Name, List<Target> Items);
public record Target(string Name, int Count, int? Min, int? Max, double? Kg, double? Seconds, double? Km);
public record Effort(string Name, int? Reps, double? Kg, double? Seconds, double? Km);
public record Session(string Name, DateTime Start, int Minutes, int Rating, string Notes, List<Effort> Sets);
public record Measure(DateTime Date, double? Kg, double? Waist, double? Hips, double? Arm, string Notes);
public class Data
{
    public int Version { get; set; } = 1;
    public bool English { get; set; }
    public bool Dark { get; set; }
    public List<Person> People { get; set; } = [];
}
public class Store(string folder)
{
    string FileName => Path.Combine(folder, "gym.json");
    public string Backup => FileName + ".bak";
    public static T Clone<T>(T value) => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(value))!;
    public Data Load(bool backup = false)
    {
        Directory.CreateDirectory(folder);
        string path = backup ? Backup : FileName;
        if (!backup && !File.Exists(path) && !File.Exists(Backup)) return new();
        string json = File.ReadAllText(path);
        using var doc = JsonDocument.Parse(json);
        if (doc.RootElement.GetProperty("Version").GetInt32() != 1) throw new InvalidDataException();
        doc.RootElement.GetProperty("People");
        var data = JsonSerializer.Deserialize<Data>(json)!;
        foreach (var p in data.People)
        {
            if (p.Week == null || string.IsNullOrWhiteSpace(p.Name) || p.Custom.Any(string.IsNullOrWhiteSpace)
                || p.Plans.Any(a => string.IsNullOrWhiteSpace(a.Name) || a.Days.Count == 0 ||
                a.Days.Any(d => string.IsNullOrWhiteSpace(d.Name) || d.Items.Count == 0 ||
                d.Items.Any(i => string.IsNullOrWhiteSpace(i.Name) || i.Count is < 1 or > 100)))
                || p.History.Any(s => string.IsNullOrWhiteSpace(s.Name) || s.Sets.Count == 0 ||
                s.Sets.Any(e => string.IsNullOrWhiteSpace(e.Name))) || p.Measures.Any(m => m == null))
                throw new InvalidDataException();
            // Split legacy multi-day plans once. The original ID stays with the first day.
            var expanded = new List<Plan>();
            foreach (var plan in p.Plans)
            {
                if (plan.Days.Count == 1) expanded.Add(plan);
                else foreach (var (i, day) in plan.Days.Index())
                    expanded.Add(new Plan(plan.Name + " / " + day.Name, [day])
                    { Id = i == 0 ? plan.Id : Guid.NewGuid() });
            }
            p.Plans.Clear();
            p.Plans.AddRange(expanded);
        }
        return data;
    }
    public void Save(Data data, bool recovery = false)
    {
        Directory.CreateDirectory(folder);
        var tmp = FileName + ".tmp";
        using (var stream = File.Create(tmp))
        {
            JsonSerializer.Serialize(stream, data);
            stream.Flush(true);
        }
        if (File.Exists(FileName)) File.Replace(tmp, FileName, recovery ? FileName + ".bad." + DateTime.UtcNow.Ticks : Backup);
        else File.Move(tmp, FileName);
        if (!File.Exists(Backup)) try { File.Copy(FileName, Backup); } catch (IOException) { } catch (UnauthorizedAccessException) { }
    }
}
