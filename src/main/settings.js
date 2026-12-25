const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  mini: 'auto', // 'auto' = only while windows cover the desktop | 'always' | 'off'
  miniBounds: null,
  season: 'auto',
  showTasks: true, // false hides task names and activity, for screen sharing
};

const file = () => path.join(app.getPath('userData'), 'settings.json');
let current = null;

function get() {
  if (!current) {
    try {
      current = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
    } catch {
      current = { ...DEFAULTS };
    }
  }
  return current;
}

function set(changes) {
  current = { ...get(), ...changes };
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(current, null, 2));
}

module.exports = { get, set };
