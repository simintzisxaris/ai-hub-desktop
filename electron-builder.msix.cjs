const pkg = require('./package.json');

module.exports = {
  ...pkg.build,
  artifactName: '${name}-${version}-${arch}.${ext}',
  win: {
    target: [
      {
        target: 'appx',
        arch: ['x64', 'arm64']
      }
    ],
    icon: 'assets/icon.ico'
  },
  appx: {
    identityName: process.env.MSIX_IDENTITY_NAME || '43953XSApps.AIHubbyXS',
    publisher: process.env.MSIX_PUBLISHER || 'CN=2B5B2C0D-99BF-4807-B6DA-76209CA5EE1C',
    publisherDisplayName: 'XSApps',
    applicationId: 'AIHubByXS',
    displayName: 'AI Hub by XS',
    languages: ['en-US', 'el-GR', 'fr-FR', 'de-DE', 'es-ES'],
    capabilities: ['internetClient', 'microphone']
  }
};
