using System.IO;
using System.Text.Json;

namespace GymAssistant;

public record Muscle(string Id, string Name);
public record Exercise(string Name, bool Timed)
{
    public List<string> MuscleIds { get; init; } = [];
}
public record Person(string Name, int? Age, double? Height, double? Weight)
{
    public Dictionary<DayOfWeek, Guid> Week { get; init; } = [];
    public DateOnly? BirthDate { get; init; }
    public Dictionary<DateOnly, Dictionary<DayOfWeek, Guid>> Weeks { get; init; } = [];
    public List<Plan> Plans { get; init; } = [];
    public List<Session> History { get; init; } = [];
    public List<Measure> Measures { get; init; } = [];
    public bool CatalogEnriched { get; set; }
    public List<Muscle>? Muscles { get; init; }
    public List<Exercise>? Exercises { get; set; }
    public List<string> Custom { get; init; } = [];
}
public record Plan(string Name, List<Day> Days)
{
    public DateOnly? StartsOn { get; init; }
    public Dictionary<DateOnly, Day> Versions { get; init; } = [];
    public Guid Id { get; init; } = Guid.NewGuid();
}
public record Day(string Name, List<Target> Items);
public record Target(string Name, int Count, int? Min, int? Max, double? Kg, double? Seconds, double? Km);
public record Effort(string Name, int? Reps, double? Kg, double? Seconds, double? Km)
{
    public int? TargetIndex { get; init; }
    public int? SetIndex { get; init; }
    public List<string>? MuscleIds { get; init; }
}
public record Session(string Name, DateTime Start, int Minutes, int Rating, string Notes, List<Effort> Sets)
{
    public List<Target>? Targets { get; init; }
}
public record Measure(DateTime Date, double? Kg, double? Waist, double? Hips, double? Arm, string Notes, double? Thigh = null, double? Chest = null);
public class Data
{
    public int Version { get; set; } = 2;
    public string Language { get; set; } = "auto";
    public string Theme { get; set; } = "auto";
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
        var result = Parse(File.ReadAllText(path), out var legacy);
        if (legacy && !backup)
        {
            Snapshot();
            Save(result);
        }
        return result;
    }
    public void Snapshot()
    {
        if (File.Exists(FileName)) File.Copy(FileName, FileName + ".original." + DateTime.UtcNow.Ticks);
    }
    public static Data Parse(string json, out bool legacy)
    {
        using var doc = JsonDocument.Parse(json);
        var version = doc.RootElement.GetProperty("Version").GetInt32();
        legacy = version == 1;
        if (version is not (1 or 2)) throw new InvalidDataException();
        doc.RootElement.GetProperty("People");
        var data = JsonSerializer.Deserialize<Data>(json)!;
        data.Version = 2;
        if (legacy)
        {
            if (data.English) data.Language = "en";
            if (data.Dark) data.Theme = "dark";
        }
        if (data.Language is not ("auto" or "pl" or "en") || data.Theme is not ("auto" or "dark" or "light")
            || data.People.Select(p => p.Name.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() != data.People.Count)
            throw new InvalidDataException();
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
            if (p.Exercises != null && (p.Exercises.Any(x => string.IsNullOrWhiteSpace(x.Name?.TrimStart('~')))
                || p.Exercises.Select(x => x.Name.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() != p.Exercises.Count))
                throw new InvalidDataException();
            var muscles = p.Muscles ?? [];
            var ids = muscles.Select(m => m.Id).ToHashSet();
            if (ids.Count != muscles.Count || muscles.Any(m => string.IsNullOrWhiteSpace(m.Id)
                || string.IsNullOrWhiteSpace(m.Name?.TrimStart('~')))
                || muscles.Select(m => m.Name.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() != muscles.Count
                || (p.Exercises ?? []).Any(x => x.MuscleIds.Distinct().Count() != x.MuscleIds.Count
                    || x.MuscleIds.Any(id => !ids.Contains(id))))
                throw new InvalidDataException();
            Validate(p);
        }
        return data;
    }
    static void Validate(Person p)
    {
        static bool Invalid(double? n, double max = 1000000) => n is <= 0 || n > max;
        var today = DateOnly.FromDateTime(DateTime.Today);
        if (p.BirthDate > today || p.BirthDate <= today.AddYears(-131)
            || p.Weeks.Keys.Any(d => d == default)
            || p.Plans.Any(plan => plan.StartsOn < new DateOnly(1000,1,1) || plan.Versions.Any(v => v.Key == default || string.IsNullOrWhiteSpace(v.Value.Name)
                || v.Value.Items.Count == 0 || v.Value.Items.Any(i => string.IsNullOrWhiteSpace(i.Name) || i.Count is < 1 or > 100)))
            || Invalid(p.Age,130) || Invalid(p.Height,300) || Invalid(p.Weight,1000)
            || p.Plans.Select(x=>x.Id).Distinct().Count()!=p.Plans.Count
            || p.Plans.Select(x=>x.Name.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count()!=p.Plans.Count
            || p.Weeks.Values.Append(p.Week).SelectMany(w=>w).Any(x=>!Enum.IsDefined(x.Key) || !p.Plans.Any(a=>a.Id==x.Value))
            || p.Plans.SelectMany(x=>x.Versions.Values.Append(x.Days[0])).SelectMany(d=>d.Items).Any(x=>Invalid(x.Min,100000) || Invalid(x.Max,100000)
                || Invalid(x.Seconds) || Invalid(x.Km) || x.Kg < 0 || x.Min > x.Max
                || (x.Min==null && x.Max==null && x.Seconds==null && x.Km==null))
            || p.History.Any(s=>s.Start==default || s.Rating is <1 or >10 || s.Minutes is <1 or >1440
                || (s.Targets is { } targets && (targets.Any(t=>string.IsNullOrWhiteSpace(t.Name) || t.Count is <1 or >100)
                    || s.Sets.Select(e=>(e.TargetIndex,e.SetIndex)).Distinct().Count()!=s.Sets.Count
                    || s.Sets.Any(e=>e.TargetIndex is not int j || j<0 || j>=targets.Count
                        || e.SetIndex is not int k || k<0 || k>=targets[j].Count || e.Name!=targets[j].Name
                        || (targets[j].Seconds!=null ? e.Seconds==null || e.Reps!=null : e.Reps==null || e.Seconds!=null))))
                || s.Sets.Any(x=>Invalid(x.Reps,100000) || Invalid(x.Seconds) || Invalid(x.Km)
                || x.Kg is <0 or >1000000 || (x.Reps==null && x.Seconds==null && x.Km==null)))
            || p.Measures.Any(x=>x.Date==default || Invalid(x.Kg,1000) || Invalid(x.Waist)
                || Invalid(x.Hips) || Invalid(x.Arm) || Invalid(x.Thigh) || Invalid(x.Chest)
                || (x.Kg??x.Waist??x.Hips??x.Arm??x.Thigh??x.Chest)==null))
            throw new InvalidDataException();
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
