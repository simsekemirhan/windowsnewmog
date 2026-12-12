'use strict';
// electron-builder yapılandırması. Depo bilgisi GitHub Actions ortam değişkenlerinden alınır;
// değişken yoksa "publish" bölümü atlanır, böylece yerel derleme asla hata vermez.
const repo = process.env.GITHUB_REPOSITORY || '';
const [owner, name] = repo.split('/');

const config = {
  appId: 'com.mog.desktop',
  productName: 'MOG Desktop',
  copyright: 'MOG Desktop',
  directories: { output: 'release', buildResources: 'build' },
  // Yalnızca gerekli dosyalar pakete girer.
  files: [
    'electron/**/*',
    'dist/index.html',
    'build/icon.png',
    'package.json',
    '!**/*.map',
    '!**/*.md',
    '!**/test/**',
  ],
  extraMetadata: { main: 'electron/main.cjs' },
  asar: true,
  compression: 'normal',
  artifactName: 'MOG-Desktop-Setup-${version}.${ext}',
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'build/icon.png',
    requestedExecutionLevel: 'asInvoker', // yönetici yetkisi istenmez
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: 'MOG Desktop',
    deleteAppDataOnUninstall: false,
    runAfterFinish: true,
  },
};

if (owner && name) {
  config.publish = [{ provider: 'github', owner, repo: name, releaseType: 'release' }];
}

module.exports = config;
