-- pob_driver.lua - load one PoB build XML and emit the metrics a gate needs.
--
-- Run from the pinned PoB `src/` directory, with LuaJIT and lua-utf8:
--
--   POB_XML=/abs/build.xml luajit /abs/pob_driver.lua
--
-- Environment:
--   POB_XML    build XML to load (required)
--   POB_OUT    write the JSON report to this path as well as stdout (optional)
--   POB_DEBUG  print per-group gem diagnostics (optional)
--
-- Prints exactly one `RESULT {json}` line. A build PoB refuses to load prints
-- `RESULT {"ok":false,...}` and exits 1; nothing is estimated.
--
-- What is reported:
--   class, ascendancy, level, main skill and every gem with its level/quality
--   passive node count and the ids the XML asked for but PoB did not allocate
--   unresolved items (no base type) and unresolved gems (unknown gem id)
--   offence: dps (player or minion, with the source), combined/total/dot,
--            average hit, crit chance and multiplier, speed
--   defence: life, energy shield, ward, EHP, physical max hit, the four resists
--   resources: mana cost, unreserved mana, Str/Dex/Int
--
-- PoB-specific access lives here so `pob_calc.py` stays a thin, testable CLI.

dofile("HeadlessWrapper.lua")

local dkjson = require("dkjson")

local xmlPath = assert(os.getenv("POB_XML"), "POB_XML is not set")
local outPath = os.getenv("POB_OUT")

local function writeOut(text)
  if outPath then
    local handle = assert(io.open(outPath, "w"))
    handle:write(text)
    handle:close()
  end
end

local function emit(payload, code)
  local text = "RESULT " .. dkjson.encode(payload)
  writeOut(dkjson.encode(payload, { indent = 2 }))
  print(text)
  os.exit(code or 0)
end

local function readFile(path)
  local handle, error = io.open(path, "rb")
  if not handle then
    emit({ ok = false, error = "cannot read POB_XML: " .. tostring(error) }, 1)
  end
  local text = handle:read("*a")
  handle:close()
  return text
end

local xml = readFile(xmlPath)

local loaded, loadError = pcall(loadBuildFromXML, xml, "pob-driver")
if not loaded then
  emit({ ok = false, error = "PoB failed to load the build: " .. tostring(loadError) }, 1)
end
if __mainObject__.promptMsg then
  emit({ ok = false, error = "PoB prompt: " .. tostring(__mainObject__.promptMsg) }, 1)
end

local output = build.calcsTab and build.calcsTab.mainOutput
if not output then
  emit({ ok = false, error = "PoB produced no calculation output" }, 1)
end

-- The active spec's requested node ids, so a silently dropped node is visible.
local function requestedNodeIds(source)
  local active = tonumber(source:match('<Tree[^>]*activeSpec="(%d+)"') or 1)
  local body = source:match("<Tree[^>]*>(.-)</Tree>")
  local specs = {}
  for nodes in (body or ""):gmatch('<Spec[^>]*nodes="([^"]*)"') do
    specs[#specs + 1] = nodes
  end
  local ids = {}
  for id in (specs[active] or ""):gmatch("[^,]+") do
    ids[#ids + 1] = id:gsub("%s+", "")
  end
  return ids
end

local allocated = {}
for id in pairs(build.spec and build.spec.allocNodes or {}) do
  allocated[tostring(id)] = true
end

local unresolvedNodes = {}
for _, id in ipairs(requestedNodeIds(xml)) do
  if id ~= "" and not allocated[id] then
    unresolvedNodes[#unresolvedNodes + 1] = id
  end
end

local allocatedCount = 0
for _ in pairs(allocated) do
  allocatedCount = allocatedCount + 1
end

local gems, supports, unresolvedGems = {}, {}, {}
for _, group in ipairs(build.skillsTab and build.skillsTab.socketGroupList or {}) do
  for _, gem in ipairs(group.gemList or {}) do
    local gemData = gem.gemData
    local gemName = tostring(gem.nameSpec or "")
    local gemId = tostring(gem.gemId or "")
    -- An empty gem entry is an empty socket group slot, not an unresolved gem.
    if not gemData and (gemName ~= "" or gemId ~= "") then
      unresolvedGems[#unresolvedGems + 1] = gemName ~= "" and gemName or gemId
    end
    if gemName == "" and gemId == "" then
      goto continue
    end
    local isSupport = gemData ~= nil
      and ((gemData.grantedEffect and gemData.grantedEffect.support)
        or (gemData.tags and gemData.tags.support))
    gems[#gems + 1] = {
      name = gemName,
      gemId = gemId,
      level = tonumber(gem.level) or 0,
      quality = tonumber(gem.quality) or 0,
      enabled = gem.enabled ~= false,
      support = isSupport and true or false,
    }
    if isSupport then
      supports[#supports + 1] = gemName
    end
    ::continue::
  end
end

local unresolvedItems, itemCount = {}, 0
for _, item in ipairs(build.itemsTab and build.itemsTab.items or {}) do
  itemCount = itemCount + 1
  if not item.base then
    unresolvedItems[#unresolvedItems + 1] = tostring(item.name or item.baseName or item.id)
  end
end

-- Main skill: the active skill of the selected socket group. `displayLabel` is
-- the group's own label and is the honest fallback when PoB exposes no effect.
local mainSkill, mainGroupLabel = nil, nil
local mainGroup = build.skillsTab
  and build.skillsTab.socketGroupList
  and build.skillsTab.socketGroupList[build.mainSocketGroup or 1]
if mainGroup then
  mainGroupLabel = tostring(mainGroup.displayLabel or "")
  local index = tonumber(mainGroup.mainActiveSkill) or 1
  local display = mainGroup.displaySkillList and mainGroup.displaySkillList[index]
  if display and display.activeEffect and display.activeEffect.grantedEffect then
    mainSkill = display.activeEffect.grantedEffect.name
  end
  mainSkill = mainSkill or mainGroupLabel
end

local function bestDps(out)
  if not out then return 0 end
  return math.max(out.CombinedDPS or 0, out.TotalDPS or 0, out.TotalDot or 0)
end

local minion = build.calcsTab.mainEnv and build.calcsTab.mainEnv.minion
local playerDps = bestDps(output)
local minionDps = minion and bestDps(minion.output) or 0
local dps, dpsSource = playerDps, "player"
if minionDps > playerDps then
  dps, dpsSource = minionDps, "minion"
end

local function number(value)
  if type(value) == "number" then return value end
  return nil
end

-- PoB reports the selected ascendancy class, which some published codes leave
-- at "None" even though ascendancy nodes are allocated. Fall back to the
-- ascendancy the allocated nodes actually belong to, and say which was used.
local ascendancyCounts, ascendancyNodes = {}, 0
for _, node in pairs(build.spec and build.spec.allocNodes or {}) do
  local name = node.ascendancyName
  if name and name ~= "" then
    ascendancyNodes = ascendancyNodes + 1
    ascendancyCounts[name] = (ascendancyCounts[name] or 0) + 1
  end
end
local selectedAscendancy = tostring(build.spec and build.spec.curAscendClassName or "")
local ascendancy, ascendancySource = selectedAscendancy, "selected"
if selectedAscendancy == "" or selectedAscendancy == "None" then
  local bestName, bestCount = nil, 0
  for name, count in pairs(ascendancyCounts) do
    if count > bestCount or (count == bestCount and (bestName == nil or name < bestName)) then
      bestName, bestCount = name, count
    end
  end
  if bestName then
    ascendancy, ascendancySource = bestName, "allocated"
  else
    ascendancy, ascendancySource = "None", "none"
  end
end

local payload = {
  ok = true,
  class = tostring(build.spec and build.spec.curClassName or ""),
  ascendancy = ascendancy,
  ascendancySource = ascendancySource,
  ascendancyNodes = ascendancyNodes,
  level = tonumber(build.characterLevel) or 0,
  mainSkill = mainSkill,
  mainGroupLabel = mainGroupLabel,
  passiveCount = allocatedCount,
  requestedNodeCount = #requestedNodeIds(xml),
  unresolvedNodes = unresolvedNodes,
  gems = gems,
  supports = supports,
  unresolvedGems = unresolvedGems,
  itemCount = itemCount,
  unresolvedItems = unresolvedItems,
  dps = dps,
  dpsSource = dpsSource,
  combinedDps = number(output.CombinedDPS),
  totalDps = number(output.TotalDPS),
  totalDot = number(output.TotalDot),
  averageHit = number(output.AverageHit),
  critChance = number(output.CritChance),
  critMultiplier = number(output.CritMultiplier),
  speed = number(output.Speed),
  life = number(output.Life),
  energyShield = number(output.EnergyShield),
  ward = number(output.Ward),
  ehp = number(output.TotalEHP),
  physicalMaxHit = number(output.PhysicalMaximumHitTaken),
  fireResist = number(output.FireResist),
  coldResist = number(output.ColdResist),
  lightningResist = number(output.LightningResist),
  chaosResist = number(output.ChaosResist),
  manaCost = number(output.ManaCost),
  manaUnreserved = number(output.ManaUnreserved),
  str = number(output.Str),
  dex = number(output.Dex),
  int = number(output.Int),
  minionDps = minionDps,
  minionLife = minion and minion.output and number(minion.output.Life) or nil,
}

if os.getenv("POB_DEBUG") then
  for _, gem in ipairs(gems) do
    print(string.format("DEBUG gem %s level=%d quality=%d support=%s enabled=%s",
      gem.name, gem.level, gem.quality, tostring(gem.support), tostring(gem.enabled)))
  end
  print("DEBUG groups=" .. tostring(build.skillsTab and #(build.skillsTab.socketGroupList or {})))
end

emit(payload, 0)
