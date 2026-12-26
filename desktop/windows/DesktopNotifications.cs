using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

internal enum DesktopNotificationKind {
    WebsiteRead,
    StoreCheck,
    ActivitySent,
    UpdateReady
}

internal sealed class DesktopNotificationPreferences {
    internal const int DefaultDisplaySeconds=15;
    internal const int DefaultOpacityPercent=90;
    internal bool WebsiteRead;
    internal bool StoreCheck;
    internal bool ActivitySent;
    internal bool UpdateReady;
    internal int DisplaySeconds=DefaultDisplaySeconds;
    internal int OpacityPercent=DefaultOpacityPercent;

    internal static DesktopNotificationPreferences Defaults() {
        return new DesktopNotificationPreferences { WebsiteRead=true, StoreCheck=true, ActivitySent=true, UpdateReady=true };
    }

    internal static DesktopNotificationPreferences Load(string path) {
        if(!File.Exists(path))return Defaults();
        string[] fields=File.ReadAllText(path).Trim().Split(new[]{'\n'},StringSplitOptions.RemoveEmptyEntries);
        int value,displaySeconds=DefaultDisplaySeconds,opacityPercent=DefaultOpacityPercent;
        if(fields.Length==0||fields.Length>3||!Int32.TryParse(fields[0].Trim(),out value)||(value&~15)!=0||
            (fields.Length>1&&(!Int32.TryParse(fields[1].Trim(),out displaySeconds)||displaySeconds<3||displaySeconds>60))||
            (fields.Length>2&&(!Int32.TryParse(fields[2].Trim(),out opacityPercent)||opacityPercent<20||opacityPercent>100))||
            (fields.Length==2))
            throw new InvalidDataException("Desktop notification preferences are invalid.");
        return new DesktopNotificationPreferences {
            WebsiteRead=(value&1)!=0, StoreCheck=(value&2)!=0,
            ActivitySent=(value&4)!=0, UpdateReady=(value&8)!=0,
            DisplaySeconds=displaySeconds,OpacityPercent=opacityPercent
        };
    }

    internal bool Enabled(DesktopNotificationKind kind) {
        switch(kind) {
            case DesktopNotificationKind.WebsiteRead:return WebsiteRead;
            case DesktopNotificationKind.StoreCheck:return StoreCheck;
            case DesktopNotificationKind.ActivitySent:return ActivitySent;
            case DesktopNotificationKind.UpdateReady:return UpdateReady;
            default:return false;
        }
    }

    internal void Save(string path) {
        if(DisplaySeconds<3||DisplaySeconds>60||OpacityPercent<20||OpacityPercent>100)
            throw new InvalidDataException("Desktop notification display preferences are invalid.");
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        int value=(WebsiteRead?1:0)|(StoreCheck?2:0)|(ActivitySent?4:0)|(UpdateReady?8:0);
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            File.WriteAllText(temp,value+"\n"+DisplaySeconds+"\n"+OpacityPercent);
            if(File.Exists(path))File.Replace(temp,path,null);
            else File.Move(temp,path);
        } finally {
            if(File.Exists(temp))File.Delete(temp);
        }
    }
}

internal static class DesktopNotificationSettings {
    internal static DesktopNotificationPreferences Show(IntPtr parent,string path,DesktopNotificationPreferences current) {
        var saved=current;
        using(var form=new Form {
            Text="Desktop notifications",ClientSize=new Size(460,350),StartPosition=FormStartPosition.CenterParent,
            ShowInTaskbar=false,Font=new Font("Segoe UI",10)
        }) {
            var heading=new Label {Text="Choose which updates appear on this PC.",Location=new Point(20,17),Size=new Size(410,25),
                Font=new Font("Segoe UI Semibold",12)};
            var website=new CheckBox {Name="NotifyWebsiteRead",Text="Watcher website read",Checked=current.WebsiteRead,
                Location=new Point(22,60),Size=new Size(390,28),AccessibleName="Notify when the Watcher website is read",
                BackColor=PresenceTheme.Background,ForeColor=PresenceTheme.Text,UseVisualStyleBackColor=false};
            var store=new CheckBox {Name="NotifyStoreCheck",Text="Store check results",Checked=current.StoreCheck,
                Location=new Point(22,99),Size=new Size(390,28),AccessibleName="Notify when a store check completes",
                BackColor=PresenceTheme.Background,ForeColor=PresenceTheme.Text,UseVisualStyleBackColor=false};
            var activity=new CheckBox {Name="NotifyActivitySent",Text="Discord activity sent",Checked=current.ActivitySent,
                Location=new Point(22,138),Size=new Size(390,28),AccessibleName="Notify when either Discord activity is sent",
                BackColor=PresenceTheme.Background,ForeColor=PresenceTheme.Text,UseVisualStyleBackColor=false};
            var updates=new CheckBox {Name="NotifyUpdateReady",Text="Application updates ready",Checked=current.UpdateReady,
                Location=new Point(22,177),Size=new Size(390,28),AccessibleName="Notify when an application update is ready",
                BackColor=PresenceTheme.Background,ForeColor=PresenceTheme.Text,UseVisualStyleBackColor=false};
            var durationLabel=new Label {Text="Display time (seconds)",Location=new Point(22,216),Size=new Size(215,25)};
            var duration=new NumericUpDown {Name="NotificationDisplaySeconds",Minimum=3,Maximum=60,Value=current.DisplaySeconds,
                Location=new Point(300,213),Size=new Size(112,27),AccessibleName="Notification display time in seconds"};
            var transparencyLabel=new Label {Text="Background transparency (%)",Location=new Point(22,254),Size=new Size(240,25)};
            var transparency=new NumericUpDown {Name="NotificationTransparency",Minimum=0,Maximum=80,Value=100-current.OpacityPercent,
                Location=new Point(300,251),Size=new Size(112,27),AccessibleName="Notification background transparency percentage"};
            var feedback=new Label {Name="NotificationSettingsStatus",Text="Changes are saved on this PC.",Location=new Point(20,288),
                Size=new Size(410,24),ForeColor=PresenceTheme.Muted};
            var cancel=new Button {Text="Cancel",Location=new Point(270,319),Size=new Size(78,30),DialogResult=DialogResult.Cancel};
            var save=new Button {Name="SaveNotifications",Text="Save",Location=new Point(356,319),Size=new Size(80,30)};
            form.Controls.AddRange(new Control[]{heading,website,store,activity,updates,durationLabel,duration,
                transparencyLabel,transparency,feedback,cancel,save});
            form.CancelButton=cancel;
            save.Click+=(s,e)=>{
                var next=new DesktopNotificationPreferences {
                    WebsiteRead=website.Checked,StoreCheck=store.Checked,ActivitySent=activity.Checked,UpdateReady=updates.Checked,
                    DisplaySeconds=(int)duration.Value,OpacityPercent=100-(int)transparency.Value
                };
                try {next.Save(path);saved=next;form.DialogResult=DialogResult.OK;form.Close();}
                catch {feedback.Text="Could not save notification settings. Your previous choices are unchanged.";}
            };
            PresenceTheme.Apply(form);
            form.ShowDialog(new SettingsOwner(parent));
        }
        return saved;
    }

    sealed class SettingsOwner : IWin32Window {
        public IntPtr Handle { get; private set; }
        internal SettingsOwner(IntPtr handle){Handle=handle;}
    }
}

internal static class DesktopNotificationPopup {
    internal static void Show(string title,string message,string primaryText,Action primaryAction,string secondaryText,Action secondaryAction,
        int displaySeconds,int opacityPercent) {
        var form=new ToastForm {
            Text="EF Limited Presence",ClientSize=new Size(430,170),StartPosition=FormStartPosition.Manual,
            ShowInTaskbar=false,TopMost=true,Font=new Font("Segoe UI",10)
        };
        var heading=new Label {Text=title,Location=new Point(18,14),Size=new Size(385,25),
            Font=new Font("Segoe UI Semibold",12)};
        var detail=new Label {Text=message,Location=new Point(18,46),Size=new Size(385,53),
            ForeColor=PresenceTheme.Muted};
        var primary=new Button {Text=primaryText,Location=new Point(177,112),Size=new Size(112,31)};
        var secondary=new Button {Text=secondaryText,Location=new Point(297,112),Size=new Size(112,31)};
        form.Controls.AddRange(new Control[]{heading,detail,primary,secondary});
        var timer=new Timer {Interval=displaySeconds*1000};
        timer.Tick+=(s,e)=>form.Close();
        form.Shown+=(s,e)=>timer.Start();
        form.FormClosed+=(s,e)=>timer.Dispose();
        primary.Click+=(s,e)=>{timer.Stop();if(primaryAction!=null)primaryAction();form.Close();};
        secondary.Click+=(s,e)=>{timer.Stop();if(secondaryAction!=null)secondaryAction();form.Close();};
        PresenceTheme.Apply(form);
        form.Opacity=Math.Max(0.2,Math.Min(1.0,opacityPercent/100.0));
        var area=Screen.PrimaryScreen.WorkingArea;
        form.Location=new Point(Math.Max(area.Left,area.Right-form.Width-18),Math.Max(area.Top,area.Bottom-form.Height-18));
        form.Show();
    }

    sealed class ToastForm : Form {
        protected override CreateParams CreateParams {
            get {
                var parameters=base.CreateParams;
                parameters.ExStyle|=0x08000000;
                return parameters;
            }
        }
    }
}

internal sealed class PresenceMenuRenderer : ToolStripProfessionalRenderer {
    static readonly Color Background=Color.FromArgb(9,9,11);
    static readonly Color Hover=Color.FromArgb(39,39,42);
    static readonly Color Border=Color.FromArgb(55,55,60);

    internal PresenceMenuRenderer() { }

    protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e) {
        using(var brush=new SolidBrush(Background))e.Graphics.FillRectangle(brush,e.AffectedBounds);
    }

    protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e) {
        using(var pen=new Pen(Border))e.Graphics.DrawRectangle(pen,0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1);
    }

    protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e) {
        if(!e.Item.Enabled)return;
        var bounds=new Rectangle(Point.Empty,e.Item.Size);
        using(var brush=new SolidBrush(e.Item.Selected?Hover:Background))e.Graphics.FillRectangle(brush,bounds);
    }

    protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e) {
        int y=e.Item.ContentRectangle.Top+e.Item.ContentRectangle.Height/2;
        using(var pen=new Pen(Border))e.Graphics.DrawLine(pen,8,y,e.Item.Width-8,y);
    }
}
