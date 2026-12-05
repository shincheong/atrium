/* Atrium note templates: a categorised library written in a tiny markup, plus a searchable gallery */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic;
/* markup: "# h1" "## h2" "### h3" "- bullet" "1. numbered" "[] todo" "[x] done" "> quote" "! callout"
   ">> Toggle title | body" "|a|b|c|" table rows "---" divider; {today} {week} {month} {year} are filled in */
const fill = s => { const td = D.today(), d = D.parse(td); return s.replace(/\{today\}/g, D.long(td)).replace(/\{week\}/g, 'Week of ' + D.short(D.sow(td, S.settings.weekStart ?? 1))).replace(/\{month\}/g, D.MONL[d.getMonth()] + ' ' + d.getFullYear()).replace(/\{year\}/g, String(d.getFullYear())); };
F.tplBlocks = src => {
  const out = []; const lines = fill(src).split('\n'); const b = (t, h, x = {}) => out.push({ id: F.uid('b'), t, h: h == null ? '' : esc(h).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), ...x });
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) { const prev = out[out.length - 1]; const nx = lines.slice(i + 1).find(l => l.trim()); if (prev && /^h[123]$/.test(prev.t) && (!nx || /^#/.test(nx.trim()))) b('p', ''); continue; }
    const ind = Math.floor((raw.match(/^\s*/)[0].length) / 2), s = raw.trim(); let m;
    if ((m = s.match(/^(#{1,3})\s+(.*)/))) b('h' + m[1].length, m[2]);
    else if ((m = s.match(/^\[( |x)?\]\s?(.*)/i))) b('todo', m[2], { ck: (m[1] || '').toLowerCase() === 'x', ind });
    else if ((m = s.match(/^-(?:\s+(.*))?$/))) b('ul', m[1] || '', { ind });
    else if ((m = s.match(/^\d+\.(?:\s+(.*))?$/))) b('ol', m[1] || '', { ind });
    else if ((m = s.match(/^>>\s+([^|]*)\|?(.*)/))) b('toggle', m[1].trim(), { body: esc(m[2].trim()) });
    else if ((m = s.match(/^>(?:\s+(.*))?$/))) b('quote', m[1] || '');
    else if ((m = s.match(/^!(?:\s+(.*))?$/))) b('callout', m[1] || '');
    else if (s === '---') out.push({ id: F.uid('b'), t: 'divider' });
    else if (/^\|.*\|$/.test(s)) { const rows = []; while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) { rows.push(lines[i].trim().slice(1, -1).split('|').map(c => esc(c.trim()))); i++; } i--; out.push({ id: F.uid('b'), t: 'table', rows }); }
    else b('p', s);
  }
  out.forEach(x => { if (!x.ind) delete x.ind; });
  return out.length ? out : [{ id: F.uid('b'), t: 'p', h: '' }];
};
const T = (id, name, cat, icon, desc, src) => ({ id, name, cat, icon, desc, src, blocks: () => F.tplBlocks(src) });
F.TEMPLATE_CATS = ['Everyday', 'Work', 'Planning', 'Journal', 'Study', 'Creative', 'Health', 'Home & life'];
F.TEMPLATES = [
  T('blank', 'Blank page', 'Everyday', 'note', 'Start from nothing', ''),
  T('quick', 'Quick note', 'Everyday', 'pen', 'A dated scratchpad', '! {today}\n\n'),
  T('checklist', 'Checklist', 'Everyday', 'tasks', 'A simple list to tick off', '[] \n[] \n[] '),
  T('pros', 'Pros and cons', 'Everyday', 'flag', 'Weigh up a choice', '## The question\n\n|Pros|Cons|\n| | |\n| | |\n| | |\n## Gut feeling\n\n## Decision'),
  T('ideas', 'Brainstorm', 'Everyday', 'bulb', 'Get every idea out, then sort', '! Rule: no bad ideas until the timer goes off.\n## Prompt\n\n## Ideas\n- \n- \n- \n## Most promising\n1. \n2. \n3. \n## Next step\n[] '),
  T('meeting', 'Meeting notes', 'Work', 'user', 'Attendees, notes, decisions, actions', '### Attendees\n- \n### Agenda\n1. \n### Notes\n\n### Decisions\n- \n### Action items\n[] '),
  T('agenda', 'Meeting agenda', 'Work', 'list', 'Send before the meeting', '! Goal of this meeting, in one sentence.\n|Time|Topic|Owner|\n|5 min|Check-in| |\n|20 min| | |\n|5 min|Wrap-up and actions| |\n### Pre-reading\n- \n### Questions to answer\n- '),
  T('oneone', 'One-on-one', 'Work', 'user', 'Recurring 1:1 with a manager or report', '## {today}\n### How are things?\n\n### Wins since last time\n- \n### Blockers\n- \n### Feedback, both ways\n\n### Growth and goals\n\n### Actions\n[] '),
  T('standup', 'Daily stand-up', 'Work', 'sun', 'Yesterday, today, blockers', '## {today}\n### Yesterday\n- \n### Today\n[] \n### Blockers\n- '),
  T('retro', 'Retrospective', 'Work', 'reset', 'What went well, what to change', '## Sprint or project\n\n|Went well|Didn\'t go well|To try next|\n| | | |\n| | | |\n### Shout-outs\n- \n### Actions\n[] '),
  T('brief', 'Project brief', 'Work', 'rocket', 'Goals, scope, milestones, risks', '! Why this matters, in two sentences.\n## Goals\n- \n## Scope\n### In\n- \n### Out\n- \n## Milestones\n|Milestone|Owner|Date|\n| | | |\n| | | |\n## Risks\n- '),
  T('kickoff', 'Project kickoff', 'Work', 'flag', 'Align everyone on day one', '## Project\n\n### Team and roles\n|Person|Role|\n| | |\n### Success looks like\n- \n### Timeline\n- \n### How we work\n- Check-ins:\n- Tools:\n### Open questions\n[] '),
  T('prd', 'Product spec', 'Work', 'layout', 'Problem, users, requirements', '## Problem\n\n## Who it\'s for\n\n## Goals and non-goals\n- \n## Requirements\n|Requirement|Priority|Notes|\n| |Must| |\n| |Should| |\n## User flow\n1. \n## Open questions\n[] \n## Launch plan\n'),
  T('status', 'Weekly status update', 'Work', 'tasks', 'Share progress with your team', '## {week}\n! Overall: on track / at risk / off track\n### Done this week\n- \n### Next week\n- \n### Risks and asks\n- '),
  T('postmortem', 'Post-mortem', 'Work', 'archive', 'Learn from what went wrong', '! Blameless: focus on systems, not people.\n## Summary\n\n## Timeline\n|Time|What happened|\n| | |\n## Impact\n\n## Root causes\n- \n## What went well\n- \n## Actions\n[] '),
  T('client', 'Client call', 'Work', 'briefcase', 'Capture needs and next steps', '## Client\n\n### Their goals\n- \n### Pain points\n- \n### Budget and timing\n\n### What we promised\n[] \n### Follow-up email sent\n[] '),
  T('interview', 'Interview scorecard', 'Work', 'user', 'Fair, structured candidate notes', '## Candidate · Role\n|Skill|Score 1–5|Evidence|\n|Craft| | |\n|Communication| | |\n|Problem solving| | |\n|Collaboration| | |\n### Strengths\n- \n### Concerns\n- \n### Recommendation\n'),
  T('swot', 'SWOT analysis', 'Work', 'target', 'Strengths, weaknesses, opportunities, threats', '|Strengths|Weaknesses|\n| | |\n| | |\n|Opportunities|Threats|\n| | |\n| | |\n## So what?\n'),
  T('okrs', 'Quarterly goals (OKRs)', 'Work', 'target', 'Objectives with measurable results', '## Objective 1\n|Key result|Start|Target|Now|\n| | | | |\n| | | | |\n## Objective 2\n|Key result|Start|Target|Now|\n| | | | |\n## Not doing this quarter\n- '),
  T('decision', 'Decision log', 'Planning', 'flag', 'Record what you chose and why', '## Decision\n\n## Context\n\n## Options considered\n>> Option A | Pros, cons\n>> Option B | Pros, cons\n## Outcome and owner\n'),
  T('matrix', 'Decision matrix', 'Planning', 'table', 'Score options against criteria', '|Criteria (weight)|Option A|Option B|Option C|\n|Cost (3)| | | |\n|Time (2)| | | |\n|Quality (3)| | | |\n|Risk (1)| | | |\n|**Total**| | | |\n## Choice\n'),
  T('eisenhower', 'Eisenhower matrix', 'Planning', 'layout', 'Urgent vs important', '|Urgent and important · Do|Important, not urgent · Schedule|\n| | |\n| | |\n|Urgent, not important · Delegate|Neither · Drop|\n| | |\n| | |'),
  T('dayplan', 'Daily planner', 'Planning', 'sun', 'Time blocks and top three', '## {today}\n### Top three\n[] \n[] \n[] \n### Time blocks\n|Time|Plan|\n|8:00| |\n|10:00| |\n|12:00|Lunch|\n|14:00| |\n|16:00| |\n### Notes\n'),
  T('weekplan', 'Weekly planner', 'Planning', 'cal', 'Plan the week ahead', '## {week}\n! The one thing that would make this week a success:\n### Priorities\n[] \n[] \n[] \n|Mon|Tue|Wed|Thu|Fri|\n| | | | | |\n### Errands\n[] \n### Weekend\n'),
  T('monthplan', 'Monthly plan', 'Planning', 'cal', 'Themes and goals for the month', '## {month}\n### Theme\n\n### Goals\n[] \n[] \n### Key dates\n- \n### Habits to focus on\n- '),
  T('goal', 'Goal breakdown', 'Planning', 'target', 'From big goal to next action', '## Goal\n\n### Why it matters\n\n### How I\'ll know it\'s done\n\n### Milestones\n1. \n2. \n3. \n### Next actions\n[] \n### Obstacles and plans\n|If…|Then I will…|\n| | |'),
  T('trip', 'Trip planner', 'Planning', 'plane', 'Itinerary, packing, budget', '## Itinerary\n|Day|Plan|Booked|\n|1| | |\n|2| | |\n|3| | |\n## Packing\n[] Passport\n[] Chargers\n[] \n## Budget\n'),
  T('event', 'Event planner', 'Planning', 'star', 'Parties, launches, gatherings', '## Event · Date · Place\n### Guest list\n|Name|RSVP|\n| | |\n### To do\n[] Book venue\n[] Send invites\n[] \n### Food and drink\n- \n### Budget\n|Item|Cost|\n| | |'),
  T('moving', 'Moving house', 'Planning', 'home', 'Checklist for a move', '### Six weeks before\n[] Book movers\n[] Declutter\n### Two weeks before\n[] Change address with bank and post\n[] Arrange internet\n### Moving day\n[] Meter readings\n[] Keys handed over\n### After\n[] Update address everywhere'),
  T('journal', 'Daily journal', 'Journal', 'sun', 'Gratitude, top three, reflection', '### Grateful for\n- \n### Top three for today\n[] \n[] \n[] \n### Notes\n\n! How did today go?'),
  T('morning', 'Morning pages', 'Journal', 'coffee', 'Three pages, no editing', '! Write without stopping. Nobody reads this but you.\n'),
  T('evening', 'Evening reflection', 'Journal', 'moon', 'Close the day kindly', '### What went well today\n- \n### What I learned\n\n### What I\'d do differently\n\n### Tomorrow\'s first task\n[] '),
  T('gratitude', 'Gratitude log', 'Journal', 'heart', 'Three good things', '## {today}\n1. \n2. \n3. \n### Someone I want to thank\n'),
  T('weekly', 'Weekly review', 'Journal', 'cal', 'Wins, lessons, next priorities', '## Wins\n- \n## What got stuck\n- \n## Lessons\n\n## Next week\'s priorities\n[] \n[] \n[] '),
  T('monthly', 'Monthly review', 'Journal', 'archive', 'Look back on the month', '## {month}\n### Highlights\n- \n### Goals: how did I do?\n|Goal|Result|\n| | |\n### What drained me\n- \n### What energised me\n- \n### Next month\n[] '),
  T('yearly', 'Year in review', 'Journal', 'star', 'Reflect and set intentions', '## {year}\n### Best moments\n- \n### Hardest moments\n- \n### Things I\'m proud of\n- \n### Lessons\n- \n### Word for next year\n\n### Intentions\n[] '),
  T('mood', 'Mood check-in', 'Journal', 'heart', 'Name it to tame it', '### Mood (1–10)\n\n### Feeling words\n- \n### What\'s behind it\n\n### What would help right now\n[] '),
  T('lecture', 'Lecture notes', 'Study', 'cap', 'Course, topic, key points', '## Course · Lecture\n### Key points\n- \n### Definitions\n|Term|Meaning|\n| | |\n### Questions\n- \n### Summary in three sentences\n'),
  T('cornell', 'Cornell notes', 'Study', 'cap', 'Cues, notes, summary', '# Topic\n|Cues & questions|Notes|\n| | |\n| | |\n| | |\n### Summary\n'),
  T('reading', 'Reading notes', 'Study', 'book', 'Summary, key ideas, quotes', '> Author · Year\n## Summary\n\n## Key ideas\n1. \n## Quotes\n> \n## How I\'ll use this\n'),
  T('research', 'Research paper', 'Study', 'note', 'Notes on an academic paper', '## Citation\n\n### Question\n\n### Method\n\n### Findings\n- \n### Limitations\n- \n### Relevance to my work\n'),
  T('studyplan', 'Study plan', 'Study', 'cal', 'Topics, sessions, exam date', '! Exam date:\n|Topic|Confidence 1–5|Sessions|\n| | | |\n| | | |\n### This week\n[] \n[] \n### Resources\n- '),
  T('revision', 'Exam revision', 'Study', 'target', 'Active recall and practice', '## Subject\n>> Question 1 | Answer\n>> Question 2 | Answer\n>> Question 3 | Answer\n### Weak spots\n- \n### Past papers\n[] '),
  T('flashcards', 'Flashcards', 'Study', 'gallery', 'Click a card to reveal the answer', '>> Front of card | Back of card\n>> Front of card | Back of card\n>> Front of card | Back of card\n>> Front of card | Back of card'),
  T('language', 'Language learning', 'Study', 'globe', 'Vocabulary and practice', '## Language · {week}\n|Word|Meaning|Example|\n| | | |\n| | | |\n### Grammar point\n\n### Practice done\n[] Listening\n[] Speaking\n[] Writing'),
  T('essay', 'Essay outline', 'Study', 'pen', 'Thesis, arguments, evidence', '## Thesis\n\n## Introduction\n\n## Argument 1\n- Evidence:\n## Argument 2\n- Evidence:\n## Counterargument\n\n## Conclusion\n'),
  T('blog', 'Blog post', 'Creative', 'pen', 'Hook, sections, call to action', '# Working title\n! Who is this for, and what will they get from it?\n## Hook\n\n## Section one\n\n## Section two\n\n## Takeaway\n\n### Before publishing\n[] Headline options\n[] Images\n[] Proofread'),
  T('story', 'Story outline', 'Creative', 'book', 'Three-act structure', '## Premise\n\n## Act one · Setup\n- \n## Act two · Confrontation\n- \n## Act three · Resolution\n- \n## Themes\n- '),
  T('character', 'Character profile', 'Creative', 'user', 'Who they are and what they want', '## Name\n|Age|Role|Look|\n| | | |\n### Wants\n\n### Needs\n\n### Fear\n\n### Voice and quirks\n- \n### Arc\n'),
  T('video', 'Video script', 'Creative', 'camera', 'Scenes, lines and shots', '## Title · Length\n|Scene|Shot|Script|\n|1| | |\n|2| | |\n|3| | |\n### B-roll\n- \n### Music\n'),
  T('podcast', 'Podcast episode', 'Creative', 'music', 'Guest, questions, show notes', '## Episode · Guest\n### Intro\n\n### Questions\n1. \n2. \n3. \n### Show notes\n- \n[] Recorded\n[] Edited\n[] Published'),
  T('content', 'Content calendar', 'Creative', 'cal', 'Plan posts across channels', '|Date|Channel|Idea|Status|\n| | | |Draft|\n| | | |Draft|\n| | | |Draft|\n### Ideas bank\n- '),
  T('critique', 'Design critique', 'Creative', 'palette', 'Structured feedback on work', '## What we\'re reviewing\n\n### What\'s working\n- \n### Questions\n- \n### Suggestions\n- \n### Decisions\n[] '),
  T('workout', 'Workout log', 'Health', 'dumbbell', 'Sets, reps and how it felt', '## {today}\n|Exercise|Sets × reps|Weight|\n| | | |\n| | | |\n| | | |\n### Cardio\n\n### Energy (1–10)\n'),
  T('meals', 'Meal plan', 'Health', 'coffee', 'A week of meals and a shopping list', '|Day|Breakfast|Lunch|Dinner|\n|Mon| | | |\n|Tue| | | |\n|Wed| | | |\n|Thu| | | |\n|Fri| | | |\n|Sat| | | |\n|Sun| | | |\n### Shopping list\n[] '),
  T('recipe', 'Recipe', 'Health', 'coffee', 'Ingredients and method', '## Serves · Time\n### Ingredients\n- \n- \n### Method\n1. \n2. \n### Notes\n'),
  T('health', 'Doctor visit', 'Health', 'heart', 'Questions before, answers after', '## Appointment · Date\n### Symptoms and since when\n- \n### Questions to ask\n[] \n### What the doctor said\n\n### Follow-up\n[] '),
  T('habitplan', 'Habit plan', 'Health', 'flame', 'Make a habit easy to start', '## Habit\n### Cue\n\n### Tiny version (two minutes)\n\n### Reward\n\n### Track it\n[] Add it to Habits in Atrium'),
  T('budget', 'Monthly budget', 'Home & life', 'cart', 'Income, spending, savings', '## {month}\n|Category|Planned|Actual|\n|Rent| | |\n|Food| | |\n|Transport| | |\n|Fun| | |\n|Savings| | |\n### Notes\n'),
  T('grocery', 'Grocery list', 'Home & life', 'cart', 'Grouped by aisle', '### Produce\n[] \n### Dairy\n[] \n### Pantry\n[] \n### Household\n[] '),
  T('packing', 'Packing list', 'Home & life', 'plane', 'Never forget the charger', '### Documents\n[] Passport\n[] Tickets\n### Clothes\n[] \n### Toiletries\n[] \n### Tech\n[] Chargers\n[] Adapter'),
  T('home', 'Home maintenance', 'Home & life', 'home', 'Seasonal jobs around the house', '|Task|How often|Last done|\n|Clean aircon filters|Quarterly| |\n|Descale kettle|Monthly| |\n|Check smoke alarm|Yearly| |\n### Contacts\n- Plumber:\n- Electrician:'),
  T('gifts', 'Gift ideas', 'Home & life', 'heart', 'Keep track all year', '|Person|Occasion|Idea|Budget|Bought|\n| | | | | |\n| | | | | |'),
  T('books', 'Book log', 'Home & life', 'book', 'Books read and to read', '### Reading now\n- \n### Want to read\n[] \n### Finished\n|Title|Author|Rating|\n| | | |'),
  T('watch', 'Watch list', 'Home & life', 'eye', 'Films and shows', '### To watch\n[] \n### Watched\n|Title|Rating|Notes|\n| | | |'),
  T('bucket', 'Bucket list', 'Home & life', 'star', 'Things to do in this life', '[] \n[] \n[] \n[] \n[] '),
  T('contacts', 'People notes', 'Home & life', 'user', 'Remember what matters to people', '## Name\n- Birthday:\n- Partner, kids, pets:\n- Likes:\n### Last caught up\n\n### Follow up on\n[] ')
];
F.allTemplates = () => [...F.TEMPLATES, ...F.userTemplates().map(t => ({ ...t, cat: 'Yours', desc: 'Your saved template' }))];
/* template gallery */
F.templateGallery = (def = {}) => {
  let cat = 'All', q = '';
  const m = F.modal(`<div class="row" style="flex-wrap:nowrap"><h3 style="flex:1">${ic('layout')} Templates</h3><label class="srch" style="width:min(260px,45vw)">${ic('search')}<input class="inp sm" id="tgq" placeholder="Search templates" style="padding-left:32px" autofocus></label></div>
    <div class="seg" id="tgc" style="overflow-x:auto;flex-wrap:nowrap;max-width:100%"></div><div id="tgl" class="tgl"></div>
    <div class="mf"><span class="small muted" style="margin-right:auto">Save any note as a template from its ⋯ menu.</span><button class="btn" data-x>Close</button></div>`, 'lg');
  const draw = () => {
    const cats = ['All', ...F.TEMPLATE_CATS, ...(F.userTemplates().length ? ['Yours'] : [])];
    m.querySelector('#tgc').innerHTML = cats.map(c => `<button class="${c === cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    const ql = q.toLowerCase();
    const list = F.allTemplates().filter(t => (cat === 'All' || t.cat === cat) && (!ql || (t.name + ' ' + (t.desc || '') + ' ' + t.cat).toLowerCase().includes(ql)));
    m.querySelector('#tgl').innerHTML = list.length ? list.map(t => `<button class="tgi" data-t="${esc(t.id)}"><span class="tgic">${ic(t.icon || 'note')}</span><span style="min-width:0"><b>${esc(t.name)}</b><small>${esc(t.desc || '')}</small></span><em>${esc(t.cat)}</em></button>`).join('') : '<p class="muted">No templates match.</p>';
  };
  m.querySelector('#tgq').oninput = e => { q = e.target.value; draw(); };
  m.querySelector('#tgc').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; draw(); } };
  m.querySelector('#tgl').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { F.closeLayer(); F.newNote(def, b.dataset.t); } };
  m.querySelector('[data-x]').onclick = F.closeLayer;
  draw();
};
}
