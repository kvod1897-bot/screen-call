const { app, BrowserWindow, session, desktopCapturer } = require('electron');

const APP_URL = 'https://screen-call.onrender.com';

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 600,
    title: 'Screen Call',
    backgroundColor: '#10131c',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadURL(APP_URL);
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

  // Choose a real monitor first. The previous code selected sources[0],
  // which could be the app window instead of the desktop on Windows.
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

        // Windows loopback audio is optional and only requested when the
        // browser asks for audio. Video capture still works without it.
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
