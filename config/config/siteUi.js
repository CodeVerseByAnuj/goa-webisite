const siteSettings = require("./siteSettings");

function readUiConfig() {
  return { tourUi: siteSettings.getTourUiMode() };
}

function writeUiConfig(next) {
  return siteSettings.writeSettings({ tourUi: next.tourUi === "new" ? "new" : "old" });
}

function getTourUiMode() {
  return siteSettings.getTourUiMode();
}

function toggleTourUiMode() {
  const next = getTourUiMode() === "new" ? "old" : "new";
  return writeUiConfig({ tourUi: next });
}

module.exports = {
  readUiConfig,
  writeUiConfig,
  getTourUiMode,
  toggleTourUiMode
};
