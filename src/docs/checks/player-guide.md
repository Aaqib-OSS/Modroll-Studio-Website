# Player guide

Checks gives you a character: six ability scores, skills and saving throws, and levels from 1 to 20. Critfall
rolls every die.

## What changes when I install Checks?

- Your first join opens a screen where you make your character.
- You have six ability scores, STR, DEX, CON, INT, WIS and CHA, and 18 skills built on them.
- Some moments call for a skill check: a long leap, tearing free of a cobweb, talking a villager into a better
  price. Hazards such as explosions and fire call for a saving throw.
- Your scores change your body: CON raises your max health, DEX raises your Armor Class.
- You earn character levels as you play, and rest at a campfire to heal.

## What do I need to play?

- Minecraft 1.21.1 with NeoForge, or with Fabric and Fabric API.
- [Critfall](https://modroll.studio/mods/critfall/docs) 0.2.20 or newer.
- Checks on the server and in your own game. A game whose Checks doesn't match the server's is turned away
  when joining and told which version to install.

## What happens when I make my character?

The [character creation](character-creation.md) screen has six pages, with Back and Next:

1. **Species**, such as dwarf, elf or halfling. It sets your size and gives you [traits](traits.md), such as
   darkvision or a resistance.
2. **Background**, such as soldier, miner or farmer. It raises three abilities and gives you two skills and a
   starting kit.
3. **Class**, such as fighter, rogue or wizard. It picks your saving throws, your skill choices and your hit
   die.
4. **Scores**: a standard array, point buy, or dice. Dice rolls are saved the moment they are rolled and shown
   to every player, so asking again never rerolls.
5. **Skills**: the skills you are proficient in.
6. **Confirm**: your character as a short story. Confirm locks it in.

Each list also has Custom: no traits, no bonuses, no kit. What each choice gives is in [presets](presets.md).
Skip keeps the default scores; until you confirm a character, the stat screen has a button that reopens
creation.

## How do skills and checks work?

- A skill's modifier is its ability's modifier, plus your proficiency bonus if you are proficient. See
  [skills](skills.md) and [proficiency](proficiency.md).
- A check rolls a d20 plus the modifier against a DC, and the result shows above your hotbar:

  `Athletics vs DC 12: d20 15 (+2) = 17, success`

- Things that happen all the time never roll; they use a passive score, 10 plus the modifier. Stealth sets how
  close mobs get before they notice you sneaking, Perception spots tripwires.
- Out in the world, checks cover leaping, climbing, tearing free of cobwebs, landing, disarming tripwires,
  searching chests and recalling what you know of a mob. See [exploration](exploration.md).
- Look at a villager, a wandering trader, a piglin or a mob and press G to persuade, deceive, intimidate or
  pickpocket. See [social](social.md).
- Explosions, catching fire, poison, wither, hard knockback and the Warden's darkness call for a saving throw;
  a made save halves what you take, and keeps you from catching fire. See [saves](vanilla-saves.md).
- Die soon after being caught at something, such as pickpocketing in front of an iron golem, and your death
  message tells the story. See [death messages](death-messages.md).

## How do my scores change my body?

- CON adds 2 max health per point of modifier: CON 16 (+3) gives three hearts more.
- DEX adds to your Armor Class: all of it with no chestplate or a leather one, up to +2 in chainmail or gold,
  none in iron, diamond or netherite.
- Your species sets your size.

See [body](body.md).

## How do I heal and level up?

- **Short rest:** use a lit campfire with an empty hand and stay within 3 blocks for about 50 seconds. Taking
  damage, attacking, walking away or a monster coming close breaks it. When it ends you spend Hit Dice to heal;
  you have one per level.
- **Long rest:** sleep through the night. You heal to full and get every Hit Die back.
- **Levels:** vanilla XP and advancements earn character XP, which dying, enchanting or anvils never take
  away. Level 2 comes a few mobs in. Levels add health, and your proficiency bonus rises as you go.
- At levels 4, 8, 12, 16 and 19 you raise one ability by 2 or two by 1. Fighters and rogues get extra ones.
  Choose them in the Level up! panel on the stat screen.

See [rests](rests.md) and [levelling](levelling.md).

## Which keys and commands do I use?

- **K** opens your [stat screen](stat-screen.md): scores, saving throws, skills, health and Armor Class, with a
  breakdown of every bonus.
- **G** opens the social menu for what you're looking at.
- Both are under Controls, Critfall: Checks.
- `/checks roll stealth` rolls a check for your character, `/checks roll stealth 15` against DC 15. Players
  within 16 blocks see the result.
- `/checks get` shows your own scores. On another player or a mob, `/checks get` is op only, unless the
  server turns on `commands.view_others`.

## How does Checks work with the other Modroll mods?

- [Critfall](https://modroll.studio/mods/critfall/docs) rolls every die, and your scores feed its attack
  rolls, damage, saves and Armor Class. Checks needs it.
- [Initiative](https://modroll.studio/mods/initiative/docs): from level 5, fighters, barbarians, monks, paladins
  and rangers attack more than once on their turn, and you can't take a short rest during a fight.
- [Headless Horseman](https://modroll.studio/mods/headless-horseman/docs): the saves against its attacks use
  your Dexterity.

## Can I change the rules?

The server's owner sets them in `config/checks/scores.json`, and `/reload` applies them. Every feature has its
own switch. See [scores config](scores-config.md).

## Where can I read more?

- [Stat screen](stat-screen.md): everything the character sheet shows.
- [Presets](presets.md) and [traits](traits.md): every species, background and class.
- [Levelling](levelling.md): the XP table, Expertise and Extra Attack.
