using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

internal static class PairingDialog {
    internal const string Unpaired="UNPAIRED";
    internal const string LocalOnly="LOCAL_ONLY";
    internal static bool IsUnpaired(string path) {
        bool result=false;
        RelayProcess.UseSecret(path,b=>result=ReadFields(b).Length>1&&ReadFields(b)[1]==Unpaired,true,true);
        return result;
    }
    private static string[] ReadFields(byte[] bytes) {
        return Encoding.ASCII.GetString(bytes).TrimEnd('\n').Split('\n');
    }
    private static string ReadBotToken(string pairedFile, string legacyFile) {
        bool paired=File.Exists(pairedFile);
        string result=null;
        RelayProcess.UseSecret(paired?pairedFile:legacyFile,b=>result=ReadFields(b)[0],paired,true);
        return result;
    }
    private sealed class Owner : IWin32Window {
        public IntPtr Handle { get; private set; }
        public Owner(IntPtr handle) { Handle=handle; }
    }
    internal static void Save(string path, string token) {
        Save(path,token,LocalOnly);
    }
    internal static void SaveUnpaired(string path,string token) {
        Save(path,token,Unpaired);
    }
    private static void Save(string path,string token,string marker) {
        if(marker!=LocalOnly&&marker!=Unpaired)throw new InvalidDataException();
        string parent=Path.GetDirectoryName(path);
        Directory.CreateDirectory(parent);
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        byte[] raw=Encoding.Unicode.GetBytes(token+"\n"+marker);
        byte[] encrypted=null;
        try {
            encrypted=ProtectedData.Protect(raw,null,DataProtectionScope.CurrentUser);
            File.WriteAllText(temp,BitConverter.ToString(encrypted).Replace("-",""),Encoding.ASCII);
            if(File.Exists(path)) File.Replace(temp,path,null);
            else File.Move(temp,path);
        } finally {
            if(File.Exists(temp)) File.Delete(temp);
            if(encrypted!=null) Array.Clear(encrypted,0,encrypted.Length);
            Array.Clear(raw,0,raw.Length);
        }
    }
    internal static bool MigrateToLocal(string pairedFile,string legacyFile) {
        if(File.Exists(pairedFile)) {
            string[] fields=null;
            RelayProcess.UseSecret(pairedFile,b=>fields=ReadFields(b),true,true);
            if(fields.Length<2||fields[1]==Unpaired)return false;
            if(fields[1]==LocalOnly)return true;
            if(!Regex.IsMatch(fields[1],@"\A[0-9a-f]{64}\z"))throw new InvalidDataException();
            Save(pairedFile,fields[0]);
            return true;
        }
        if(!File.Exists(legacyFile))return false;
        string token=ReadBotToken(pairedFile,legacyFile);
        Save(pairedFile,token);
        return true;
    }
    private static int Validate(string script, string token) {
        var input=Encoding.ASCII.GetBytes(token+"\n");
        try {
            var start=new ProcessStartInfo {
                FileName=RelayProcess.FindNode(), Arguments="\""+script+"\" --check-token", WorkingDirectory=Path.GetDirectoryName(script),
                UseShellExecute=false, CreateNoWindow=true, RedirectStandardInput=true, RedirectStandardError=true, RedirectStandardOutput=true
            };
            foreach(string name in new[]{"NODE_OPTIONS","NODE_TLS_REJECT_UNAUTHORIZED","NODE_EXTRA_CA_CERTS"}) start.EnvironmentVariables.Remove(name);
            using(var child=new Process {StartInfo=start}) {
                child.OutputDataReceived+=(s,e)=>{};child.ErrorDataReceived+=(s,e)=>{};
                child.Start();child.BeginOutputReadLine();child.BeginErrorReadLine();
                child.StandardInput.BaseStream.Write(input,0,input.Length);child.StandardInput.Close();
                if(!child.WaitForExit(25000)) {try{child.Kill();child.WaitForExit(1000);}catch{}return 4;}
                return child.ExitCode;
            }
        } catch {return 4;}
        finally {Array.Clear(input,0,input.Length);}
    }
    internal static void ShowHistory(IntPtr parent, PresenceHistory.Entry[] entries,Action<Form> offlinePreview=null) {
        using(var dialog = new Form { Text="EF Limited Presence history", ClientSize=new Size(510,345),
            StartPosition=FormStartPosition.CenterParent,ShowInTaskbar=false,BackColor=Color.FromArgb(18,18,20),
            ForeColor=Color.FromArgb(241,241,244),Font=new Font("Segoe UI",10) })
        using(var list = new DataGridView { Dock=DockStyle.Fill,ReadOnly=true,AllowUserToAddRows=false,AllowUserToDeleteRows=false,
            AllowUserToResizeRows=false,RowHeadersVisible=false,MultiSelect=false,EnableHeadersVisualStyles=false,
            SelectionMode=DataGridViewSelectionMode.FullRowSelect,BorderStyle=BorderStyle.None,
            BackgroundColor=PresenceTheme.Background,GridColor=PresenceTheme.Border,AccessibleName="Recent activity and connection changes" }) {
            list.DefaultCellStyle.BackColor=PresenceTheme.Background;
            list.DefaultCellStyle.ForeColor=PresenceTheme.Text;
            list.DefaultCellStyle.SelectionBackColor=Color.FromArgb(35,50,43);
            list.DefaultCellStyle.SelectionForeColor=PresenceTheme.Text;
            list.ColumnHeadersDefaultCellStyle.BackColor=PresenceTheme.Surface;
            list.ColumnHeadersDefaultCellStyle.ForeColor=PresenceTheme.Muted;
            list.RowTemplate.Height=29;
            var time=new DataGridViewTextBoxColumn{HeaderText="Time",Width=174,SortMode=DataGridViewColumnSortMode.NotSortable};
            var change=new DataGridViewTextBoxColumn{HeaderText="Change",AutoSizeMode=DataGridViewAutoSizeColumnMode.Fill,SortMode=DataGridViewColumnSortMode.NotSortable};
            list.Columns.AddRange(time,change);
            foreach(var entry in entries)
                list.Rows.Add(DateTimeOffset.FromUnixTimeMilliseconds(entry.Time).ToLocalTime().ToString("MMM d, h:mm:ss tt"),entry.Label);
            if(entries.Length==0)list.Rows.Add("-", "No connection or activity changes yet.");
            dialog.Controls.Add(list);
            PresenceTheme.Apply(dialog);
            if(offlinePreview!=null)dialog.Shown+=(s,e)=>dialog.BeginInvoke((Action)(()=>offlinePreview(dialog)));
            dialog.ShowDialog(new Owner(parent));
        }
    }


    internal static string CurrentStatus(string pairedFile, string legacyFile) {
        if(!File.Exists(pairedFile)) return File.Exists(legacyFile) ? "Legacy connection — not paired" : "Setup incomplete";
        try {return IsUnpaired(pairedFile) ? "Setup incomplete" : "Saved locally on this PC";}
        catch {return "Saved setup unreadable";}
    }
    internal static bool NeedsSetup(string pairedFile,string legacyFile) {
        return CurrentStatus(pairedFile,legacyFile)!="Saved locally on this PC";
    }
    internal static bool ShowSettings(IntPtr parent,string script,string pairedFile,string legacyFile,Action<Form> offlinePreview=null,Action<Action<string,bool>> checkUpdates=null) {
        string status=CurrentStatus(pairedFile,legacyFile);
        bool paired=status=="Saved locally on this PC";
        bool busy=false, editToken=false, resetDone=false;
        var bg=PresenceTheme.Background;var ink=PresenceTheme.Text;var muted=PresenceTheme.Muted;
        using(var form=new Form{Text="EF Limited Presence settings",ClientSize=new Size(532,322),FormBorderStyle=FormBorderStyle.FixedDialog,
            MinimizeBox=false,MaximizeBox=false,StartPosition=FormStartPosition.CenterParent,ShowInTaskbar=false,BackColor=bg,ForeColor=ink,Font=new Font("Segoe UI",10)})
        using(var layout=new TableLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(16),ColumnCount=1,RowCount=7}) {
            form.Controls.Add(layout);layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,32));layout.RowStyles.Add(new RowStyle(SizeType.Absolute,50));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,38));layout.RowStyles.Add(new RowStyle(SizeType.Absolute,44));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,38));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute,42));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent,100));
            layout.Controls.Add(new Label{Text="Discord connection",AutoSize=true,Font=new Font("Segoe UI Semibold",13)},0,0);
            layout.Controls.Add(new Label{Text=status+"  |  Version "+WindowsUpdateInstall.AppVersion()+"\nStore scans and credentials stay on this PC; no Watcher Worker is used.",Dock=DockStyle.Fill,ForeColor=muted},0,1);
            var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false};
            var check=new Button{Text="Check connection",Width=134,Height=29,Enabled=paired};
            var change=new Button{Text=paired?"Update bot token":"Set up Discord",Width=142,Height=29};
            var reset=new Button{Text="Clear saved token",Width=117,Height=29,Enabled=paired};
            var close=new Button{Text="Close",Width=70,Height=29,DialogResult=DialogResult.Cancel};
            actions.Controls.AddRange(new Control[]{check,change,reset,close});layout.Controls.Add(actions,0,2);
            form.CancelButton=close;
            var feedback=new Label{Text=paired?"The bot token is encrypted on this PC.":"Enter the EF Limited Discord bot token to finish setup.",Dock=DockStyle.Fill,AccessibleName="Connection check result",ForeColor=muted};
            layout.Controls.Add(feedback,0,3);
            var updateActions=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false};
            var updateButton=new Button{Name="CheckUpdates",Text="Check for updates",Width=145,Height=29,Enabled=checkUpdates!=null};
            var notificationButton=new Button{Name="OpenNotificationSettings",Text="Desktop notifications",Width=164,Height=29};
            updateActions.Controls.AddRange(new Control[]{updateButton,notificationButton});
            var updateStatus=new Label{Name="UpdateStatus",Text="Updates install automatically when the app can reopen safely.",Dock=DockStyle.Fill,AccessibleName="Windows update status",ForeColor=muted};
            layout.Controls.Add(new Label{Text="Windows updates",AutoSize=true,Font=new Font("Segoe UI Semibold",11)},0,4);
            layout.Controls.Add(updateActions,0,5);
            layout.Controls.Add(updateStatus,0,6);
            notificationButton.Click+=(s,e)=>{
                string notificationPath=Path.Combine(Path.GetDirectoryName(pairedFile),"desktop-notifications.preference");
                DesktopNotificationSettings.Show(form.Handle,notificationPath,DesktopNotificationPreferences.Load(notificationPath));
            };
            updateButton.Click+=(s,e)=>{
                if(checkUpdates==null)return;
                updateButton.Enabled=false;updateStatus.Text="Checking GitHub Releases...";
                checkUpdates((message,apply)=>{
                    if(form.IsDisposed)return;
                    updateStatus.Text=message;updateButton.Enabled=true;
                    if(apply) {
                        if(!busy&&form.Enabled)form.DialogResult=DialogResult.OK;
                        else updateStatus.Text="Verified update ready. It installs automatically when you close Settings.";
                    }
                });
            };
            form.FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
            change.Click+=(s,e)=>{editToken=true;form.Close();};
            reset.Click+=(s,e)=>{
                var confirm=MessageBox.Show(form,
                    "Remove the saved Discord token from this PC and stop Discord presence until setup is complete again?",
                    "Clear saved token",MessageBoxButtons.OKCancel,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2);
                if(confirm!=DialogResult.OK)return;
                try {
                    if(File.Exists(pairedFile))File.Delete(pairedFile);
                    if(File.Exists(legacyFile))File.Delete(legacyFile);
                    resetDone=true;form.Close();
                } catch {feedback.Text="Could not clear the saved token. The saved setup was not changed.";}
            };
            check.Click+=async(s,e)=>{
                if(busy)return;
                busy=true;check.Enabled=change.Enabled=reset.Enabled=close.Enabled=false;
                feedback.Text="Checking the EF Limited bot with Discord...";
                try {
                    string token=ReadBotToken(pairedFile,legacyFile);
                    int result=await Task.Run(()=>Validate(script,token));
                    feedback.Text=result==0?"Discord verified the EF Limited bot. Nothing changed.":
                        result==2?"Discord did not accept the saved bot token.":"Could not reach Discord.";
                } catch {feedback.Text="Saved token could not be checked. Update the bot token to repair it.";}
                finally {busy=false;check.Enabled=change.Enabled=reset.Enabled=close.Enabled=true;}
            };
            PresenceTheme.Apply(form);
            if(offlinePreview!=null) form.Shown+=(s,e)=>form.BeginInvoke((Action)(()=>offlinePreview(form)));
            form.ShowDialog(new Owner(parent));
        }
        return resetDone || (editToken && Open(parent,script,pairedFile,legacyFile,paired));
    }
    internal static bool Open(IntPtr parent, string script, string pairedFile, string legacyFile, bool rotating=false,Action<Form> offlinePreview=null) {
        var bg=PresenceTheme.Background;var ink=PresenceTheme.Text;var muted=PresenceTheme.Muted;
        bool hasLocalBot=File.Exists(pairedFile)||File.Exists(legacyFile);
        using(var form=new Form {
            Text=rotating?"Update EF Limited Discord token":"Set up EF Limited Presence", ClientSize=new Size(540,250), FormBorderStyle=FormBorderStyle.FixedDialog,
            MinimizeBox=false, MaximizeBox=false, StartPosition=FormStartPosition.CenterParent, ShowInTaskbar=false,
            BackColor=bg, ForeColor=ink, Font=new Font("Segoe UI",10)
        }) using(var root=new TableLayoutPanel {Dock=DockStyle.Fill, Padding=new Padding(16), ColumnCount=1, RowCount=5}) {
            form.Controls.Add(root);root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
            foreach(int h in new[]{26,31,48,39})root.RowStyles.Add(new RowStyle(SizeType.Absolute,h));
            root.RowStyles.Add(new RowStyle(SizeType.Percent,100));
            root.Controls.Add(new Label{Text="EF Limited Discord bot token",AutoSize=true},0,0);
            var bot=new TextBox{Dock=DockStyle.Fill,UseSystemPasswordChar=true,MaxLength=200,BackColor=Color.FromArgb(32,32,35),ForeColor=ink,AccessibleName="Discord bot token"};
            root.Controls.Add(bot,0,1);
            root.Controls.Add(new Label{Text=hasLocalBot?"Leave blank to reuse the existing token.":"The token is sent directly to Discord and encrypted on this PC.",AutoSize=true,ForeColor=muted},0,2);
            var feedback=new Label{Text="Verify the bot connection before saving. Store data stays local.",Dock=DockStyle.Fill,ForeColor=muted,AccessibleName="Connection status"};
            root.Controls.Add(feedback,0,3);
            var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.RightToLeft,WrapContents=false};
            var cancel=new Button{Text="Cancel",Width=83,Height=29,DialogResult=DialogResult.Cancel};
            var save=new Button{Text="Verify and save",Width=133,Height=29};
            actions.Controls.AddRange(new Control[]{cancel,save});root.Controls.Add(actions,0,4);
            form.AcceptButton=save;form.CancelButton=cancel;
            bool busy=false;
            form.FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
            save.Click+=async(s,e)=>{
                if(busy)return;
                string discordToken=bot.Text.Trim();
                if(discordToken.Length==0 && hasLocalBot) {
                    try {
                        discordToken=ReadBotToken(pairedFile,legacyFile);
                    } catch {feedback.Text="The saved bot token cannot be opened. Enter it again.";return;}
                }
                if(!Regex.IsMatch(discordToken,@"\A[A-Za-z0-9._-]{30,200}\z")) {feedback.Text="Enter the existing EF Limited bot token without a Bot prefix.";return;}
                busy=true;foreach(var c in new Control[]{bot,save,cancel})c.Enabled=false;
                feedback.Text="Verifying the EF Limited bot with Discord…";
                try {
                    int result=await Task.Run(()=>Validate(script,discordToken));
                    if(result!=0) {
                        feedback.Text=result==2?"Discord rejected the token or it belongs to a different bot.":
                            "Could not complete verification. Check Node.js and your connection.";
                        return;
                    }
                    Save(pairedFile,discordToken);
                    bot.Clear();busy=false;form.DialogResult=DialogResult.OK;form.Close();
                } catch {feedback.Text="Could not save the encrypted pairing. The previous setup was preserved.";}
                finally {busy=false;if(!form.IsDisposed) {
                        foreach(var c in new Control[]{bot,save,cancel})c.Enabled=true;

                    }}
            };
            PresenceTheme.Apply(form);
            if(offlinePreview!=null) form.Shown+=(s,e)=>form.BeginInvoke((Action)(()=>offlinePreview(form)));
            return form.ShowDialog(new Owner(parent))==DialogResult.OK;
        }
    }
}
