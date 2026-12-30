// Запускалка игры «Боковой»: открывает окно и показывает в нём index.html через WebView2.
// Исходник восстановлен по готовому Bokovoy.exe, поэтому имена переменных могут отличаться от первоначальных.
// Сборка: build.bat в этой же папке.

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Winter : Form
{
    // Папка с игрой видна странице под этим адресом. В интернет он не ведёт.
    const string Host = "winter.example";
    const string Page = "https://winter.example/index.html";

    // Так WebView2 сообщает, что профиль с сохранениями ещё занят другой копией игры.
    const int ProfileBusy = unchecked((int)0x8007139F);

    readonly string dir = AppDomain.CurrentDomain.BaseDirectory;
    readonly string mode = fast ? "Fast" : "обычный режим";
    readonly Process self = Process.GetCurrentProcess();
    readonly Panel panel = new Panel();
    readonly Label status = new Label();
    readonly Button change = new Button();
    bool full;
    static bool test, fast;

    bool stopped { get { return IsDisposed || Disposing; } }

    // Считает уже открытые окна игры из этой же папки. С close = true просит их закрыться.
    int OtherWindows(bool close)
    {
        int count = 0;
        foreach (string name in new[] { "Bokovoy", "Bokovoy-Fast" })
            foreach (Process p in Process.GetProcessesByName(name))
                using (p)
                    try
                    {
                        if (p.Id == self.Id || p.SessionId != self.SessionId || p.HasExited) continue;
                        // Ждём только тех, кто запущен раньше, иначе две копии ждали бы друг друга.
                        if (p.StartTime > self.StartTime || p.StartTime == self.StartTime && p.Id > self.Id) continue;
                        if (!string.Equals(p.MainModule.FileName, Path.Combine(dir, name + ".exe"), StringComparison.OrdinalIgnoreCase)) continue;
                        count++;
                        if (close && p.MainWindowHandle != IntPtr.Zero) p.CloseMainWindow();
                    }
                    catch (InvalidOperationException) { }
                    catch (System.ComponentModel.Win32Exception) { }
        return count;
    }

    // Показывает окно ожидания, пока открыта другая копия игры.
    async Task WaitForWindows()
    {
        int count;
        while (!stopped && (count = OtherWindows(false)) > 0)
        {
            status.Text = "Игра уже запущена. Открыто окон — " + count + ".\nДля смены режима закрой их или нажми кнопку ниже. Текущий заезд прервётся. Сохранения общие.";
            change.Visible = true;
            await Task.Delay(400);
        }
        if (stopped) return;
        change.Visible = false;
        status.Text = "Открываем гараж…";
    }

    // Создаёт WebView2. Сохранения лежат в %LOCALAPPDATA%\BokovoyWinter.
    async Task<WebView2> OpenGame()
    {
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BokovoyWinter");
        var opts = new CoreWebView2EnvironmentOptions();
        if (fast) opts.AdditionalBrowserArguments = "--disable-frame-rate-limit --disable-gpu-vsync";
        for (int attempt = 0; !stopped; attempt++)
        {
            var view = new WebView2 { Dock = DockStyle.Fill };
            Controls.Add(view);
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, data, opts);
                if (stopped) return null;
                await view.EnsureCoreWebView2Async(env);
                return view;
            }
            catch (COMException e)
            {
                view.Dispose();
                if (stopped) return null;
                if (e.ErrorCode != ProfileBusy || attempt >= 11) throw;
                status.Text = "Ждём, пока освободится профиль игры…";
            }
            await Task.Delay(450);
        }
        return null;
    }

    void Report(Exception e)
    {
        if (stopped) return;
        if (test)
        {
            File.WriteAllText(Path.Combine(dir, "failure.txt"), e.ToString());
            Environment.ExitCode = 1;
        }
        else
        {
            string text = e.Message;
            if (e.HResult == ProfileBusy) text = "Профиль сохранений ещё занят. Закрой другие копии «Бокового», подожди несколько секунд и повтори запуск.";
            else if (e is WebView2RuntimeNotFoundException) text = "Для запуска нужен Microsoft Edge WebView2 Runtime. Ссылка есть в инструкции.";
            MessageBox.Show(this, text, "Боковой • Не удалось запустить игру", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        Close();
    }

    async void Boot(object sender, EventArgs args)
    {
        try
        {
            await WaitForWindows();
            if (stopped) return;
            var web = await OpenGame();
            if (stopped || web == null) return;

            var core = web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.SetVirtualHostNameToFolderMapping(Host, dir, CoreWebView2HostResourceAccessKind.Deny);

            // Из окна игры нельзя уйти на другой сайт или открыть новое окно.
            core.NavigationStarting += (o, n) => { if (n.Uri != Page) n.Cancel = true; };
            core.NewWindowRequested += (o, n) => { n.Handled = true; };

            // Сообщения от game.js: full — полный экран (F11), quit — выход.
            // shot, shot2 и error приходят только при запуске с --test.
            core.WebMessageReceived += async (o, m) =>
            {
                try
                {
                    string s = m.TryGetWebMessageAsString();
                    if (s == "full")
                    {
                        full = !full;
                        WindowState = FormWindowState.Normal;
                        FormBorderStyle = full ? FormBorderStyle.None : FormBorderStyle.Sizable;
                        WindowState = FormWindowState.Maximized;
                    }
                    else if (s == "quit") Close();
                    else if (test && (s == "shot" || s == "shot2"))
                    {
                        using (var f = File.Create(Path.Combine(dir, s == "shot" ? "preview.png" : "drive.png")))
                            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
                        if (s == "shot") await core.ExecuteScriptAsync("document.getElementById('start').click();setTimeout(()=>chrome.webview.postMessage('shot2'),1100)");
                        else Close();
                    }
                    else if (test && s.StartsWith("error")) Report(new Exception(s));
                }
                catch (Exception e) { Report(e); }
            };

            if (test) await core.AddScriptToExecuteOnDocumentCreatedAsync("window.onerror=(m,s,l)=>chrome.webview.postMessage('error '+m+' '+l);window.addEventListener('load',()=>setTimeout(()=>chrome.webview.postMessage('shot'),1800))");
            if (fast) await core.AddScriptToExecuteOnDocumentCreatedAsync("window.fastMode=true");
            if (stopped) return;

            panel.Visible = false;
            MinimumSize = new Size(920, 620);
            if (!test) WindowState = FormWindowState.Maximized;
            core.Navigate(Page);
            web.Focus();
        }
        catch (Exception e) { Report(e); }
    }

    // Маленькое окно, которое видно до загрузки игры.
    Winter()
    {
        Text = "Боковой • Зимний сезон" + (fast ? " • Fast" : "");
        ClientSize = test ? new Size(1280, 760) : new Size(640, 290);
        MinimumSize = new Size(640, 290);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(16, 25, 40);

        panel.Size = new Size(584, 232);
        panel.Location = new Point((ClientSize.Width - panel.Width) / 2, (ClientSize.Height - panel.Height) / 2);
        panel.Anchor = AnchorStyles.None;

        var title = new Label { Text = fast ? "БОКОВОЙ   /   FAST" : "БОКОВОЙ", ForeColor = Color.White, Font = new Font("Segoe UI", 22, FontStyle.Bold), AutoSize = true };

        status.SetBounds(4, 64, 575, 94);
        status.Font = new Font("Segoe UI", 11);
        status.ForeColor = Color.FromArgb(201, 218, 237);

        change.SetBounds(4, 165, 436, 48);
        change.FlatStyle = FlatStyle.Flat;
        change.FlatAppearance.BorderSize = 0;
        change.BackColor = Color.FromArgb(255, 103, 63);
        change.Font = new Font("Segoe UI", 10, FontStyle.Bold);
        change.Text = "Закрыть окна игры и запустить " + mode;
        change.Visible = false;
        change.Click += (o, e) => { OtherWindows(true); };

        var cancel = new Button { Text = "Отмена", FlatStyle = FlatStyle.Flat, ForeColor = Color.White, Font = status.Font };
        cancel.SetBounds(458, 165, 118, 48);
        cancel.Click += (o, e) => { Close(); };

        panel.Controls.AddRange(new Control[] { title, status, change, cancel });
        Controls.Add(panel);
        Shown += Boot;
    }

    // Режим Fast включается ключом --fast или словом Fast в имени файла, поэтому оба exe одинаковые.
    [STAThread]
    static void Main(string[] args)
    {
        fast = args.Contains("--fast") || AppDomain.CurrentDomain.FriendlyName.Contains("Fast");
        test = args.Contains("--test");
        Application.EnableVisualStyles();
        Application.Run(new Winter());
    }
}
