using GymAssistant;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Reflection;
using System.Text.Json;

var folder = Environment.GetEnvironmentVariable("GYM_HOME") ?? Path.Combine(
    OperatingSystem.IsMacOS() ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Library","Application Support")
    : Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"GymAssistant");
var language = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "pl" ? "pl" : "en";
Directory.CreateDirectory(folder);
var link = Path.Combine(folder,"instance.txt");
FileStream lease;
try { lease = File.Open(link+".lock",FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None); }
catch (IOException)
{
    for(int i=0;i<60;i++)
    {
        Thread.Sleep(150);
        try {
            var url = File.ReadAllText(link);
            if(Uri.TryCreate(url,UriKind.Absolute,out var uri) && uri.Host=="127.0.0.1" && uri.Scheme=="http" && uri.UserInfo=="" && uri.PathAndQuery=="/")
            {
                using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(1) };
                if(await client.GetStringAsync(url+"/ping")=="GymAssistant"){
                    if (args.Contains("--silent")) return;
                    client.DefaultRequestHeaders.Add("X-Gym","1");
                    using var response=await client.PostAsync(url+"/api/activate"+(args.Contains("--browser")?"?browser=1":""),null);
                    if(!response.IsSuccessStatusCode)continue;
                    return;
                }
            }
        } catch(Exception e) when(e is IOException or HttpRequestException or TaskCanceledException) {}
    }
    return;
}
using var instance = lease;
var store = new Store(folder);
Data? data = null;
try { data = store.Load(); } catch(Exception){ /* Offer recovery before allowing writes. */ }
var builder = WebApplication.CreateBuilder(new WebApplicationOptions{ContentRootPath=AppContext.BaseDirectory,Args=[]});
builder.Logging.ClearProviders();
builder.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,0));
builder.Services.ConfigureHttpJsonOptions(o=>o.SerializerOptions.PropertyNamingPolicy=null);
var app = builder.Build();
var gate = new object();
string address = "";
var revision = Guid.NewGuid().ToString();
app.Use(async (ctx,next)=>{
    var r=ctx.Request;
    ctx.Response.Headers["Cache-Control"]="no-store";
    ctx.Response.Headers["X-Content-Type-Options"]="nosniff";
    ctx.Response.Headers["Content-Security-Policy"]="default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
    if("http://"+r.Host.Value!=address || (r.Headers.Origin.Count>0 && r.Headers.Origin!=address)
        || (r.Path.StartsWithSegments("/api") && (r.Headers["X-Gym"]!="1"
        || r.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site")))
    { ctx.Response.StatusCode=403;return; }
    await next();
});
IResult State()=>Results.Json(new {data,revision,language,folder});
AppWindow? window=null;
app.MapPost("/api/activate",(HttpRequest request)=>{window?.Show(request.Query["browser"]=="1");return Results.Ok();});
app.MapGet("/ping",()=>"GymAssistant");
app.MapGet("/api/state",()=>{ lock(gate) return State(); });
app.MapPost("/api/quit",()=>{
    app.Lifetime.StopApplication();
    return Results.Ok();
});
app.MapPut("/api/{action}",async (HttpRequest req,string action)=>{
    if(action is not ("state" or "catalog" or "import" or "restore"))return Results.NotFound();
    var body=await new StreamReader(req.Body).ReadToEndAsync();
    lock(gate)
    {
        if(req.Headers.IfMatch!=revision || (data==null && action is ("state" or "catalog")))return Results.Conflict();
        try {
            var next=action=="restore"?store.Load(true):Store.Parse(body,out _);
            if(action!="state")store.Snapshot();
            store.Save(next,action=="restore" || data==null);
            data=next;
            revision=Guid.NewGuid().ToString();
            return State();
        }
        catch(Exception e) when(e is IOException or UnauthorizedAccessException && e is not InvalidDataException)
        {return Results.StatusCode(507);}
        catch(Exception){return Results.BadRequest();}
    }
});
var assembly=Assembly.GetExecutingAssembly();
app.MapGet("/{**path}",(string? path)=>{
    var file=Path.GetFileName(path??"");
    if(file=="")file="index.html";
    var type=Path.GetExtension(file) switch {".html"=>"text/html; charset=utf-8",".css"=>"text/css",".js"=>"text/javascript",_=>null};
    return type!=null && assembly.GetManifestResourceStream(file) is Stream s ? Results.Stream(s,type) : Results.NotFound();
});
await app.StartAsync();
address=app.Urls.Single();
var desktop=new AppWindow(folder,address,args.Contains("--silent"),args.Contains("--browser"));
window=desktop;
File.WriteAllText(link,address);
desktop.Start(app.Lifetime);
await app.WaitForShutdownAsync();
