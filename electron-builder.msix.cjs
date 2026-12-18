const pkg = require('./package.json');

module.exports = {
  ...pkg.build,
  win: {
    target: [
      {
        target: 'msix',
        arch: ['x64', 'arm64']
      }
    ],
    icon: 'assets/icon.ico'
  },
  msix: {
    identityName: process.env.MSIX_IDENTITY_NAME || 'XarisSimintzis.AIHubbyXS',
    publisher: process.env.MSIX_PUBLISHER || 'CN=REPLACE_WITH_PARTNER_CENTER_PUBLISHER_ID',
    publisherDisplayName: 'Xaris Simintzis',
    applicationId: 'AIHubByXS',
    displayName: 'AI Hub by XS',
    createMsixupload: true
  }
};
