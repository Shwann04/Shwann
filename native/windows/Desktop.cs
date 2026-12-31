using System;
using System.IO;
using System.Diagnostics;
using System.Text;
using System.Text.RegularExpressions;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("Shwann/小帅子")]
[assembly:AssemblyVersion("2.4.7.0")]
[assembly:AssemblyProduct("Shwann/小帅子 2.4.7")]
class Studio : Form {
 const string title="Shwann/小帅子  2.4.7";
 static string root=AppDomain.CurrentDomain.BaseDirectory;
 static Process server;
 static string opening,home;
 static readonly string collectSession=Guid.NewGuid().ToString("N")+Guid.NewGuid().ToString("N");
 NotifyIcon tray;
 WebView2 view;
 bool exiting=false;
 static EventWaitHandle signal;
 static bool smoke;
 static string Here(string file){return Path.Combine(root,file);}
 static void Boot(){
    var si=new ProcessStartInfo(Here(@"runtime\python.exe"),"-B -u -X utf8 manage.py start --no-browser");
    si.WorkingDirectory=root;si.UseShellExecute=false;si.CreateNoWindow=true;
    si.RedirectStandardInput=true;si.RedirectStandardOutput=true;si.RedirectStandardError=true;
    si.StandardOutputEncoding=Encoding.UTF8;si.StandardErrorEncoding=Encoding.UTF8;
    si.EnvironmentVariables["SHWANN_DESKTOP"]="1";
    si.EnvironmentVariables["SHWANN_COLLECT_SESSION"]=collectSession;
    server=Process.Start(si);
    var err=new StringBuilder();
    server.ErrorDataReceived+=(s,e)=>{if(e.Data!=null && err.Length<512)err.AppendLine(e.Data);};
    server.BeginErrorReadLine();
    var line=server.StandardOutput.ReadLine();
    var match=Regex.Match(line??"", @"(http://127\.0\.0\.1:\d+/)(?:setup#[\w-]+)?");
    if(!match.Success) throw new Exception("服务启动失败，请检查安装目录是否可写，或是否已启动。\n"+err);
    opening=match.Value;home=match.Groups[1].Value;
    System.Threading.Tasks.Task.Run(()=>{try{server.StandardOutput.ReadToEnd();}catch{}});
 }
 static void Stop(){
   if(server==null||server.HasExited)return;
   try{server.StandardInput.WriteLine("quit");server.StandardInput.Close();server.WaitForExit(10000);}catch(IOException){}
 }
 static void External(string url){Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}
 void Bring(){Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();}
 public Studio(){
   Text=title;Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);StartPosition=FormStartPosition.CenterScreen;
   var area=Screen.FromPoint(Cursor.Position).WorkingArea;
   Size=new Size(Math.Min(area.Width,1330),Math.Min(area.Height,875));MinimumSize=new Size(Math.Min(area.Width,790),Math.Min(area.Height,580));BackColor=Color.FromArgb(248,248,252);
   var m=new ContextMenuStrip();
   m.Items.Add("打开工作台",null,(s,e)=>Bring());
   m.Items.Add("用浏览器打开",null,(s,e)=>External(opening));
   m.Items.Add("网站安全中心",null,(s,e)=>External("https://shwann.neighborlyhatch10.chatgpt.site/admin"));
   m.Items.Add("云端版和其他设备下载",null,(s,e)=>External("https://shwann.neighborlyhatch10.chatgpt.site/"));
   m.Items.Add("打开安装目录",null,(s,e)=>External(root));
   m.Items.Add("退出 Shwann",null,(s,e)=>{exiting=true;Close();});
   tray=new NotifyIcon{Text=title,Icon=Icon,Visible=!smoke,ContextMenuStrip=m};
   tray.DoubleClick+=(s,e)=>Bring();
   FormClosing+=(s,e)=>{
     if(!smoke&&!exiting&&e.CloseReason==CloseReason.UserClosing&&view!=null&&view.CoreWebView2!=null){
       e.Cancel=true;Hide();tray.ShowBalloonTip(2200,"Shwann 已收至托盘","后台任务继续运行。右键托盘图标可退出。",ToolTipIcon.Info);
     }else{tray.Visible=false;tray.Dispose();}
   };
   var timer=new System.Windows.Forms.Timer{Interval=750};
   timer.Tick+=(s,e)=>{
     if(server.HasExited){timer.Stop();exiting=true;if(!smoke)MessageBox.Show("本地服务已停止，请重新打开应用。",title);Close();}
     else if(signal.WaitOne(0))Bring();
   };
   timer.Start();
   if(smoke){ShowInTaskbar=false;Opacity=0;var timeout=new System.Windows.Forms.Timer{Interval=25000};timeout.Tick+=(s,e)=>{Environment.ExitCode=5;Close();};timeout.Start();}
   Shown+=async (s,e)=>{
     try{
       view=new WebView2{Dock=DockStyle.Fill};
       Controls.Add(view);
       string cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShwannStudio","WebView",Instance());
       var env=await CoreWebView2Environment.CreateAsync(null,cache);
       await view.EnsureCoreWebView2Async(env);
       var browser=view.CoreWebView2;
       browser.AddWebResourceRequestedFilter(home+"api/harvest/*",CoreWebView2WebResourceContext.All);
       browser.WebResourceRequested+=(sender,args)=>{
         if(args.Request.Method=="POST" && args.Request.Uri.StartsWith(home+"api/harvest/",StringComparison.Ordinal))
           args.Request.Headers.SetHeader("X-Shwann-Desktop",collectSession);
       };
       browser.Settings.AreHostObjectsAllowed=false;
       browser.Settings.IsWebMessageEnabled=false;
       browser.Settings.IsStatusBarEnabled=false;
       browser.NavigationStarting+=(o,a)=>{
          if(!a.Uri.StartsWith(home,StringComparison.Ordinal) && !a.Uri.StartsWith("blob:"+home,StringComparison.Ordinal)){
            a.Cancel=true;
            if(a.IsUserInitiated&&a.Uri.StartsWith("https://"))External(a.Uri);
          }
       };
       browser.SourceChanged+=(o,a)=>{
          if(browser.Source==home || browser.Source==home+"setup")opening=home;
       };
       browser.NewWindowRequested+=(o,a)=>{
           a.Handled=true;
           if(a.Uri.StartsWith(home,StringComparison.Ordinal)||a.Uri.StartsWith("https://"))External(a.Uri);
       };
       browser.NavigationCompleted+=(o,a)=>{
         if(browser.Source==home)opening=home;
         if(smoke){Environment.ExitCode=a.IsSuccess?0:4;BeginInvoke(new Action(Close));}
       };
       browser.Navigate(opening);
     }catch(Exception){
       if(smoke){Environment.ExitCode=3;Close();return;}
       Controls.Clear();
       var button=new Button{Dock=DockStyle.Fill,Text="WebView2 不可用，点击在浏览器打开。关闭本窗口将停止本地服务。"};
       button.Click+=(o,a)=>External(opening);Controls.Add(button);External(opening);
     }
   };
 }
 static string Instance(){
   using(var sha=System.Security.Cryptography.SHA256.Create())
     return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(root.ToLowerInvariant()))).Replace("-","").Substring(0,20);
 }
 [STAThread] static void Main(string[] args){
    smoke=Array.IndexOf(args,"--test-window")>=0;
    bool cli=Array.IndexOf(args,"--no-browser")>=0;
    bool fresh;
    using(signal=new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\Shwann-"+Instance(),out fresh)){
      if(!fresh){signal.Set();return;}
      try{
        Boot();
        if(cli){
           using(var w=new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false))){w.WriteLine(opening);w.Flush();}
           Console.ReadLine();return;
        }
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Studio());
      }catch(Exception ex){Environment.ExitCode=1;if(!cli&&!smoke)MessageBox.Show(ex.Message,title);}
      finally{Stop();}
    }
 }
}
