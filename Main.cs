global using System.Windows;
global using System.Windows.Controls;
global using System.Windows.Media;
global using System.Globalization;
using System.IO;
using System.Reflection;

namespace GymAssistant;

partial class MainWindow : Window
{
    static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GymAssistant");
    readonly Store store = new(Folder);
    Data data = new();
    Person? current;
    Person P => current!;
    string page = "profiles";
    StackPanel content = new();
    static readonly Dictionary<string, string[]> words = ReadWords();
    static Dictionary<string, string[]> ReadWords()
    {
        using var r = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("GymAssistant.Strings.tsv")!);
        return r.ReadToEnd().Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(l => l.TrimEnd().Split('\t')).ToDictionary(a => a[0]);
    }
    string T(string key) => words[key][data.English ? 2 : 1];
    static readonly string[] defaults = ["squat", "bench", "dead", "row", "curl", "press", "pull", "push", "plank", "run", "bike", "walk"];
    string Display(string name) => name.StartsWith('@') && defaults.Contains(name[1..]) ? T(name[1..]) : name.StartsWith('~') ? name[1..] : name;
    SolidColorBrush ColorOf(string light, string dark) => new((Color)ColorConverter.ConvertFromString(data.Dark ? dark : light));
    Brush Accent => ColorOf("#1656BE", "#225BC4");
    Brush Ink => ColorOf("#162239", "#F2F5FF");
    Brush Surface => ColorOf("#FFFFFF", "#232D40");
    Brush Ground => ColorOf("#F2F5FB", "#151D2C");

    [STAThread]
    public static void Main(string[] args)
    {
        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        if (args.Contains("--self-test")) { SelfTest(); return; }
        using var guard = new Mutex(true, @"Local\GymAssistantDesktop", out bool first);
        if (!first) return;
        var main = new MainWindow();
        try { main.data = main.store.Load(); }
        catch
        {
            main.data.English = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName != "pl";
            if (!main.Ask(main.T("read"))) return;
            try { main.data = main.store.Load(true); main.store.Save(main.data, true); }
            catch { main.Ask(main.T("fail") + "\n" + Folder, false); return; }
        }
        app.MainWindow = main;
        app.ShutdownMode = ShutdownMode.OnMainWindowClose;
        main.Draw();
        app.Run(main);
    }
    public MainWindow()
    {
        Title = "GymAssistant"; Width = 1180; Height = 810; MinWidth = 900; MinHeight = 570;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        FontFamily = new FontFamily("Segoe UI Variable, Segoe UI"); FontSize = 14;
    }
    TextBlock Label(string s, int size = 14, bool bold = false) => new()
    {
        Text = s,
        FontSize = size,
        Foreground = Ink,
        FontWeight = bold ? FontWeights.SemiBold : FontWeights.Normal,
        Margin = new(5, 5, 5, 6),
        TextWrapping = TextWrapping.Wrap,
        VerticalAlignment = VerticalAlignment.Center
    };
    Button ButtonFor(string s, Action click, bool primary = false)
    {
        var b = new Button { Content = s, Padding = new(14, 8, 14, 8), Margin = new(4), MinHeight = 36, Cursor = System.Windows.Input.Cursors.Hand };
        if (primary) { b.Background = Accent; b.Foreground = Brushes.White; }
        b.Click += (_, _) => click();
        return b;
    }
    Button Btn(string k, Action click, bool primary = false) => ButtonFor(T(k), click, primary);
    static WrapPanel Row(params UIElement[] elements)
    {
        var panel = new WrapPanel();
        foreach (var e in elements) panel.Children.Add(e);
        return panel;
    }
    StackPanel Card(Panel parent, params UIElement[] elements)
    {
        var panel = new StackPanel();
        parent.Children.Add(new Border
        {
            Background = Surface,
            CornerRadius = new(13),
            Padding = new(15),
            Margin = new(3, 5, 3, 8),
            BorderBrush = ColorOf("#DFE6F1", "#35425A"),
            BorderThickness = new(1),
            Child = panel
        });
        foreach (var e in elements) panel.Children.Add(e);
        return panel;
    }
    static ScrollViewer Scroll(UIElement inner) => new() { Content = inner, VerticalScrollBarVisibility = ScrollBarVisibility.Auto };
    Window Popup(string title, double width) => new()
    {
        Title = title,
        Width = Math.Min(width, SystemParameters.WorkArea.Width - 24),
        MaxHeight = SystemParameters.WorkArea.Height - 30,
        SizeToContent = SizeToContent.Height,
        Background = Ground,
        Foreground = Ink,
        FontFamily = FontFamily,
        FontSize = 14,
        WindowStartupLocation = WindowStartupLocation.CenterScreen
    };
    bool Ask(string text, bool confirm = true)
    {
        var w = Popup("GymAssistant", 460);
        if (Application.Current.Windows.OfType<Window>().FirstOrDefault(x => x.IsActive && x != w) is Window owner) w.Owner = owner;
        var buttons = Row(Btn(confirm ? "yes" : "ok", () => w.DialogResult = true, true));
        if (confirm) buttons.Children.Add(Btn("cancel", w.Close));
        w.Content = new StackPanel { Margin = new(22), Children = { Label(text, 16, true), buttons } };
        return w.ShowDialog() == true;
    }
    bool Commit(Action change)
    {
        int index = current == null ? -1 : data.People.IndexOf(current);
        var original = data;
        data = Store.Clone(original);
        current = index < 0 ? null : data.People[index];
        try { change(); store.Save(data); }
        catch { data = original; current = index < 0 ? null : data.People[index]; Ask(T("write"), false); return false; }
        Draw(); return true;
    }
    void Delete(string name, Action action)
    {
        if (Ask(name + "\n" + T("confirm"))) Commit(action);
    }
    void Go(string key) { page = key; from = to = null; Draw(); }
    void Draw()
    {
        CultureInfo.CurrentUICulture = CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo(data.English ? "en-GB" : "pl-PL");
#pragma warning disable WPF0001 // Native WPF Fluent theme switch on .NET 11
        Application.Current.ThemeMode = data.Dark ? ThemeMode.Dark : ThemeMode.Light;
#pragma warning restore WPF0001
        Background = Ground; Foreground = Ink;
        var root = new DockPanel();
        var nav = new StackPanel { Margin = new(14, 23, 14, 15) };
        var side = new Border { Width = 244, Background = Surface, Child = nav };
        DockPanel.SetDock(side, Dock.Left); root.Children.Add(side);
        nav.Children.Add(Label("GymAssistant", 24, true));
        var who = Label(current?.Name ?? T("choose"), 14); who.Margin = new(6, 14, 5, 28); nav.Children.Add(who);
        foreach (var (key, icon) in new[] { ("profiles", "\uE77B"), ("plans", "\uE8FD"), ("schedule", "\uE787"), ("diary", "\uE8A5"), ("history", "\uE81C"), ("body", "\uE9D2"), ("settings", "\uE713") })
        {
            if (current == null && key != "profiles" && key != "settings") continue;
            var b = Btn(key, () => Go(key), page == key);
            b.Content = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                Children ={
                new TextBlock{FontFamily=new("Segoe MDL2 Assets"),Text=icon,VerticalAlignment=VerticalAlignment.Center,Margin=new(0,0,10,0)},new TextBlock{Text=T(key)}}
            };
            b.HorizontalAlignment = HorizontalAlignment.Stretch; b.HorizontalContentAlignment = HorizontalAlignment.Left;
            nav.Children.Add(b);
        }
        content = new() { Margin = new(26, 19, 26, 30) };
        root.Children.Add(Scroll(content)); Content = root;
        content.Children.Add(Label(T(page), 30, true));
        switch (page)
        {
            case "profiles":
                content.Children.Add(Label(T("choose")));
                content.Children.Add(Row(Btn("newPerson", () => Profile(-1), true)));
                foreach (var (i, p) in data.People.Index())
                    Card(content, Row(ButtonFor(p.Name, () => { current = p; selected = DateTime.Today; Go(p.Plans.Count == 0 ? "plans" : "diary"); }, true),
                        Btn("edit", () => Profile(i)), Btn("delete", () => Delete(p.Name, () =>
                        {
                            if (current == data.People[i]) current = null; data.People.RemoveAt(i);
                        }))),
                        Label($"{T("plans")}  {p.Plans.Count}     ·     {T("total")}  {p.History.Count}"));
                break;
            case "settings":
                Card(content, Label(T("language"), 18, true), Row(Btn("other", () => Commit(() => data.English = !data.English))));
                Card(content, Label(T("theme"), 18, true), Row(Btn(data.Dark ? "light" : "switch", () => Commit(() => data.Dark = !data.Dark))));
                Card(content, Label(T("storage"), 18, true), new TextBox { Text = Folder, IsReadOnly = true }, Label("gym.json   ·   gym.json.bak"));
                break;
            case "plans": Plans(); break;
            case "schedule": Schedule(); break;
            case "diary": Diary(); break;
            default: Journal(); break;
        }
    }
}


