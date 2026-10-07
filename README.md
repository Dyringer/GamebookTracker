# 📖 GameTracker — Gamebook Graph Tracker

> *"Turn to paragraph 147."*
> *You turn to paragraph 147. You have been here before. You died here before.*
> *You have absolutely no idea how you got here this time.*

Sound familiar? Then this app is for you.

GameTracker is your personal cartographer for **gamebooks** — those wonderful "if you open the door, turn to 212" adventures. It draws a map of every paragraph you've read and every choice you've found. It also tracks your stats and inventory, rolls your dice, and tells you how much of the book you've *really* explored.

No more pencil marks in the margins. No more fingers stuck between six pages as "bookmarks". No more cheating. (Well. Less cheating.)

<table>
  <tr>
    <td align="center"><img src=".assets/Screenshot2.png" alt="Desktop layout" width="480"><br><sub>💻 On a PC — map and panel side by side</sub></td>
    <td align="center"><img src=".assets/Screenshot1.png" alt="Mobile layout" width="190"><br><sub>📱 On a phone — map on top, panel below</sub></td>
  </tr>
</table>

---

## ✨ What it can do

- 🗺️ **Map the book as a graph.** Each paragraph is a node and each choice is an arrow. Watch your adventure grow into a beautiful tangled web of bad decisions.
- 🎨 **Color-coded paragraphs**, so you can see at a glance what's what:

  | Color | Meaning |
  |---|---|
  | 🔵 Blue | Start — where it all began (innocently) |
  | ⚫ Almost black | Unexplored — you know it exists, but you haven't been there yet |
  | ⚪ Gray | Explored — been there, read that |
  | 🟢 Green | Victory 🎉 — you did it! |
  | 🔴 Red | Death 💀 — you did *not* do it |
  | 🟡 Yellow | Special ⭐ — something interesting happens here (loot! curses! plot!) |

- 🔁 **Playthroughs.** Died on page 3? Start a new playthrough. The map is shared (the book doesn't change), but each run has its own "where I've been", inventory and notes. Paragraphs visited only in *another* playthrough show up dimmed, so you can tell "I've seen this" from "*this* me has seen this".
- 🎒 **Stats & inventory per paragraph.** HP, gold, keys, that suspicious amulet… Each paragraph remembers what you had when you were there. Going back after a bad decision restores your stuff too. Time travel, basically.
- 📋 **Copy from a previous paragraph.** One click copies your stats and inventory from the paragraph that led here.
- 💎 **Findings.** Note what a paragraph gives or takes (+EQ, -EQ, +STAT, -STAT), then apply it to your inventory with a click. The **Findings list** screen shows every finding in the book, searchable and sortable. Great for answering "wait, where did I get that key?"
- 🎲 **Dice roller.** Proper rolling animation included, for maximum suspense.
- ⚔️ **Combat module** (*Shadow Chaser*-style). Turn-based dice combat bound to your stats. Pick your attack, roll 2d6 and pray.
- 📊 **Real progress tracking.** Tell the app how many paragraphs the book has and it shows how far you've actually got, e.g. `Explored: 87 / 400 · 21%`. Humbling, but honest.
- 📈 **Statistics.** Endings found, deaths (so many deaths), dead ends, unreachable paragraphs and more.
- 🔍 **Jump to a paragraph** by number.
- 📚 **Multiple games.** Track several books at once, each with its own map.
- 💾 **Autosave.** Everything is saved automatically as you go. You can also export a game to a `.json` file and import it later, or on another device.
- 🌍 **Polski / English.**
- 📱💻 **Works on your phone and on your PC.** Track your adventure on the couch, on the train, or hidden under the desk during a meeting. We don't judge.

---

## 🚀 Getting started

1. Open `game_tracker.html` in your browser. That's it. No installation, no account, no dragon to slay first.
2. On the menu screen, create a **New game** and give it a name (probably the book's title).
3. You'll see a single blue node: **Start**. Click it.
4. In the side panel, add the **exits** — the paragraph numbers the book lets you go to — and hit **Save choices**.
5. New paragraphs appear on the map. Click one, read it in your book, add its exits, and keep going.
6. Did you die? Mark the paragraph as **Death** 💀. Did you win? Mark it as **Victory** 🎉. Found a magic sword? Mark it as **Special** ⭐ and add a finding.

Repeat until you've conquered the book (or the book has conquered you).

---

## 📱💻 Phone or PC? Both!

GameTracker runs in any modern browser, so it works on a phone, a tablet, a laptop or a desktop. It has two screen layouts, and you can switch between them any time in ⚙️ Settings → *Layout*:

- **Desktop (side by side)** — the map on the left and the paragraph panel on the right. Ideal for a big screen and a big book. You can adjust how wide the panel is.
- **Mobile (stacked)** — the map on top and the panel below. Ideal for one-handed play while the other hand holds the book open (and a snack).

The book stays on paper. The bookkeeping goes on whatever screen is nearest.

---

## 🧭 Tips & tricks

- **Set the total number of paragraphs** in ⚙️ Settings → *Game*. Usually it's just the number of the last paragraph in the book. Without it, the app can only measure progress against paragraphs you've already discovered, which is a bit like grading yourself on your own exam.
- **Too messy?** Try the other graph layouts in ⚙️ Settings: *Automatic*, *Hierarchical* (neat columns from start to finish) or *Manual* (you're the boss).
- **Lost on the map?** Hit 🎯 to fit everything on the screen, or type a paragraph number in the search box.
- **Paste the paragraph text** into the note field if you want to re-read it later without hunting through the book.
- **Click the counters** in the top-left corner to open the full statistics.
- **Use playthroughs generously.** They cost nothing and keep your "honest run" separate from your "let's just see what's behind that door" run.

---

## 💾 Where are my saves?

Your games are saved automatically:

- if you opened the file straight from your disk → in your **browser's storage**,
- if you're using a hosted version → on **the server**.

⚠️ **Important:** browser storage is not a vault. Clearing your browser data, using private mode or switching browsers can make your saves disappear faster than a hero who opened the wrong chest. **Export your games** now and then (⋮ on a game tile → *Export*) to keep a backup.

---

## ❓ FAQ

**Does it work offline?**
Yes. It's a single HTML file, so it needs no internet.

**Can I use it with any gamebook?**
Any book where you jump between numbered paragraphs: Fighting Fantasy, Lone Wolf, your cousin's homemade dungeon crawl, you name it.

**Will it tell me which choice is the right one?**
No. That's *your* job, brave adventurer. It will, however, remember which choices killed you.

**I deleted a paragraph by accident!**
Paragraphs are cheap. Add it back as an exit from its parent and carry on. (And maybe export a backup next time 😉)

---

## 📜 License

© 2026 Daniel Dyringer. All rights reserved. See [LICENSE](LICENSE) for details.

---

*Now go. Paragraph 1 awaits. Try not to die on page 3 again.* 🗡️
