// Heuristic first-guess of category + game flag from an executable name.
// The user can always override per-app; this only seeds a sensible default.
import type { CategoryKey } from '@shared/types'

export interface Classification {
  categoryKey: CategoryKey
  isGame: boolean
}

const GAME_LAUNCHERS = ['steam', 'epicgameslauncher', 'battle.net', 'riotclientservices', 'galaxyclient', 'eadesktop', 'ubisoftconnect']
const KNOWN_GAMES = [
  'leagueoflegends', 'valorant', 'csgo', 'cs2', 'dota2', 'overwatch', 'minecraft', 'javaw',
  'fortnite', 'gta5', 'eldenring', 'cyberpunk2077', 'rocketleague', 'apex', 'r5apex',
  'wow', 'hearthstone', 'destiny2', 'rust', 'palworld', 'helldivers2'
]

const MAP: Array<{ test: RegExp; cat: CategoryKey }> = [
  // work / productivity
  { test: /code|devenv|idea|pycharm|webstorm|rider|clion|sublime|vim|nvim|terminal|powershell|cmd|wt|docker|postman|insomnia|datagrip|android.?studio|unity|unreal/i, cat: 'work' },
  { test: /excel|word|powerpnt|onenote|outlook|teams|slack(?!.*game)|notion|obsidian|jira|confluence|figma|acrobat|winword/i, cat: 'work' },
  // creative
  { test: /photoshop|illustrator|premiere|aftereffects|davinci|resolve|blender|gimp|krita|audacity|ableton|flstudio|obs64|obs|capcut/i, cat: 'creative' },
  // social
  { test: /discord|whatsapp|telegram|signal|skype|messenger|zoom/i, cat: 'social' },
  // browsing
  { test: /chrome|firefox|msedge|edge|brave|opera|arc|vivaldi|safari/i, cat: 'browsing' },
  // study
  { test: /anki|zotero|mendeley|calibre|kindle|coursera|duolingo/i, cat: 'study' }
]

export function classifyApp(exeName: string, displayName: string): Classification {
  const name = exeName.toLowerCase().replace(/\.exe$/, '')
  const hay = `${name} ${displayName.toLowerCase()}`

  if (GAME_LAUNCHERS.some((g) => name.includes(g))) {
    return { categoryKey: 'gaming', isGame: true }
  }
  if (KNOWN_GAMES.some((g) => name.includes(g))) {
    return { categoryKey: 'gaming', isGame: true }
  }
  for (const m of MAP) {
    if (m.test.test(hay)) return { categoryKey: m.cat, isGame: false }
  }
  return { categoryKey: 'other', isGame: false }
}
