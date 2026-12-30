using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Drawing;
using System.Diagnostics;
using Microsoft.Win32;
using System.Threading.Tasks;
[assembly:AssemblyTitle("Shwann/小帅子")]
[assembly:AssemblyVersion("2.4.6.0")]
[assembly:AssemblyProduct("Shwann/小帅子 2.4.6")]
class Setup : Form {
 const string NameApp="Shwann/小帅子";
 const string Reg=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\ShwannStudio";
 static string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","ShwannStudio");
 static string Link(Environment.SpecialFolder place){return Path.Combine(Environment.GetFolderPath(place),"Shwann-小帅子.lnk");}
 static readonly Environment.SpecialFolder[] places={Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs};
 static string dest(string file){return Path.Combine(root,file);}
 static Stream Read(string key){return Assembly.GetExecutingAssembly().GetManifestResourceStream(key);}
 static string InstalledPath(){
   using(var key=Registry.CurrentUser.OpenSubKey(Reg))return key==null?null:key.GetValue("InstallLocation") as string;
 }
 static string Normalize(string path){
   path=path.Trim();
   if(!System.Text.RegularExpressions.Regex.IsMatch(path,@"^[A-Za-z]:[\\/]"))throw new Exception("请输入完整的本地安装路径。");
   path=Path.GetFullPath(path).TrimEnd('\\');
   if(path.Length<=3 || path.Length>120)throw new Exception("请选择磁盘内的子文件夹，路径不超过 120 个字符。");
   return path;
 }
 static void Check(){
   root=Normalize(root);
   if(!Environment.Is64BitOperatingSystem)throw new Exception("仅支持 64 位 Windows。");
   if(File.Exists(dest("share-edition")) && !File.ReadAllText(dest("share-edition")).StartsWith(NameApp,StringComparison.Ordinal))throw new Exception("该目录不属于 Shwann，请更换位置。");
   if(File.Exists(dest(".wanwan.lock")))using(var f=File.Open(dest(".wanwan.lock"),FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}
   if(Directory.Exists(root) && Directory.GetFileSystemEntries(root).Length!=0 && !File.Exists(dest("share-edition")))throw new Exception("目标文件夹已有其他内容，请确认安装目录。");
 }
#if REMOVE
 static void RemoveFiles(){
   Check();
   if(!File.Exists(dest("share-edition")))throw new Exception("安装标记缺失。");
   using(var reader=new StreamReader(Read("files"))){
     string file;
     while((file=reader.ReadLine())!=null)if(file!="share-edition" && File.Exists(dest(file))) File.Delete(dest(file));
   }
 }
 [STAThread] static void Main(){
    root=Normalize(AppDomain.CurrentDomain.BaseDirectory);
    if(MessageBox.Show("卸载 Shwann？采集原件保留在文档中的 Shwann\\智能采集 或所选目录。请先在智能采集 → 设置中备份收藏、标签和编辑副本。账号、索引、相册和备份保留在以下目录。\n"+root,NameApp,MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
    try{
      RemoveFiles();
      if(string.Equals(InstalledPath(),root,StringComparison.OrdinalIgnoreCase)){
        foreach(var place in places) File.Delete(Link(place));
        Registry.CurrentUser.DeleteSubKeyTree(Reg,false);
      }
      MessageBox.Show("已卸载，个人资料已保留。",NameApp);
    }catch(Exception e){MessageBox.Show("请先退出 Shwann，再试一次。\n"+e.Message,NameApp);}
 }
#else
 static void Install(Action<int> progress) {
   Check();
   using(var stream=Read("payload"))
   using(var sha=SHA256.Create())
   using(var hash=new StreamReader(Read("hash"))){
     if(BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant()!=hash.ReadToEnd().Trim())throw new Exception("安装包校验失败，请重新获取。");
     stream.Position=0;
     using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
       long total=0,done=0;
       foreach(var e in zip.Entries)total+=e.Length;
       if(new DriveInfo(Path.GetPathRoot(root)).AvailableFreeSpace<total+50000000)throw new Exception("可用磁盘空间不足，至少需要 "+((total+50000000)/1048576+1)+" MB。");
       int last=-1;
       byte[] block=new byte[1024*1024];
       Directory.CreateDirectory(root);
       using(var guard=File.Open(dest(".wanwan.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
       if(!File.Exists(dest("share-edition")))File.WriteAllText(dest("share-edition"),"Shwann/小帅子");
       foreach(var e in zip.Entries){
         string file=Path.GetFullPath(dest(e.FullName));
         if(!file.StartsWith(root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("路径无效");
         Directory.CreateDirectory(Path.GetDirectoryName(file));
         string pending=file+".installing";
         using(var input=e.Open())
         using(var output=File.Create(pending)){
           int n;
           while((n=input.Read(block,0,block.Length))>0){output.Write(block,0,n);done+=n;int val=(int)(done*100/total);if(val!=last){progress(val);last=val;}}
           if(output.Length!=e.Length)throw new IOException("文件不完整");
         }
         if(File.Exists(file))File.Replace(pending,file,null);else File.Move(pending,file);
       }
       }
     }
   }
   using(var input=Read("remove"))
   using(var output=File.Create(dest("Uninstall.exe")))input.CopyTo(output);
 }
 static void Shortcut(Environment.SpecialFolder place) {
   dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   dynamic link=shell.CreateShortcut(Link(place));
   link.TargetPath=dest("Shwann.exe");link.WorkingDirectory=root;link.IconLocation=dest("studio.ico")+",0";link.Save();
 }
 static void Register(){
   using(var k=Registry.CurrentUser.CreateSubKey(Reg)){
     k.SetValue("DisplayName",NameApp);k.SetValue("DisplayVersion","2.4.6");
     k.SetValue("InstallLocation",root);k.SetValue("DisplayIcon",dest("studio.ico"));
     k.SetValue("UninstallString","\""+dest("Uninstall.exe")+"\"");
     k.SetValue("EstimatedSize",945000,RegistryValueKind.DWord);
   }
   Shortcut(Environment.SpecialFolder.Programs);
 }
 static Color ink=Color.FromArgb(31,30,60), muted=Color.FromArgb(101,100,126), accent=Color.FromArgb(97,77,218);
 static Font Face(float size,bool bold=false){return new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Point);}
 static Label Note(string text,int x,int y,int width,int h,float size,Color color,bool bold=false){
    return new Label{Text=text,Font=Face(size,bold),ForeColor=color,Location=new Point(x,y),Size=new Size(width,h),TextAlign=ContentAlignment.MiddleLeft};
 }
 static Button Btn(string label,int x,int y,int w,int h,bool solid){
    var b=new Button{Text=label,Location=new Point(x,y),Size=new Size(w,h),FlatStyle=FlatStyle.Flat,Font=Face(10,true),ForeColor=solid?Color.White:accent,BackColor=solid?accent:Color.FromArgb(239,237,255),Cursor=Cursors.Hand};
    b.FlatAppearance.BorderSize=0;
    b.FlatAppearance.MouseOverBackColor=solid?Color.FromArgb(78,59,198):Color.FromArgb(228,225,255);
    return b;
 }
 class Poster : Panel {
   public Poster(int w,int height){DoubleBuffered=true;Size=new Size(w,height);}
   static void Land(Graphics g,string c,params int[] xy){
      PointF[] pts=new PointF[xy.Length/2];for(int i=0;i<pts.Length;i++)pts[i]=new PointF(xy[i*2],xy[i*2+1]);
      using(var b=new SolidBrush(ColorTranslator.FromHtml(c)))g.FillPolygon(b,pts);
   }
   protected override void OnPaint(PaintEventArgs e){
      var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.ScaleTransform(Width/630f,Height/189f);
      using(var brush=new System.Drawing.Drawing2D.LinearGradientBrush(new Rectangle(0,0,630,189),Color.FromArgb(76,64,152),Color.FromArgb(245,169,156),28f))g.FillRectangle(brush,0,0,630,189);
      using(var sun=new SolidBrush(Color.FromArgb(255,232,185)))g.FillEllipse(sun,431,61,71,71);
      Land(g,"#db98a2",0,120,630,120,630,189,0,189);
      for(int n=0;n<12;n++){float w=58-(n*3)%17;using(var b=new SolidBrush(Color.FromArgb(160-n*10,255,238,173)))g.FillRectangle(b,463-w/2+(n%3-1)*8,122+n*5,w,2);}
      Land(g,"#986e9d",320,122,391,111,415,115,442,122);
      Land(g,"#916493",486,121,535,96,564,99,630,68,630,126);
      Land(g,"#75629d",0,180,0,52,236,98,296,74,345,105,396,128,416,138,370,142,442,168,412,189,0,189);
      Land(g,"#493e83",0,189,0,83,220,79,302,122,323,123,361,142,404,153,369,161,431,189);
      Land(g,"#503f7b",490,153,543,124,579,112,630,96,630,189,498,189,463,166,529,153);
      Land(g,"#ffdab7",541,132,546,79,557,79,562,128);
      Land(g,"#964975",543,114,544,103,559,98,560,109);
      Land(g,"#413461",541,80,541,68,552,61,562,68,562,80);
      Land(g,"#fff1a5",546,77,546,70,557,70,557,77);
      Land(g,"#463465",537,68,552,55,566,68);
      Land(g,"#fff1cf",548,71,453,62,453,87,548,76);
      Land(g,"#2d2959",630,189,630,119,568,142,539,168,485,189);
      for(int n=0;n<9;n++){int x=562+9*n,y=157-4*n,h=13+(n*13)%25;Land(g,"#2d2959",x-6,y,x,y-h,x+7,y);}
      using(var pen=new Pen(Color.FromArgb(59,47,92),1.5f))for(int n=0;n<3;n++){int x=367+21*n,y=52-11*(n%2)-4*n;g.DrawBezier(pen,x-6,y,x-1,y,x,y+4,x,y+4);g.DrawBezier(pen,x,y+4,x,y+2,x+4,y-3,x+8,y-3);}
      using(var shade=new System.Drawing.Drawing2D.LinearGradientBrush(new Rectangle(0,0,442,189),Color.FromArgb(243,37,33,78),Color.FromArgb(0,37,33,78),0f))g.FillRectangle(shade,0,0,442,189);
      using(var icon=new Icon(FindForm().Icon,48,48))g.DrawIcon(icon,new Rectangle(32,30,44,44));
      using(var f=Face(10,true))g.DrawString("SHWANN    /    STUDIO    2.4.6",f,Brushes.White,84,43);
      using(var f=Face(23,true))g.DrawString("小帅子  ·  影像工作台",f,Brushes.White,29,82);
      using(var f=Face(10))g.DrawString("收藏灵感，剪出喜欢的每一帧。",f,Brushes.WhiteSmoke,34,139);
   }
 }
 class Finish : Form {
   public CheckBox desktop=new CheckBox{Text="创建桌面快捷方式",Checked=true,Location=new Point(34,115),Size=new Size(356,32)};
   public CheckBox launch=new CheckBox{Text="立即启动 Shwann",Checked=true,Location=new Point(34,153),Size=new Size(356,32)};
   public Finish(){
      Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      Text="安装完成";Font=Face(10);BackColor=Color.White;StartPosition=FormStartPosition.CenterParent;
      FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=MinimizeBox=false;ClientSize=new Size(448,272);
      Controls.Add(Note("Shwann 已安装",30,19,382,48,19,ink,true));
      Controls.Add(Note("你可以随时从开始菜单重新打开应用。",32,68,392,33,10,muted));
      Controls.Add(desktop);Controls.Add(launch);
      var ok=Btn("完成",280,206,135,43,true);ok.DialogResult=DialogResult.OK;AcceptButton=ok;Controls.Add(ok);
   }
 }
 bool running=false;
 public Setup(){
   Text=NameApp+" 2.4.6  安装向导";Font=Face(10);
   Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);BackColor=Color.White;
   StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
   ClientSize=new Size(630,482);Controls.Add(new Poster(630,189));
   root=InstalledPath()??root;
   Controls.Add(Note("选择安装位置",29,205,300,39,14,ink,true));
   var size=Note("智能采集版 · 建议预留 1.5 GB",366,207,232,38,9,muted);size.TextAlign=ContentAlignment.MiddleRight;Controls.Add(size);
   var pathBox=new TextBox{Text=root,Location=new Point(34,261),Size=new Size(450,32),Font=Face(11),BorderStyle=BorderStyle.FixedSingle};
   var choose=Btn("浏览…",498,254,99,41,false);Controls.Add(pathBox);Controls.Add(choose);
   choose.Click+=(s,e)=>{
     using(var dialog=new FolderBrowserDialog()){
       dialog.Description="选择安装目录。非空文件夹下将自动创建 ShwannStudio 子目录。";
       if(Directory.Exists(pathBox.Text))dialog.SelectedPath=pathBox.Text;
       if(dialog.ShowDialog(this)==DialogResult.OK){
         string selected=dialog.SelectedPath;
         try{
           if(selected==Path.GetPathRoot(selected)||(!File.Exists(Path.Combine(selected,"share-edition"))&&Directory.GetFileSystemEntries(selected).Length>0))selected=Path.Combine(selected,"ShwannStudio");
           pathBox.Text=selected;
         }catch(Exception err){MessageBox.Show(err.Message,NameApp);}
       }
     }
   };
   var status=Note("支持自定义安装位置。升级前请从托盘退出旧版，选择原目录以保留账号和相册。",31,304,570,64,9.8f,muted);
   Controls.Add(status);
   var bar=new ProgressBar{Location=new Point(34,378),Size=new Size(563,7)};Controls.Add(bar);
   var go=Btn("开始安装",428,406,169,49,true);var cancel=Btn("取消",312,406,101,49,false);
   Controls.Add(go);Controls.Add(cancel);AcceptButton=go;CancelButton=cancel;cancel.Click+=(s,e)=>Close();
   Controls.Add(Note("WINDOWS  ·  64 位",31,410,217,38,9,muted));
   FormClosing+=(s,e)=>{if(running)e.Cancel=true;};
   go.Click+=async(s,e)=>{
     try{
       root=Normalize(pathBox.Text);pathBox.Text=root;running=true;
       pathBox.Enabled=choose.Enabled=go.Enabled=cancel.Enabled=false;status.ForeColor=muted;
       status.Text="正在校验并安装，请稍候…";go.Text="准备中";
       IProgress<int> progress=new Progress<int>(v=>{bar.Value=v;go.Text="正在安装   "+v+"%";});
       await Task.Run(()=>Install(progress.Report));
       Register();
     }catch(Exception ex){
       status.ForeColor=Color.FromArgb(167,51,64);status.Text="请检查安装路径并退出正在运行的旧版。 "+ex.Message;
       go.Text="重新安装";running=false;pathBox.Enabled=choose.Enabled=go.Enabled=cancel.Enabled=true;return;
     }
     using(var done=new Finish()){
       if(done.ShowDialog(this)==DialogResult.OK){
          if(done.desktop.Checked)try{Shortcut(Environment.SpecialFolder.DesktopDirectory);}catch(Exception err){MessageBox.Show("创建快捷方式失败。"+err.Message,NameApp);}
          if(done.launch.Checked)try{Process.Start(new ProcessStartInfo(dest("Shwann.exe")){WorkingDirectory=root});}catch(Exception err){MessageBox.Show("请从开始菜单启动。"+err.Message,NameApp);}
       }
     }
     running=false;Close();
   };
 }
 [STAThread] static int Main(string[] args){
   if(args.Length==2 && args[0]=="--extract"){
     root=Path.GetFullPath(args[1]);
     if(Directory.Exists(root))return 2;
     try{Install(v=>{});return 0;}catch{return 3;}
   }
   Application.EnableVisualStyles(); Application.Run(new Setup());return 0;
 }
#endif
}
