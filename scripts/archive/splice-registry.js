// One-off splice: move the inline service registries into lib/service-registry.ps1
const fs = require('fs');

function splice(file, startMarker, endRegex, replacement) {
  let src = fs.readFileSync(file, 'utf8');
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error(`start marker not found in ${file}`);
  const m = src.slice(start).match(endRegex);
  if (!m) throw new Error(`end marker not found in ${file}`);
  const end = start + m.index + m[0].indexOf(m[1]);
  fs.writeFileSync(file, src.slice(0, start) + replacement + src.slice(end));
  console.log(`spliced ${file}`);
}

const dotSource = ". (Join-Path $PSScriptRoot 'lib\\service-registry.ps1')\n\n";

// system-tray.ps1: the [ordered] registry up to $ServiceMenuItems
splice(
  'scripts/system-tray.ps1',
  '$Services = [ordered]@{',
  /\r?\n\}\r?\n\r?\n(\$ServiceMenuItems)/,
  dotSource,
);

// watch-services.ps1: the $services array up to function Test-Port
splice(
  'scripts/watch-services.ps1',
  '$services = @(',
  /\r?\n\)\r?\n\r?\n(function Test-Port)/,
  dotSource +
    "$services = @($Services.Values | ForEach-Object {\n" +
    "  @{ Name = $_.Label; Port = $_.Port; WorkDir = $_.WorkDir; Cmd = $_.Cmd; Log = $_.Log; ErrLog = $_.ErrLog }\n" +
    "})\n\n",
);
