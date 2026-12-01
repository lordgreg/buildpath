local json = require("dkjson")
local args = { unpack(arg) }
local spike = assert(os.getenv("POB2_SPIKE"))
local contractFile = assert(io.open(spike .. "/contract.json", "r"))
local contract = assert(json.decode(contractFile:read("*a")))
contractFile:close()
assert(jit.version == "LuaJIT " .. contract.runtime.luajit, jit.version)
assert(require("lua-utf8").version == contract.runtime.luaUtf8, "Unexpected lua-utf8")
dofile("HeadlessWrapper.lua")
assert(build, "PoB2 failed to boot")

local function snapshot()
  local calcs = build.calcsTab
  local player = calcs.mainEnv.player
  local minion = calcs.mainEnv.minion
  local out = calcs.mainOutput
  local skill = player.mainSkill.activeEffect.grantedEffect.name
  local groups, nodes, slots = {}, {}, {}
  for _, group in ipairs(build.skillsTab.socketGroupList) do
    local gems = {}
    for _, gem in ipairs(group.gemList) do
      gems[#gems + 1] = {
        id = gem.gemId, name = gem.nameSpec, level = gem.level, quality = gem.quality,
        enabled = gem.enabled, minion = gem.skillMinion, minionSkill = gem.skillMinionSkill,
      }
    end
    groups[#groups + 1] = { slot = group.slot, source = group.source, enabled = group.enabled, gems = gems }
  end
  for id in pairs(build.spec.allocNodes) do nodes[#nodes + 1] = id end
  table.sort(nodes)
  for _, slot in ipairs(build.itemsTab.orderedSlots) do
    local item = build.itemsTab.items[slot.selItemId]
    if item then slots[slot.slotName] = item.raw end
  end
  local supports = {}
  for _, effect in ipairs(player.mainSkill.effectList) do
    if effect.grantedEffect.support then supports[#supports + 1] = effect.grantedEffect.name end
  end
  table.sort(supports)
  return {
    metrics = {
      life = out.Life, hitDps = out.TotalDPS, speed = out.Speed, spirit = out.Spirit,
      unreservedSpirit = out.SpiritUnreserved, minionHitDps = minion and minion.output.TotalDPS,
    },
    config = build.configTab.input,
    enemyLevel = calcs.mainEnv.enemyLevel,
    tree = build.spec.treeVersion,
    class = build.spec.curClassName,
    level = build.characterLevel,
    group = build.mainSocketGroup,
    skill = skill,
    minionSkill = minion and minion.mainSkill.activeEffect.grantedEffect.name,
    groups = groups, supports = supports, nodes = nodes, slots = slots,
  }
end

local function result(value)
  print("RESULT " .. json.encode(value))
end

if args[1] == "measure" then
  -- Deliberately do not call newBuild() or wipeGlobalCache() between imports.
  for index = 2, #args do
    local path = args[index]
    local file = assert(io.open(path, "r"))
    local xml = file:read("*a")
    file:close()
    loadBuildFromXML(xml, path:match("([^/]+)%.xml$"))
    local state = snapshot()
    local saved = assert(build:SaveDB("round-trip"))
    result({ state = state, saved = saved })
  end
elseif args[1] == "modifiers" then
  local file = assert(io.open(args[2], "r"))
  local xml = file:read("*a")
  file:close()
  loadBuildFromXML(xml, "modifier-control")
  result({ name = "baseline", state = snapshot() })
  for _, name in ipairs({ "supported", "listedUnsupported", "unknown", "candidate" }) do
    local line = contract.modifiers[name]
    local mods, remainder = modLib.parseMod(line)
    loadBuildFromXML(xml, "modifier-" .. name)
    build.configTab.input.customMods = line
    build.configTab:BuildModList()
    build.buildFlag = true
    runCallback("OnFrame")
    result({ name = name, line = line, count = mods and #mods, remainder = remainder, state = snapshot() })
  end
  for _, name in ipairs({ "itemControl", "itemCandidate" }) do
    loadBuildFromXML(xml, name)
    local line = contract.modifiers.candidate
    local raw = "Rarity: RARE\nSynthetic trigger probe\nVoltaic Staff\nQuality: 0\nImplicits: 0\n20% increased Spell Damage"
    if name == "itemCandidate" then raw = raw .. "\n" .. line end
    build.itemsTab:CreateDisplayItemFromRaw(raw)
    build.itemsTab:AddDisplayItem()
    runCallback("OnFrame")
    local evidence
    for _, item in pairs(build.itemsTab.items) do
      for _, mod in ipairs(item.explicitModLines) do
        if mod.line == line then evidence = { count = #mod.modList, remainder = mod.extra } end
      end
    end
    result({ name = name, itemLine = evidence, state = snapshot() })
  end
else
  error("Expected measure or modifiers")
end
