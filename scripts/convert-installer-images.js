const { Jimp } = require('jimp');

async function convert() {

  // Sidebar — 164x314
  const sidebar = new Jimp({ width: 164, height: 314, color: 0x0D9488FF });
  const sidebarLogo = await Jimp.read('src/assets/images/logo-icon.png');
  sidebarLogo.resize({ w: 140, h: 140 });
  sidebar.composite(sidebarLogo, 12, 87);
  await sidebar.write('src/assets/installer/installer-sidebar.bmp');

  const header = new Jimp({ width: 150, height: 57, color: 0xFFFFFFFF });
  const headerLogo = await Jimp.read('src/assets/images/logo-icon.png');
  headerLogo.resize({ w: 50, h: 50 });
  header.composite(headerLogo, 5, 4);
  await header.write('src/assets/installer/installer-header.bmp');

}

convert().catch(console.error);