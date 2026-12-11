const { app, BrowserWindow, session, desktopCapturer } = require('electron');

const APP_URL = 'https://screen-call.onrender.com';
const LOAD_TIMEOUT_MS = 25000;

function showLoadError(win, message = 'Не удалось подключиться к Screen Call.') {
  if (win.isDestroyed()) return;

  const safeMessage = String(message)
    .replace(/[&<>"]/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;'
    })[char]);

  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Screen Call — ошибка подключения</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#10131c;color:#f4f6ff;font:16px Segoe UI,Arial,sans-serif}
main{width:min(460px,calc(100% - 36px));padding:34px;border:1px solid #30384c;border-radius:18px;background:#191f2e;text-align:center;box-shadow:0 20px 70px #0005}
h1{margin:0 0 12px;font-size:25px}p{color:#aeb8cc;line-height:1.55}.error{font-size:12px;overflow-wrap:anywhere;color:#8591a8}
button{margin-top:16px;padding:12px 24px;border:0;border-radius:10px;background:#6377ff;color:white;font-size:15px;font-weight:600;cursor:pointer}
</style>
</head>
<body><main><h1>Screen Call</h1><p>Не получилось загрузить сайт в приложении.</p><p class="error">${safeMessage}</p><button onclick="location.href='${APP_URL}'">Повторить подключение</button></main></body>
</html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 600,
    title: 'Screen Call',
    backgroundColor: '#10131c',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  let loadTimer = setTimeout(() => {
    showLoadError(win, 'Сайт слишком долго отвечает. Проверь интернет и попробуй ещё раз.');
  }, LOAD_TIMEOUT_MS);

  win.webContents.once('did-finish-load', () => {
    clearTimeout(loadTimer);
    loadTimer = null;
    if (!win.isDestroyed()) win.show();
  });

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    console.error('Screen Call page load failed:', errorCode, errorDescription, validatedURL);
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
    showLoadError(win, errorDescription || `Код ошибки: ${errorCode}`);
    if (!win.isVisible()) win.show();
  });

  win.on('closed', () => {
    if (loadTimer) clearTimeout(loadTimer);
  });

  win.loadURL(APP_URL).catch((error) => {
    console.error('Screen Call loadURL failed:', error);
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
    showLoadError(win, error.message);
    if (!win.isVisible()) win.show();
  });

  return win;
}

app.whenReady().then(() => {
  app.setName('Screen Call');

  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      callback(['media', 'display-capture', 'notifications'].includes(permission));
    }
  );

  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission) => {
      return ['media', 'display-capture', 'notifications'].includes(permission);
    }
  );

  session.defaultSession.setDisplayMediaRequestHandler(
    async (request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 1, height: 1 },
          fetchWindowIcons: false
        });

        const screenSource = sources.find((source) =>
          String(source.id).startsWith('screen:')
        );

        const selectedSource = screenSource || sources.find((source) =>
          String(source.id).startsWith('window:')
        );

        if (!selectedSource) {
          console.error('Screen capture: no desktop/window sources available');
          callback({});
          return;
        }

        console.log('Screen capture source selected:', selectedSource.id);

        const response = { video: selectedSource };

        if (request.audioRequested && process.platform === 'win32') {
          response.audio = 'loopback';
        }

        callback(response);
      } catch (error) {
        console.error('Screen capture setup failed:', error);
        callback({});
      }
    }
  );

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
