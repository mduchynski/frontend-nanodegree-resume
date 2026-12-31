// The link to Steam. Everything here is optional: without Steam, or before you have an app ID, the game just carries on.
/** @param load returns the steamworks.js library. Tests pass a stand-in. */
function connect(appId, load = () => require('steamworks.js')) {
  if (!appId) return { on: false, why: 'No Steam app ID yet', unlock: () => 0 };
  try {
    const lib = load(), api = lib.init(appId);
    return { on: true, lib, unlock: (ids) => ids.filter((id) => { try { return api.achievement.isActivated(id) || api.achievement.activate(id); } catch { return false; } }).length };
  } catch (e) { return { on: false, why: e.message, unlock: () => 0 }; }
}
module.exports = { connect };
