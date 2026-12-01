-- Replay an existing PoB XML without regenerating its gear, gems or tree.
dofile("HeadlessWrapper.lua")

local json = require("dkjson")
local input = assert(io.open(assert(os.getenv("POB_XML")), "rb"))
local xml = input:read("*a")
input:close()
loadBuildFromXML(xml, "benchmark")
assert(not __mainObject__.promptMsg, __mainObject__.promptMsg)

local function nodes()
  local result = {}
  for id, node in pairs(build.spec.allocNodes) do
    result[#result + 1] = {
      id = id,
      name = node.name,
      mastery = build.spec.masterySelections[id],
      ascendancy = node.ascendancyName ~= nil and node.ascendancyName ~= "",
    }
  end
  table.sort(result, function(a, b) return a.id < b.id end)
  return result
end

local treeVersion = os.getenv("POB_TREE_VERSION")
local recipePath = os.getenv("POB_TREE_RECIPE")
local originalTree
local migrate = treeVersion and treeVersion ~= ""
local changeTree = recipePath and recipePath ~= ""
if migrate or changeTree then
  originalTree = { version = build.spec.treeVersion, title = build.spec.title, nodes = nodes() }
end
if migrate then
  assert(treeVersions[treeVersion], "unknown PoB tree version " .. treeVersion)
  build.treeTab:ConvertToVersion(treeVersion, true, false)
  assert(build.spec.treeVersion == treeVersion, "PoB did not activate the requested tree version")
end
if changeTree then
  local recipeFile = assert(io.open(recipePath, "rb"))
  local recipe = assert(json.decode(recipeFile:read("*a")))
  recipeFile:close()
  for _, id in ipairs(recipe.remove) do
    local node = assert(build.spec.allocNodes[id], "unallocated removal " .. id)
    for _, dependent in ipairs(node.depends) do
      assert(not dependent.ascendancyName and dependent.type ~= "ClassStart",
        "recipe would remove a start or ascendancy node")
      assert((build.spec.jewels[dependent.id] or 0) == 0,
        "recipe would remove a socketed jewel at " .. dependent.id)
    end
    build.spec:DeallocNode(node)
  end
  for _, id in ipairs(recipe.add) do
    local node = assert(build.spec.nodes[id], "unknown target " .. id)
    assert(not node.ascendancyName and node.type ~= "Mastery", "unsupported target " .. id)
    build.spec:AllocNode(node)
    assert(node.alloc, "target is disconnected " .. id)
  end
  for _, selection in ipairs(recipe.masteries or {}) do
    local node = assert(build.spec.nodes[selection.node], "unknown mastery node")
    assert(node.type == "Mastery" and not node.alloc and node.path and #node.path == 1,
      "mastery needs an allocated notable in its cluster: " .. selection.node)
    local available = false
    for _, effect in ipairs(node.masteryEffects or {}) do
      if effect.effect == selection.effect then available = true end
    end
    assert(available, "unavailable mastery effect " .. selection.effect)
    for _, effect in pairs(build.spec.masterySelections) do
      assert(effect ~= selection.effect, "duplicate mastery effect " .. selection.effect)
    end
    build.treeTab:SaveMasteryPopup(node, { selValue = { id = selection.effect } })
    assert(node.alloc and build.spec.masterySelections[node.id] == selection.effect,
      "PoB did not allocate the requested mastery")
  end
  if recipe.allocatedNodeCount then
    assert(#nodes() == recipe.allocatedNodeCount, "recipe changed the declared point budget")
  end
end
if migrate or changeTree then
  build.configTab:BuildModList()
  build.calcsTab:BuildOutput()
end

local output = assert(build.calcsTab.mainOutput)
local skill = build.calcsTab.mainEnv.player.mainSkill
local selectedGroup = build.skillsTab.socketGroupList[build.mainSocketGroup]
local stats = {}
for _, key in ipairs({
  "CombinedDPS", "TotalDPS", "TotalDot", "FullDPS", "AverageHit", "Speed", "Duration",
  "CritChance", "CritMultiplier", "PowerCharges", "PowerChargesMin", "PowerChargesMax",
  "ActiveTotemLimit", "TotemsSummoned", "TotemPlacementSpeed", "Life", "EnergyShield",
  "Mana", "ManaUnreserved", "ManaRegen", "ManaCost", "LifeRegen", "EnergyShieldRegen",
  "TotalEHP", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken",
  "LightningMaximumHitTaken", "ChaosMaximumHitTaken", "FireResist", "ColdResist",
  "LightningResist", "ChaosResist", "Str", "Dex", "Int",
}) do
  local value = output[key]
  if type(value) == "number" and value == value and math.abs(value) < math.huge then
    stats[key] = value
  end
end

local shortfalls = {}
for _, group in ipairs(build.skillsTab.socketGroupList) do
  for _, gem in ipairs(group.gemList or {}) do
    if gem.gemData and gem.enabled ~= false then
      for _, attr in ipairs({ "Str", "Dex", "Int" }) do
        local required = gem["req" .. attr] or 0
        if required > stats[attr] then
          shortfalls[#shortfalls + 1] = {
            name = gem.nameSpec, slot = group.slot, groupEnabled = group.enabled ~= false,
            level = gem.level, attribute = attr, required = required, available = stats[attr],
          }
        end
      end
    end
  end
end

local specs = {}
for _, spec in ipairs(build.treeTab.specList) do
  specs[#specs + 1] = { title = spec.title, version = spec.treeVersion }
end

local activeFlasks = {}
for _, slot in ipairs(build.itemsTab.orderedSlots or {}) do
  if slot.slotName:match("^Flask ") and slot.active and (slot.selItemId or 0) > 0 then
    activeFlasks[#activeFlasks + 1] = slot.slotName
  end
end

local xmlOut = os.getenv("POB_XML_OUT")
if xmlOut and xmlOut ~= "" then
  local file = assert(io.open(xmlOut, "wb"))
  assert(file:write(build:SaveDB("benchmark")))
  assert(file:close())
end

print("RESULT " .. json.encode({
  level = build.characterLevel,
  tree = { version = build.spec.treeVersion, title = build.spec.title, nodes = nodes() },
  originalTree = originalTree,
  specs = specs,
  config = build.configTab.input,
  activeFlasks = activeFlasks,
  mainSkill = skill.activeEffect.grantedEffect.name,
  skillPart = skill.skillPart,
  skillPartName = skill.skillPartName,
  isTotem = skill.skillFlags.totem == true,
  includedInFullDps = selectedGroup and selectedGroup.includeInFullDPS == true,
  damage = {
    scope = "selected-skill-part",
    source = "player-output",
    sustainedTotalStatus = "UNMEASURED",
  },
  stats = stats,
  shortfalls = shortfalls,
}))
