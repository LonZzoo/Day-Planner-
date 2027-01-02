# My Day Planner: upgrades

Online page: My Day Planner (artifact 2a52e5bf-3bdb-4413-bc58-c72701242619)
Rule: after every new feature, update this file and send a new project zip.
Build the single page: npm run single  ->  single/planner.html

## 28 Dec 2026
- Calendar page (month and week, week starts Saturday)
- Plans page (goals, steps, countdowns)
- Settings page (name, planning hours, backup), online sync, new-day reset
- Removed Family, Library, Health, Yoga, Journal and Money; removed sample data
- Appearance: Light, Dark or Auto
- Supabase sync with sign-in, ready to deploy on Vercel (see SETUP.md)
- Year page: year goals, 4 phases × 12 weekly sprints + review weeks, tasks by day (they appear in Today and Calendar)
- Daily musts on Today with a streak: one missed day a week is forgiven, two end it
- Daily musts are now habit cards: own icon, streak and medal (7, 30, 100 days)
- Finishing a habit plays a soft chime with a flame and stars (sound can be turned off)
- "Daily musts" renamed to "Daily habits"; browse past and upcoming days; weekly habits (e.g. every Friday)
- "Why I started": your own reminders and quotes, one at random each time you open the app
- Compact Daily habits, with a Notes grid next to it (below it on phones)
- "Move boxes" on Today: drag the boxes into your own order
- Colour by purpose: warm for energy, blue for focus, teal and green for calm
- Fixed: ticking a task on the Calendar no longer gets undone when it is also on Today
- Install on phone: app icon and install settings, so it opens from the home screen like an app (needs internet)
- Phone reminders: a morning notification with your tasks and habits, then follow-ups while something is open (Settings → Reminders; see supabase/reminders.sql)
