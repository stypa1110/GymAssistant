using System.Diagnostics;
#if WINDOWS
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Windows.Forms;
#endif

namespace GymAssistant;

internal sealed class AppWindow(string folder, string url, bool silent, bool browser)
{
#if WINDOWS
    private volatile Form? window;
    private static bool Polish => System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="pl";
    private void Trace(string message)
    {
        try { File.AppendAllText(Path.Combine(folder,"startup.log"), $"{DateTime.Now:s} {message}\n"); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
    }

    private void Run(IHostApplicationLifetime lifetime)
    {
        try
        {
            System.Windows.Forms.Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
            System.Windows.Forms.Application.EnableVisualStyles();
            using var form = new Form {
                Text="GymAssistant", StartPosition=FormStartPosition.CenterScreen,
                Width=Math.Min(1280,Screen.PrimaryScreen!.WorkingArea.Width),
                Height=Math.Min(860,Screen.PrimaryScreen.WorkingArea.Height),
                MinimumSize=new System.Drawing.Size(440,440)
            };
            using var view = new WebView2 { Dock=DockStyle.Fill };
            form.Controls.Add(view);
            var closing=false;
            var checking=false;
            form.FormClosing+=async (_,e)=>{
                if (closing || lifetime.ApplicationStopping.IsCancellationRequested || view.CoreWebView2==null) return;
                e.Cancel=true;
                if(checking)return;
                checking=true;
                try
                {
                    var dirty=await view.CoreWebView2.ExecuteScriptAsync("Boolean(window.gymDirty?.())");
                    if (dirty=="true" && MessageBox.Show(form,Polish?"Porzucić niezapisane zmiany?":"Discard unsaved changes?",
                        "GymAssistant",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes) return;
                }
                catch (Exception ex) { Trace(ex.Message); }
                finally { checking=false; }
                closing=true;
                if(!form.IsDisposed)form.BeginInvoke(new Action(form.Close));
            };
            form.Shown+=async (_,_)=>{
                window=form;
                try
                {
                    Trace("Initializing WebView2");
                    var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(folder,"WebView2"));
                    if(form.IsDisposed)return;
                    await view.EnsureCoreWebView2Async(env);
                    var core=view.CoreWebView2;
                    core.Settings.IsStatusBarEnabled=false;
                    core.Settings.AreDevToolsEnabled=false;
                    core.Settings.AreDefaultContextMenusEnabled=false;
                    core.NavigationStarting+=(_,args)=>args.Cancel=!args.Uri.StartsWith(url+"/",StringComparison.Ordinal);
                    core.NewWindowRequested+=(_,args)=>args.Handled=true;
                    core.NavigationCompleted+=(_,args)=>Trace("Navigation "+args.WebErrorStatus);
                    core.WebMessageReceived+=(_,args)=>{
                        if(args.WebMessageAsJson=="\"ready\"")Trace("Interface ready");
                    };
                    core.Navigate(url+"/");
                }
                catch(Exception ex)
                {
                    if(form.IsDisposed)return;
                    Trace(ex.ToString());
                    MessageBox.Show(form,(Polish?"Nie udało się uruchomić WebView2.":"Could not start WebView2.")+"\n"+ex.Message,
                        "GymAssistant",MessageBoxButtons.OK,MessageBoxIcon.Error);
                    closing=true;
                    form.Close();
                }
            };
            using var stop=lifetime.ApplicationStopping.Register(()=>{
                if(form.IsHandleCreated && !form.IsDisposed)form.BeginInvoke(new Action(form.Close));
            });
            System.Windows.Forms.Application.Run(form);
        }
        catch(Exception ex) { Trace(ex.ToString()); MessageBox.Show(ex.Message,"GymAssistant"); }
        finally {window=null;lifetime.StopApplication();}
    }
#endif

    public void Show(bool forceBrowser=false)
    {
        if(silent)return;
#if WINDOWS
        if(!browser&&!forceBrowser)
        {
            var form=window;
            if(form!=null && form.IsHandleCreated && !form.IsDisposed)
                form.BeginInvoke(new Action(()=>{
                    if(form.WindowState==FormWindowState.Minimized)form.WindowState=FormWindowState.Normal;
                    form.Activate();
                }));
            return;
        }
#endif
        Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
    }

    public void Start(IHostApplicationLifetime lifetime)
    {
        if(silent)return;
#if WINDOWS
        if(!browser)
        {
            var thread=new Thread(()=>Run(lifetime));
            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
            return;
        }
#endif
        Show(true);
    }
}
