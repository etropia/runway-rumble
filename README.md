# Runway Rumble
## Run
Needs Node 18+. `npm install && npm run dev`, then open http://localhost:3000. Tests: `npm test`.
To try it alone, open two tabs.
## Play with friends
- Same Wi-Fi: share the "Same Wi-Fi" address printed in the terminal.
- Online (Render free web service): push to GitHub, create a Web Service, build `npm install`, start `npm start`. The server also serves the game, so no separate client host is needed.
## Keys
Space jumps. Pick a walk style at the Pose studio and others will see it.
Chat: press / or Enter, type, then Enter. The speech-bubble button hides the chat.
In the hotel, 1 to 4 (or the round buttons) send love, wave, dance and peace. Friends see you live.
Hotel: right-drag (or left-drag) to turn the camera, scroll to zoom, WASD to walk, Shift to run. Walk up to a section to change that part of your look until the timer ends.
1-5 rate, M mute, F3 FPS and ping.
## Add content
Append rows in `public/config.js` (themes, colors, items). New hair, hat or accessory names also need a shape in `public/avatar.js`.
## Troubleshooting
- Friends can't connect: allow Node through your firewall; guest Wi-Fi often blocks devices from seeing each other.
- Rejoin: refresh the same tab and join with the same code.
- A server restart clears all rooms.

## Install as an app
Open the hosted https link in a browser. Chrome, Edge and Android show an "Install app" button on the start screen, or an install icon in the address bar. On iPhone or iPad use Share, then Add to Home Screen. In Safari on Mac use File, then Add to Dock. Installing needs https, so it works on your Render link but not on a plain same-Wi-Fi address. The app opens fast and full screen, but playing still needs the internet. After you update the game, bump `V` in `public/sw.js` so devices refresh their saved files.

## Phones and tablets
The game detects touch devices and switches to a light mode (lower resolution, no chandelier lights, flat picture cards for far-away displays, items loading in the background). Controls: the round joystick walks, drag anywhere else to look around, pinch to zoom, the big arrow jumps, the smiley opens emotes. Add `?quality=high` to the address to force full quality, or `?quality=low` on a computer to preview the light mode.

## Piano
Walk up to the grand piano in the hotel to get a keyboard. Play with F G H J K L ; ' (white keys) and T Y I O P (black keys), or tap the keys. Friends in the room hear you.

## Hotel controls
B opens the emote menu (kiss, hug, high five and slow dance need you both close and doing the same one; Bonk makes a nearby friend dizzy). The piano is in the lounge at the end of the south corridor: press R next to the bench to sit, play with F G H J K L ; ' and T Y I O P, press R to stand. Nail paint bar and Nail art studio are off the west hall.
