# Changelog

## 0.79.0: sets you can talk to and drag

- New: **say what you want** in a set. Type "put Ada by the door, facing the camera", see the changed room, then press Do it. One Undo takes it back.
- New: **drag on the plan**. Move people, things and cameras by dragging, and turn them with the round handle or the keyboard. Every number box is still there.
- New: **the picture check compares a picture with its set**, so a person painted too big or a missing prop is caught. **Check again** repeats the check on a picture you already have.
- New for AI agents: they can read, look at and suggest changes to a set, and ask **what comes next** and who does it.
- When an AI agent has suggested something, FilmCrafter now says so where it shows the next step.
- Fixed: the next step asked for more pictures when some were already made and waiting for you to choose. Choosing now comes first, and it is free.
- New: **people in a set are drawn**. Someone placed in a set now has a height, and you choose who in the film they are. They appear as a plain figure, and a shot they are in is painted with them at that spot and size. They can move during the story.
- Fixed: with a person in the shot, furniture could come out looking like the set's plain blocks. The model is now told to take the style from your pictures, not from the set view.
- The picture model is now told by name which things the camera sees, so a small one is less likely to be left out.
- Fixed: after an update the home screen went on offering the version that had just been installed.

## 0.78.0: truer sets

- Fixed: a shot's set view now has the film's own shape for every shape the app offers. 21:9, 4:5 and 9:21 films were given a 16:9 view.
- Fixed: in a film that matches its reference pictures, a shot from another angle of a set could come back as the place's own picture. Small close-ups of that picture are now sent instead of all of it.
- Fixed: plain-coloured walls, furniture and 3D models were drawn much too dark in sets and set views. They now have the colour you chose.
- Inside: the set code is now one package (`setkit`) shared with PulseFrame. Nothing looks or works differently because of it.

## 0.77.2: safer with shared projects

- Safer with projects from other people: a take that points to a file outside the project folder is no longer opened for previews and thumbnails. The export already refused it.

## 0.77.1: small fixes

- Fixed: **What the model is told** (Keyframe tab) kept the old words after another set camera was picked for the shot, until the shot was chosen again. What was sent was always right.
- Updated a Linux-only building-block package with a known issue (`zbus`, RUSTSEC-2026-0752). The Windows and Mac apps do not use it.

## 0.77.0: set warnings you can trust

- A set made of flat pictures now warns when a camera sees them from the side, above, below or behind, in Sets and in the shot's **Set view**, before a picture is paid for.
- Fixed: a box room no longer says part of the view "shows nothing the set has" when that part is only its ceiling. The same goes for the sky of any set.
- Fixed: a camera exactly level with a flat picture (seeing it edge-on) stopped the set from being drawn.
- The box room form is laid out in even columns.

## 0.76.0: things that move

- Story events (Sets, **Over the shots**) can now move, turn, remove or bring in 3D things, so a basket can go from the table to the floor and stay there. Box rooms gain a name and a height off the floor for each piece, and a **Small thing**.
- Fixed: after adding a person, camera, picture, model, group or change to a set, the next action failed with "That set isn't in the film" until the set was chosen again.

## 0.75.0: make a box room

- **Make a box room** (in Sets): a 3D room from a few measurements, with a door, a window, simple furniture and five cameras, so a shot can be seen from the sides, the far end and above.

## 0.74.0: the set view holds the camera angle better

- The picture model is told which things in the set are behind the camera or outside the frame, so a description that names them doesn't get them painted in. The keyframe check is told the same, so it no longer asks for them.
- A place picture made from one angle no longer sets the layout of shots seen from a clearly different angle. Say which camera it shows in the Set view panel (the first camera unless changed).

## 0.73.0: the set guides the picture, faster export, and no picture made again without asking

- A picture that fails its check is now only flagged. Before, FilmCrafter made a second one by itself, and it was billed. **Make again with this correction** on the Keyframe tab shows the price first.
- **Set view:** give a shot a camera in one of your sets, and its starting picture is painted from that view, with the props as they are by that shot.
- **Faster export** uses the computer's video chip (Settings, under Light mode; Automatic follows Light mode). Much quicker, a somewhat larger file; the processor is used if the chip does not work.
- In Light mode, big clips get small preview copies for playback. The finished film never uses them.

## 0.72.0: updates from inside the app

- A new **Updates** section in the guide, in all five languages.
- **FilmCrafter can install a newer version itself.** It checks once a day (switch it off in Settings), takes a snapshot of your recent films first, and installs only after you press **Install and restart**. Copies older than this one need installing by hand once.

## 0.71.0: Spanish and Japanese

- **Spanish (Español) and Japanese (日本語)** for the screens and the in-app guide: press the globe on the start screen. The guide's pictures still show the English screens.
- Still in English: messages from the engine, the window's menu bar and example prompts. The translations have not been reviewed by a native speaker.
- A few sentences that were built from pieces are now whole, so they read correctly in every language.

## 0.70.0: the guide, and much more of the app, in Korean and Chinese

- **Connect Claude** (or any program that speaks MCP) from *Studio → Agent Studio → Connect an AI program*. It can look and suggest; it cannot change the film or spend money.
- **The in-app guide** follows the chosen language: Korean and Simplified Chinese as well as English. Its pictures still show the English screens.
- **Now translated:** look and preset names and descriptions, confirmation messages, lists and menus (shortcuts, command palette, transitions, camera, colour, sound and status words) and many status messages.
- Fixed: in Korean or Chinese, "Remove…?" and similar questions showed a plain Continue button instead of a red Remove.
- Still in English: messages from the engine, the menu bar at the top of the window, sample prompts and words that are sent to the models. The translations have not been reviewed by a native speaker.

## 0.69.0: the language button, and the version on the loading screen

- **Language button** (the globe) at the top of the start screen: English, Korean (한국어) or Simplified Chinese (简体中文). Settings → Language still works.
- **The loading screen shows the version** being opened.
- Fixed: in Korean or Chinese, trimming the start of a clip on the cut, deleting a marker with the Delete key, and some approval, credit and status labels did not work.

## 0.68.0: Korean and Simplified Chinese

- **Korean and Simplified Chinese.** Settings has a Language choice, and the app's screens are translated. Preset and look names and descriptions, messages from the engine, the menu bar, some confirmation messages and the guide are still in English. The translations have not yet been reviewed by a native speaker.

## 0.67.0: one map for each scene

- **Scene map.** Breaking down a script now drafts one top-down layout per scene, with a camera for each shot on one side of the line. Move someone once and every shot follows; a move made "from this shot on" carries to the shots after it.
- **Fixed: false "crossed the line" warnings** when the same two people were listed in the other order, and missed ones when the two talking were not the first two listed.
- **Fixed: a shot's floor plan and the automatic continuity rules could put a person on opposite sides** in the same prompt. The floor plan now wins.

## 0.66.5: a sample picture for Live action

- **Live action shows a sample picture** while its look is left on Decide later.

## 0.66.4: look pictures for Stylized 3D and live action

- **Look pictures on New film and in Story.** Stylized 3D shows a picture of the chosen look, and Live action has its own list of photorealistic looks with pictures, or "Decide later".

## 0.66.3: the Voices step waits for the shots

- **The Guide no longer marks Voices done before there are shots.** It says it is waiting for them.

## 0.66.2: Kling version on pinned films, guide updates

- **A pinned Kling model shows its version too** on the price confirmation and model lists.
- **Guide:** who is in a drafted shot, the export extras, lip sync price, the running-render message.

## 0.66.1: shot list and editor fixes

- **The automatic shot list puts the right people in.** Someone described as away is not added, a shot that says "her" keeps that person, and an action shot is named after what happens.
- **Typed text is no longer lost** when the click that leaves the box also changes the shot.
- **Kling shows its version** (Kling 2.6 on Kie.ai).

## 0.66.0: fixes from making a short film

- **A 5-second shot asks for a 5-second take.** The half-second handle turned it into a 10-second take at twice the price.
- **Kie lip sync works in a film with a spending limit.** It now has a price before it has ever run, shown on the confirmation.
- **Prices tell the truth:** a render that will be refused says so before you confirm, a length picked by hand is what gets quoted, the plan quotes five seconds and not the longer take you made last, and the budget note no longer says unpriced models are counted high.
- **Waiting message:** with a spending limit, sending while another render runs now says to wait.
- **Names:** "Maya's Bedroom" keeps a small s, and Kie models show their names, not web page titles.
- **Screens:** the voiceover line text is no longer squeezed into one column of letters, the shot panel tabs stay on top, voice examples have readable names, and a backup file no longer shows as a second story version.
- **The Supervisor flags** an over-the-shoulder shot that lists only one person.
- **ElevenLabs refusals** include what ElevenLabs said.

## 0.65.0: fixes and delivery features from PULSEFRAME

- **Only files inside the film's folder are ever uploaded.** A film from elsewhere could name another file on the computer.
- **A short prompt limit keeps the shot.** Models that take only a few hundred characters could be sent the look without the scene.
- **Expired upload links are not reused**, an upscale that cannot be sent says so, and keys do nothing behind an open window.
- **Prices:** fal HappyWan and token-priced models count the video you send. fal's HappyWan Edit can be used.
- **No text on the picture** (Export, Extras) makes a copy without titles or captions.
- **+ Chapter title** adds a thin gold title under On-screen text.
- **The upscale window remembers** the tool and size you used last.
- **DaVinci Resolve gets the shot-by-shot timeline** as a second file.
- **The Video Director's model list is in the installer again.** It was missing from the installed app.
- **Security:** pypdf 7.4.2 clears advisory CVE-2026-150312.

## Unreleased

### Fixed
- AI and advice: every card's text was squeezed into a 52 px column (it reused the Pacing sheet's list, which reserves that column for a label). Cards now use the full width, and the Go to buttons look like buttons.
- The kind-of-film cards now fit narrow side panels (one column) as well as wide dialogs (up to four across).
- Walk cycles and Pose picture say what they need (a cycle name first; a pose picture is optional).
- Video Director's price now counts the seconds the app actually asks for (shot length plus a half-second trimming handle, rounded up), so it matches the bill.
- Kling 4.5 Preview on Kie.ai is recorded as verified: one real 3 s shot at 480p was asked as 4 s, cost 35.2 credits (about $0.18), came back 848x480 with sound.
- The packaged app refused the film-look calls (kind of film: Live action, Anime, 2D Cartoon, Stylized 3D), so the picker never showed. The film door now allows them.
- Video Director and the other new advice screens said "That isn't a FilmCrafter film" when opened from the Studio, which holds the film's render folder. They now find the film from either folder.
- New test: every film action a screen uses must be allowed by the Rust side (the mock-backend tests cannot see that).

## Unreleased

Fixed:
- **Kie.ai stopped listing Seedance 2** (December 2026). Simple Mode on Kie.ai now uses **Kling 3.0 Omni**, which also works from your character and place references. Asking for Seedance by name uses fal.ai when you have a key, and otherwise says Kie.ai no longer lists it.
- A Kie.ai model that Kie no longer lists is never sent; the message names it, says nothing was sent or charged, and points to Routing.
- When Kie.ai or fal.ai can't be reached, a model's saved settings are still used, with a note saying they are more than a week old, instead of the render stopping. A model list that fails to load is no longer mistaken for every model being withdrawn.
- **Adding the nine action shots is all or nothing.** If it stopped part-way (a full disk, an error in one beat), the shots already added stayed and a second try added nine more. They are now taken out again (moved to the removed folder, never deleted) and the plan stays unapplied.
- **Clearing out unused pictures no longer overwrites a job update.** It used to rewrite the job list without the lock the renderer uses, so a render finishing at that moment could lose its result; it now changes job states under the same lock.

New:
- **Stylized 3D film look.** On the New film screen and in Story, *Stylized 3D* joins Anime and 2D Cartoon: pick one of twelve 3D looks (Stylized 3D, Feature animation, Cel-shaded, Clay-look, Vinyl toy, Papercraft, Low-poly, Painterly, Cozy diorama, Anime-inspired 3D, Stop-motion-look, Semi-realistic). It writes that look into Rules & style like the drawn ones, so Cast, World, shots and pictures start from it. The nine-beat Action scene boards stay for drawn animation only. Switching between Anime, 2D Cartoon and Stylized 3D swaps the look note and never touches pictures already made. Live action is the existing *Live action or other* choice. A test checks the look is the same in Simple and Studio mode.
- **Pose and stance pictures.** On an animation plan that has been added to the film, a beat can take a picture of the body position it should show (*Pose picture…*). It is checked like any drawing, goes with that one shot only, and says: match the position, not the colours, style or face. Removing it takes it away again. Nothing is rendered or charged.
- **Walk-cycle library.** Add a loop of drawings once (a walk, a sneak, a strut, a run, an idle) and use it on any beat: the beat's drawings become the loop repeated to fill it, held for the beat's exposure (longer if that would take more than 48 drawings). Removing a cycle leaves beats that already use it alone. One unreadable picture stores no cycle.
- **Drift findings in the Supervisor.** A keyframe made by another picture model than the film's, and a person in a shot with no reference picture, now appear in the Supervisor's list as *visual DNA* findings you can accept or ignore. They only flag.
- **Video Director (Studio, Tools, Video Director).** For every shot, what the video model in use would leave out or cannot do: a shot longer than the model's longest take (it would be made in several takes and joined), one shorter than its shortest, reference pictures it would drop (named), an end picture it does not take, a film shape it does not make. *Compare the models* lists every model the app can call for that shot with the provider's published price per second (the dearest resolution, so it is never understated), marks a provider preview, a model with no key and a model with no documentation recorded (shown, not judged, no price guessed), and lists models the app cannot call yet apart. It only advises: it never switches or pins a model and never renders or charges. The older what-if calculator is kept under *Try a take*.
- **AI and advice (Shots screen).** One sheet that shows, free and read-only: where the film stands (production agreement and money left, budget, picture-model lock), the film's look as a checklist with places a shot may have drifted from it (a keyframe made by another picture model than the film's, a person in a shot with no reference picture), which takes are smaller, softer or grainier than the rest of the film and which upscale tool would suit (price shown when you start one, as before), every picture and video request with its recorded price (a blank price is not zero), and a plain list of what each AI part may do, what leaves this computer, whether it can spend, and how to undo it. A test fails if a new module that can queue paid work or talk to a provider is not listed. The picture-model lock can be switched on and off here.
- **Picture-model lock (opt-in).** Two picture models draw the same person differently, so a film whose keyframes come from several of them drifts. Turn the lock on (routing setting `image_policy`: *locked*, *controlled* with a list, or *adaptive*) and a picture for any other model is refused, in plain words, before anything is queued or charged; one shot, scene or asset can be given its own model on purpose. It is off by default, so no existing film changes. Switch it on in Shots → AI and advice.
- **How it moves: real animation controls.** Each animation plan has a *How it moves* section with an **Animation Personality** (Snappy, Bouncy, Rubbery, Deadpan, Frantic, Gentle) to start from and then six settings that can each be changed on their own, from Off to Strong: squash and stretch, anticipation, overshoot and settle, smear frames, comic pauses and face deformation. **Cadence** (on ones, twos or threes) sets every beat's exposure, so the board movie and the timeline follow it, and **comic pauses** hold the reaction and reveal beats by 3 frames a step (taking them off restores the length; a length you typed is never touched). Each beat can also be given a **stance** (attack, defence, counter, recovery), a **pace** (slow, hold, accelerate) and a **walk cycle**, and one button suggests a pace for each of the nine beats without changing anything until you accept. Two new board effects, **Energy blast** and **Debris**, join the shock ring, speed lines and surprise rays. A plan without a feel reads exactly as before.
- **Animation timing now works on a film you have already edited.** Trimming the nine beats moves the later shots up and takes every marker, range and cutaway after the trim with them; the preview lists what moved and what stays at its time (on-screen text, captions). It still refuses, with a plain reason, a film with a song or recorded voices (so lip and cue timing cannot drift) and a cutaway lying over a trimmed part. Nothing is saved until you apply, a stale preview is refused, an interrupted save leaves the cut as it was, and Undo and Redo put it back exactly.
- **Anime and 2D Cartoon are chosen once, when the film is made.** New film asks *What kind of film is it?* (live action or other, Anime, or 2D Cartoon) and which look; Home has **Anime film** and **2D Cartoon film** buttons that open it already set. The choice is written into Rules & style, so Cast, World, shots and every new picture start in that look; the film's title shows it in every stage; and the Action scene opens in it. **Story → Kind of film** changes it later. Nothing already made is changed, a film with nothing chosen works exactly as before, and the choice travels with the film when it is moved to another computer.
- **Kling 4.5 Preview** can be chosen by name (for example, regenerate with Kling 4.5) or pinned in Routing, on fal.ai or Kie.ai. It is a separate model entry, so **Kling** in every saved project and in the Balanced and Premium choices is exactly the model it was before, and Kling 4.5 is never picked for you. It is a provider preview with no real render made here yet, so it is shown as unproven. Its requests were checked against each provider's own input list without sending anything: the approved picture is the first frame, an end picture is the last frame, there is no reference-picture input, and the length and resolution stay inside what the model accepts.
- Fixed: the Kling 4.5 model id for Kie.ai in the Video Director list was wrong (`kling-4.5-preview/image-to-video`); Kie lists it as `kling/v4-5-preview-image-to-video`.
- **Delivery**, in the Export sheet: choose **Small**, **Medium**, **Large** (the film as made, not encoded again) or **Master** (ProRes 422 HQ with 24-bit lossless sound, in a .mov). The extra file is written beside the film and never replaces anything; a name already there gets a number. Adapted from PulseFrame 1.126.
- **Sound is its own choice**: AAC 128 to 320 kbps, or lossless, whatever the picture's size. A compressed copy is made from the film's sound mix itself, once, not from the film's AAC, and nothing levels, squeezes or limits the dialogue or music.
- **Made for**: YouTube, Shorts, TikTok, Reels, Instagram feed, Facebook, cinema, presentations and professional post. It sets the shape and quality (both can still be changed) and reminds you to check the site's current rules.
- **Crop or keep the whole picture**: in a shape that isn't the film's own, crop to fill and slide the crop left or right, or keep the whole picture over a blurred copy of itself. A shot's own choice in Presets › Vertical version still comes first.
- **Before and after**: the sheet says what the file will be (size, codec, sound, container and a size range) before Export, and after it what was really made, read back from the file.
- **Export sheet in three steps** (Shape, Quality and sound, Extras) with the Export button and the "Will be" line fixed at the bottom. Your last film stays at the top with Show in folder and Send to Premiere Pro or DaVinci Resolve. The phone copy is now a tick box in Extras, made right after the film. The Make page's Export has the same quality, sound and fit choices.
- **Rendering & Shading**, in **Look**: 14 treatments for how light and surfaces look in new pictures, beside the art style and separate from it. Strength, eight effects explained in everyday words (and six more), Off by default, a lock for approved work, undo, and treatments of your own that travel with the film. A film, a scene or a shot can each have its own. The words it adds are shown before and after, and results vary by model. Off sends exactly what was sent before. It is PulseFrame's Rendering & Shading (1.134.0): the same looks, the same words for the same settings (checked by 288 shared cases in both apps), and looks you export open in either app. See `docs/RENDERING_AND_SHADING.md`.
- **Re-render image**, beside *Fix a hand…*: the same keyframe again with the treatment, made from the picture itself. The limits and the price come first. The new picture waits beside the original for an A/B comparison, **Use the re-render** and **Revert to the original**. It never falls back to a new picture from words alone.
- **Fix a hand** and **Re-render** no longer add acting or animation hints ("a slightly parted mouth") to the edit, which asked the model to change what it was told to keep.
- **Notices**, the bell at the top of the left rail. It lists what needs you now: shots that did not render, with the first line of the reason; takes Review asks you to look at; keyframes that failed their check. Each line has a button that takes you there. It also keeps every message shown this session, newest first, so one you dismissed or missed is not lost. It is worked out from what the app already knows, costs nothing and changes nothing by itself.
- **A simpler left rail, and one place for the look.** The rail now holds the places of your film: Home, Notices, Story, Cast, Studio, Export, Review, the new **Look** and AI Agent, then More and Settings. **Look** gathers the film's look, Looks and directions, the reference library and Director style. Nothing was removed: the Project page is the Studio's right-hand panel when no shot is chosen, and every one of them is in the command palette. The first time you open a film, Notices says where each button went.
- **The command palette is grouped** (Ctrl+K, or Ctrl+Shift+P in the Studio): Ask and direct, Make, Check and review, Story and cast, Edit and finish, View and App, with the commands you used last at the top under **Recent**. Once you type, it is one list of the best matches. Features that were buried can now be found by typing what they do: **B-roll**, **Suggest coverage**, **Run shots as a batch**, **Reference packages** and **Agent Studio**.
- **Messages offer the fix.** "The soundtrack can't be played" now has **Choose the soundtrack…**, which puts the new file in place and plays it at once, beside **Not now**. "Could not open" has **Open another…**. The other messages say **Dismiss** instead of OK.
- **Workspaces** in the Studio, where the Agent Studio button was: **Studio** (the player, the shot panel and the film strip), **Cinema** (the film first), **Editing** (the full timeline) and **Agent Studio**. Save up to eight layouts of your own under a name. A workspace only opens and closes panels; also in the palette.
- **Where am I**, under the shot panel's header: *Film › Scene 3 › Shot S12*, with ‹ and › to step to the shot before or after and "4/23" for where it sits. *Film* goes back to the film's page.
- **Timeline density**: **Compact** (scenes and shots), **Standard** or **Full**, and each lane (scenes, soundtrack, dialogue, layers, transitions, voices, planned sound) on or off by itself, remembered for each film. It replaces the Compact button; Ctrl+Shift+J still switches Compact on and off. Hiding a lane changes nothing in it.
- **The player shows a picture, not black**, when nothing is under the playhead (for example once the film has played to the end): the chosen shot's keyframe or still, or the first shot that has one, labelled "Preview … not playing". Only pictures the film already has; a playing film is never replaced.
- **A one-line progress row** in the Studio: the stage (*Studio · 4/23 video*), the next thing to do with a button that goes there, and the whole list one click away. On a short window it is left out so the player keeps its room; it stays on the film's own screens.

Fixed:
- **A film that lost its main file can be put back.** If `film.json` is gone (for example a copy that stopped part way), opening the film offers to put the missing records back from the film's own newest whole backup. Nothing in the folder is overwritten, no picture, video or sound is touched, and anything that was waiting to be sent is not sent.
- **The Export button stays in view.** It used to scroll below the list of shapes, captions and on-screen text, out of sight on a small window.
- **Picture B-roll is no longer called a frozen picture.** The check after an export said "The picture does not move" for a still picture laid over the film as a cutaway longer than 2.5 seconds. It now says the still is expected there, and still flags a frozen stretch anywhere else.
- **An upscale that the service would refuse for its size is stopped before the upload.** Kie's Topaz video upscaler takes at most 50 MB. The limit is read from each tool's own published details, and nothing is uploaded or charged.

## 0.64.0 (2026-12-14)

New:
- **Reference packages for characters** in **Cast & World**: a master picture and panels for each character, approved by you and sent to the shots they appear in.
- **Blender shot packages**: check, import and review a shot made in Blender, from **Director camera > Rough animation from Blender**.
- **B-roll** over the film, in previews and in the export: **Cut bar > More > B-roll**.
- **Coverage suggestions** per scene, in **Make > Coverage**.
- **Agent Studio**: an AI agent can look at the film and suggest changes, which you approve one by one. It cannot spend anything.
- **Supervised batches** in **Make > Batches**: a run of shots inside a spending limit you sign, which you can stop at any time.
- **Lip-sync follows the recommended models** too. A film that has already been lip-synced keeps its model, so mouths match from shot to shot.
- **Cheapest** also considers models on the recommended list, not only the ones this version has proven.

Fixed:
- **Settings > Recommended models** said "could not download the recommendations (HTTPError)" while no list had been published. It now says plainly that none has been published yet, and real download problems are said in plain words. The old message saved by 0.63.0 is not shown after upgrading.
- Agent Studio's layout broke in a narrow window when the film rail was hidden, and its new-film form scrolled sideways in the smallest window.

Note: a film with B-roll is saved in a newer format. FilmCrafter 0.63.0 and older refuse to open it rather than silently removing the B-roll.

## 0.63.0 (2026-12-13)

New:
- **Newer models without a new app.** Auto can follow a small signed list of recommended models that is checked at most once a day. New films use the recommended models. A film that already has pictures or videos keeps its model, and Studio offers the newer one with **Use it** or **Keep**; a model that costs more, or has no price, asks first and shows both prices. A model that stops working at the provider is replaced by the next one. Pinned models never move. **Settings > Recommended models** has **Check now** and a switch to stay on the built-in list.
- **One style across a stylised film.** In drawn, modelled or crafted looks, each new picture is also sent the film's first approved picture in the same look, as a reference for style only (not its people, place or framing). Turn it off per film with `look.anchor: false`.
- **Look-drift check**, free and local: in those looks, a take that turns photographic between its first and last frames is flagged, with a ready **Fix** wording. It never starts a render by itself.
- **Smaller screens**: the window can be as small as 960×560, so the app fits a 1366×768 laptop at 125%. On short windows the Film strip's pictures shrink so the player keeps its room.

Fixed:
- Work waiting to be sent could be sent, and billed, again from a copied folder, an unpacked `.filmpack` or a restored snapshot. Waiting work now belongs to its folder and is cancelled anywhere else. Work queued by an earlier version has no such mark, so a folder copied by hand can still send it.
- Running out of disk space while packing, snapshotting or exporting could leave a half-written file. Files are now written in full before they replace the old one.
- A damaged clip in an export now names its shot and file, and **Export** no longer says "Ready" when a chosen take's file is missing.
- Security updates to development tools and `serde_json`.

## 0.62.1 (2026-12-03)

New:
- **Try another model**, on any shot in **Make** that has been made or has failed: the take in the film beside another one, and up to three other proven models with the price of this shot. Only that shot uses the model you try; what you have stays in the film until you press **Use this one**. Nothing is sent before a price and a yes, and the project's budget applies.

Fixed:
- **Wan 3.0** on Kie.ai refused a shot that had both its first frame and reference pictures. Only the first frame is sent now.
- **Kling** on Kie.ai could fail with "Kie model not found": Kie's documentation files it under another name.

## 0.62.0 (2026-12-03)

New:
- **Create pictures for places and props, and many more for characters**, so a film needs no uploaded artwork. Characters: side and back views, named expressions and poses, expression and pose sheets, named outfits. Places: wide view, reverse, left, right and high angles, close details, other times or states, an angle sheet, a floor plan. Props: main, front, side and back views, details, other states, a turnaround sheet. Several can be made under one price, and everything with no picture can be made at once.
- Pictures of one time, state, detail, expression or pose go only to the shots whose words name them; sheets of several views go to shots only when there is nothing else.
- **Plan & budget** is beside **Make all** in the card view.

Fixed:
- The dark tint behind a **Title card**, End card and other motion graphics came out solid, hiding the shot: a full-frame fill ignored its opacity.
- Pictures or video being made when the app was closed stayed at "Making…" on the **Make** screen until the timeline was opened: the Make screen now carries them on. Nothing is sent or billed twice.
- In **Make**, video takes were numbered newest first, so every new take renumbered the others and "Take 2" meant the old one. Take 1 is now the first one made.
- In a drawn, modelled or crafted look, the word "photograph" was deleted from the story itself ("Ada wedges a photograph beside her controls" reached the model without it). A photograph in the action, the props or the world stays.
- What a scene heading says after the place (night, evening, orbit) is now told to the picture and video models, so a spacecraft in orbit is not drawn over a daytime city.
- **Sound & Music** warned that FilmCrafter had "no record" of video models it ships with (such as MiniMax Hailuo 2.3) until the model lists had been fetched.
- A genre feel (Solarpunk, Space opera...) no longer asks for places or scenery the shot does not have.
- For a scene headed ORBIT or SPACE, the prompt says what is outside the windows (stars, the planet below). Being told only what to leave out, picture models still painted the genre's city there.
- An action that points at a relative without naming them ("Ada hugs her father") now puts that person in the shot when the scene makes it certain.
- The story's length estimate counted a whole paragraph as one line (a two-minute script read as "about 20 seconds").
- The "Next step" bar kept saying the story had no shots after they were made.
- "Open the voices" made the voice panel open again every time you came back to the Studio.
- The "Huge eyes" and "Long legs" shape presets warned that their own settings did not fit.
- Music with no published price showed as "about 0".
- The Smart Editor said "Ctrl+Z puts it back" where Ctrl+Z did nothing: it now has an Undo button. A moment already given to a shot is no longer offered again on top of itself.
- A picture asked to look at someone off-screen often got a stranger's shoulder at the edge: the prompt now says nobody else is drawn.
- A sheet opened from Make (Plan & budget, Voices) did not cover the whole of a wide window.
- Video on Kie was priced the same whatever the length of the take (20 shots quoted at 600 credits cost 840), so a budget could be passed. Each take is now priced by its length.
- A shot's description ran its sentences together.

Added:
- **Plan & budget…** beside "Make all that are missing", and the price confirmation says when the plan is Premium (the dearest).

Changed:
- A shot whose pictures are waiting for a choice says "Pick one below".

## 0.61.1 (2026-12-02)

Changed:
- Making a character picture marks the model that will really run: with no picture to edit, that is the text-to-image version.
- The shape is shown as short tags (such as Long legs · extreme); the full wording stays under "What the model is asked". A part named by a shape preset is no longer described a second time to the model.
- Pictures made for a character open large on a click, and **Compare side by side** shows them together.

Added:
- **Make missing pictures…**: one price and one confirmation for everyone who has no picture yet. The next-step bar's "Make their pictures…" opens it (or, for one person, that person's picture maker). Each result still changes nothing until you choose it, and nobody with a picture waiting is charged twice.

## 0.61.0 (2026-12-02)

Fixed:
- A shape's measurements in head units are no longer sent to picture and video models, which drew them onto the picture as numbers and ruler lines.
- Jumping to a part of a character (Pictures, Details, Shape...) could scroll the whole window, pushing the top bar out of sight. Only the character's card scrolls now.
- The confirmation for a character picture names the model that will really be used (the text-to-image version when there is no reference picture).

Added:
- **Create a picture…** on a character: drawn on any picture model from their details, outfit, the film's look and their body and face shape, after the price is confirmed. Used, it becomes their master picture, and shots are given the picture made for the shape that is on.
- Models Google and OpenAI list for your key are added to the built-in ones. All model lists are asked for again every few hours, and a provider that can't be reached no longer empties its list.

## 0.60.1 (2026-12-02)

Reliability pass over Cast & World, looks and props.

Fixed:
- After an exact look had been saved, saving **Rules & style** again could fail with "Choose one of the listed visual styles".
- Changes that overlapped (several quick edits, or a field saved while pictures were being added) could silently overwrite each other.
- Renaming a character, place or prop lost its link to shots already written: no pictures, description or shape reached them.
- Pictures of something taken out of the Bible, or whose pictures had been removed, were still sent to the models.
- Empty, damaged or wrongly named picture files were accepted. They are now refused by name.
- Unsaved Rules & style changes were lost on switching tabs, and a suggestion from the writing helper did not appear on that screen until it was reopened.
- A field that failed to save went back to its old text; what you typed now stays.
- Adding several pictures to an empty entry marked every one as its master, and only the last problem was reported.
- A damaged render library, approval or keyframe file could be read as empty and saved over.
- In the look picker, the buttons could sit below the bottom of the window.
- **Drawn characters in a live-action world** could come out drawn all over: the picture was also told to be in one style from edge to edge. Only the people are now drawn.
- Drawn, modelled and sculpted looks were also asked for photographic skin pores.
- The sample film's storyboard sketches carried captions and spare figures that picture models copied into the picture.
- The confirmation before making pictures now says that a picture the check finds seriously faulty is made once more and billed again.
- Body shape words sent to the models could double up ("extremely very long legs", "extremely a long nose").

Added:
- **Put it back** after taking an entry out.
- Wardrobe: choose which outfit is worn, or remove one.
- Props: **What it looks like**, written into the prompts of the shots that name the prop.
- **Discard changes** on Rules & style.

## 0.60.0 (2026-12-02)

- **Body & face shape for characters** (Cast & World > Characters): longer, wider, bigger-headed or one exaggerated feature, with presets at three strengths, character types, sliders, a figure diagram and undo. Reused from Production One. It changes the words in prompts only; nothing is made or paid for.
- **Cast & World fits narrow windows:** the list becomes a strip, tabs scroll, and a character has quick jumps to each part.
- **Pictures for every look:** the look picker and Cast & World > Rules & style show a small example of each look and genre feel.
- **11 new looks:** three kinds of stylised 3D, seven sculpted materials and drawn characters in a live-action world. Existing looks and their ids are unchanged.

## 0.59.2 (2026-12-02)

- **Confirmation boxes open on Cancel.** Before, the button that spends money (or removes something) could be preselected, so a stray Enter or Space went ahead. Now you have to choose it.

## 0.59.1 (2026-12-02)

Found by running 0.59.0 with real Kie renders.

- **The price box** before making pictures or video now shows a Kie model's price (going by what it cost before) and names the provider that will bill you.
- **Cost forecast:** only uses models from providers you have a key for; "Lowest cost" takes the cheapest of them with a known price instead of showing nothing.
- **Sample film:** can be started or opened from the top of Home at any time.
- The forecast button on the picture and video steps is above the shots instead of below them.

## 0.59.0 (2026-12-02)

- **First ten minutes.** A **sample film** that needs no keys and spends nothing (a short scene with plainly labelled sketches, set up the same way as your own films), and a **Getting started** list on Home: try the sample, connect a model, test the connection (sign-in and balance only), start your own. It goes away when done, or when hidden. The start-up screen is shorter.
- **Before you render.** On Export: **Make an animatic** (the film as its still pictures, with timing and sound) and **Make a review package** (a zip with a web page of every shot and a note box under each; the reviewer sends their notes back as a text file; nothing is uploaded). On the picture, video and export steps: **What will the rest of the film cost?** prices everything still missing at three levels of model, one try per shot, and says plainly what it could not price.
- **Interface.** A command palette (Ctrl+K, or Cmd+K on a Mac) on Home and a film's screens, group labels in the left bar, a higher-contrast setting, an alert when a long render or export finishes while you are elsewhere, named restore points in film history that automatic backups never remove, and a problem report kept only on your computer until you copy it.
- **Updates and the engine.** The app now checks this repository's releases for a newer version. When a new version needs different engine packages, the engine is brought up to date. Everything the first-run setup downloads is checked against a pinned checksum before it is used.
- **Mac.** Shortcuts and key storage are described the Mac way, and the app now declares why it uses the microphone (needed for voice recording). Not tested on a real Mac.
- Fixed: importing a reference file with the same name and size as an existing one could keep the old picture.
- Security: updated two libraries with published advisories (`cookie`, `url`).
- Not included: automatic dubbing, an automatic character-consistency score, and a signed installer (that needs paid certificates).

## 0.58.0 (2026-12-02)

- **The same look, refined.** A faint ambient light on the home, story and cast screens, glass sheets with a lit edge, a softer glow where you are in the rail, quieter text links, thin scrollbars, a light that crosses the main button when you reach for it. Nothing moved, pictures and video are never tinted, and motion stops when the system asks for less.
- **Artwork.** Sculpture art on the two ways to begin, the welcome sheet, set making, Agent Studio's first page and empty screens. Never in toolbars, the rail, the timeline or warnings. It ships inside the app, so it works offline.
- **Cast & World.** Reference pictures are shown whole instead of cropped; press one to see it large (Fit or Actual size, arrows for the others). A picture that cannot be shown says so. Long lists can be searched.
- Fixed: a finished step in the rail showed a blank blue dot instead of a tick.
- Fixed: at the smallest window width (1100) the Studio's top bar pushed the inspector off the screen.
- Fixed: Director Mode showed a More button in the rail that did nothing.
- Fixed: if the engine could not be checked at start-up it was treated as ready. The app now says it could not be checked and offers to check again.
- Fixed: on Windows, a story or screenplay over about 30,000 characters could not be previewed, created or saved as a new version. Long commands now reach the engine through a temporary file.
- Fixed: a damaged `project.json` or `keyframes.json` could be replaced by an almost empty one on the next save. The app now refuses, leaves the file as it is and keeps a copy beside it.
- Spending: a render confirmation is now tied to the model, settings, fix notes and source take; motion takes, keyframe remakes, cheaper retries, hand fixes and reference pictures need a one-use confirmation too.
- Motion takes show what earlier takes with the same model cost, when that is known.

## 0.57.0 (2026-11-07)

- **Fidelity and finishing for clips made from a set (free, local).** In DirectorCam, after **Make a clip of this shot**, a **Finish this clip** section runs the last stretch of the pipeline as one run: read and measure the clip (three frames through the Fidelity analyser: sharpness, noise, compression blocks), count the set's continuity findings, calm flicker if it is noticeable (measured before and after; kept only if measurably calmer), optionally **enhance every frame** with the local Fidelity enhancer at a strength you choose, make the delivery copy with a finishing look (none, clean, film grain) and a profile (web, master, ProRes, H.265, small), and **check the delivered file** (it plays; same length, frame count and picture size; the codec the profile promises; sound kept; plays before it is all downloaded). Each stage shows what it did and how many seconds it took.
- **Recovery.** A run is saved after every stage. If it is interrupted or a stage fails, **Resume** carries on: stages already done, whose files are still there, are skipped; a file that has gone is made again. The clip itself is never changed.
- **Measured on the 60 s test film (1440 frames, 1280x720, with sound):** the whole run took 315 s on this computer: enhance 282 s (5.1 frames a second), calm 10 s, finish 22 s, the other stages about a second; every check on the delivered file passed. The film-grain look made the web copy large (197 MB for a minute): choose the Small profile or no look for a lighter file.
- **Limits, plainly:** the enhancer is local image processing, not an AI model, and cannot repair a bad generation; the flicker calmer only helps brightness flicker; time estimates are rough (the measured times are kept in the run); it does not judge whether a picture is good or on-story.

## 0.56.0 (2026-11-07)

- **A set from reference pictures, with AI help (optional; the one paid step is behind a confirmation).** On a place's Set section: **From a reference picture, with AI help**. Add one to six pictures (or use the place's own), see what asking will send and cost, tick that you understand, and the AI brain chosen in Settings lists what it can see: each object with where it is in the picture, a rough distance and size, **how sure it is and why**, and what is not visible. You correct names and distances, accept or reject each object (a top-down plan shows the draft), then **Build the draft** as flat pictures cut from the reference or as boxes of the visible size, and **Approve** to lock it. Until approved it is a draft, and every object is labelled inferred. A local model needs no confirmation and sends nothing.
- **What it cannot do, said on the screen:** one picture shows only what faces its camera, so depths and sizes are estimates from one viewpoint (the camera is assumed 1.6 m up with a 55 degree lens, changeable), hidden sides are never invented, and no image-to-3D generator is installed so none is offered. Models you already have are suggested by name, never swapped in.
- **Fix:** the ground checker raised numeric warnings on pixels that never reach the ground.
- **Tried for real:** one gpt-5.5 call (estimated $0.026) on a dark Blender render of the film's garden: 18 objects with confidences 0.28 to 0.82 and honest notes about silhouettes it could not identify; the flat-picture draft reproduces the view; the box draft is rough.

## 0.55.0 (2026-11-07)

- **Continuity inspector for sets (free, local).** In a set's new **Continuity** tab (also **Check continuity** on a place's set in Cast > Places): a shot-by-shot table of what each shot's camera sees and what changes during it, and plain findings worked out from the set's own data, so they read the same every time: changes that happen where the camera does not look, things that arrive or leave unseen between two shots, a person who faces one way on screen and then the other without turning (reversed screen direction), people the film's shot names who are out of frame or not in the set, a camera that sees nothing, contradicting events, and the checks WorldLock already had (line crossing, missing pictures, things outside the set). Any finding can be marked **deliberate** with a note (a manual override that is kept beside the set and changes nothing in it, locked sets included). **Compare a picture with the set**: a generated picture of a shot beside the set's own view of it and a map of where they differ, labelled advice, never proof.
- **Limits, plainly:** it reads positions, events and cameras, not pictures (the picture viewer measures layout alike or not, not what is in the picture); lighting direction and door/window positions are not checked separately; it does not understand what a shot means, so a change off screen may be exactly what you intended (mark it deliberate).

## 0.54.0 (2026-11-07)

- **Make a clip of a planned shot.** In DirectorCam, pick a shot and press **Make a clip of this shot**: the camera travels along the shot's move for the shot's length, drawn from the set into an MP4 you can play on the spot. Choose **Drawn by FilmCrafter** (fast) or **Drawn by Blender** (real shadows, slower; greyed with the reason when Blender is not found). Free and local; nothing is sent. This is the first video the golden path can make from a set without a generator.
- **Limits, plainly:** people (2.5D characters) stand where the shot starts in the clip; fog is not drawn by Blender (a Blender volume was tried and renders black, so it was left out); a clip is a camera move through the set, not an animated scene.

## 0.53.0 (2026-11-07)

- **Blender now gets the set's look.** The Blender scene made from a set now carries the **ground colour**, the **sky** (a gradient from the horizon colour to the colour overhead, which also lights the scene at the set's ambient level) and the lights, with colours that match what the built-in renderer shows. Checked in a real Blender 5.2.2: a green ground under a blue sky renders green under blue. Fog is not carried over.
- **Render an animation with Blender.** The animation tracks (camera, models, lights, sky, shake) can now be drawn frame by frame by Blender's own renderer (EEVEE, real shadows) in several background processes, and joined into an MP4 (`blender render`; engine and shell command, no screen for it yet). The test film's 1440 frames at 1280x720 took 111 s. Frames are worked out exactly as for the built-in renderer; Blender only draws them. Stoppable with the set's `cancel.flag`.
- **UI audit:** `PF_AUDIT2=1` runs the contrast, keyboard-focus and misc checks from the screenshot tool; results in `docs/UI_AUDIT.md`.
- **Limits, plainly:** no screen for the Blender animation yet; fog is not carried over; Blender's picture is darker and more silhouetted than the built-in one because it is lit by a sun and the sky only.

## 0.52.0 (2026-11-07)

- **Sets now follow the golden path.** Open a place in **Cast > Places** and a new **Set** section sits under its pictures with two plain ways in: **From this place's pictures** (one press, no 3D) or **From a 3D model** (a .glb/.gltf, a Blender .blend, or **Build it in Blender**). After that: **Look from the camera**, **Plan the shots** (opens DirectorCam on that set), **Edit the set** (the full builder), and **Bring it back from Blender** after changes there. Tried against a real Blender 5.2.2. Blender stays optional: without it the Blender ways are greyed with the reason.
- **UI audit fixes:** the shot inspector no longer pushes past the window edge at 1100 px; two controls' accessible names now contain their visible text; screenshot scenes for Sets, 3D, DirectorCam, Cutouts and places; `docs/UI_AUDIT.md`.
- **Limits, plainly:** one set per place; Blender lights, sky and materials are not carried over; the rail's Sets tool remains for editing all sets.

## 0.51.1 (2026-11-06)

- **Fixes:** the Blender script now works on Blender 5.x (tried for real in Blender 5.2.2, which found it; ground, sky and light settings are still not carried over); the four-views framing ignores a few far objects (a skyline) so the set is not a speck; the 3D tab folds each model's position boxes away and the intro line mentions 3D models.

## 0.51.0 (2026-11-06)

- **WorldLock in 3D (free, local).** Sets can now hold real **3D models** (glTF 2.0: .glb, or .gltf with embedded data) as well as flat pictures. Rail > More > Sets > **3D** tab: stand a model in the set, move, turn and scale it by typing, hide it, group models (a group moves its members), turn on a **ground** with a metre checker, set the **sky** colours and **fog**, see the set from **four sides** (front, side, reverse, elevated), and **check for collisions** (overlaps, below the ground, outside the set, a camera inside a model). Views are drawn by a built-in software renderer (depth buffer, textures, flat lighting from the set's lights); 3D and 2.5D layers sort together by depth.
- **Animation (free, local).** A set can be animated: camera, model, light and sky keys (linear, smooth or hold), shake bursts and an ambient level, rendered frame by frame to an H.264 MP4 with progress and a Stop file (`worldanim.py`).
- **Blender bridge (experimental).** FilmCrafter looks for Blender (it does not install it) and can write a `build_scene.py` that rebuilds the set there. **Not yet run in a real Blender** (none was available); tested only with stand-ins.
- **Test film.** `scripts/film/` builds a 60-second short, "He Is Risen", on this renderer (set, models, choreography); see the Desktop package and `docs/VIRTUAL_PRODUCTION.md`.
- **Fixes found while building:** the texture sampler returned only the first texel; a damaged .glb raised a raw error instead of a plain message; a rotation pitch sign was wrong.
- **Limits, plainly:** flat shading only (no shadows, reflections, skins or animation inside models; they are reported as warnings and ignored); models up to 60 MB / 150,000 triangles; collisions are measured on bounding boxes; no AI reconstruction of a set from photographs yet; not a substitute for Blender or a game engine; figures in the test film are primitives.

## 0.50.0 (2026-11-06)

- **DirectorCam: plan the shots of a story beat on a set (free, local).** Rail > More > **DirectorCam**. Type a beat and get a draft shot list from plain word rules (no model, nothing sent): an establishing shot, an entrance, a look and what is seen, a rush, a line of dialogue with its reverse, a feeling, each with the reason for it, and a list of what the beat names that the set does not have. Cameras have a real **filmback and focal length**; choosing a **shot size** places the camera by trigonometry; eleven **camera moves** (pan, tilt, dolly, truck, pedestal, crane, orbit, tracking, push in, pull out) are deterministic paths, checked pose by pose against the set. **Advice you can overrule**: the line, the 30-degree guideline, eyelines, screen direction, something in the way, subject out of frame, a camera outside the set, gaps in the set, a person who jumps; mark a shot deliberate and it becomes a note. Each shot can make a **package**: first and last frame, a strip along the path, a depth map, an object map, the motion in words and the continuity constraints, with an honest list of what a chosen model can take. **Give it to that shot** sets the film shot's camera and adds the first frame as a reference. Details and limits: `docs/VIRTUAL_PRODUCTION.md`.
- **Fix:** choosing a shot size read the choice after waiting for the engine and could send the old one (caught by the new screen test).
- **Limits, plainly:** nothing is generated and a shot made from a package is not guaranteed to match the set; the planner reads English words, not stories; no model here takes a camera path, depth map or object map, and the screen says so.

## 0.49.0 (2026-11-06)

- **WorldLock: a persistent 2.5D set (free, local).** Rail > More > **Sets**. Build a place once: flat pictures standing at fixed positions in metres (a backdrop, a stall, a cart), characters on the floor, saved cameras. A camera view is **computed from the set** (not generated), so moving a camera never moves an object, near things move further than far things, and what the pictures do not cover is shown as a **gap with a warning**, never filled in. **Check the move** tells you when a camera move goes past what the set covers. Events change the set **over the shots** (a basket falls in shot 12 and is on the floor from shot 13) while the set as built stays untouched. Cut a region of a picture into its own layer at another depth. Locking a set makes it the approved place; every change can be undone (50 deep) and a named version is kept for good. Checks find missing pictures, things outside the set, orphan events and a camera crossing the line between two people. Details and limits: `docs/VIRTUAL_PRODUCTION.md`.
- **Limits, plainly:** 2.5D only (pictures are flat); no depth estimation, reconstruction or 3D yet; lights and environment are stored, not painted into views; positions are typed in metres, not dragged; generated shots are not guaranteed to match the set.

## 0.48.0 (2026-11-06)

- **Virtual production, slice 2: video and the shot's production mode (free, local).** In the Cutout studio you can now bring in a **clip** with a green or blue screen, key every frame (the screen colour and edge settings are worked out once for the whole clip), **calm the edge between frames**, and export it with transparency as a PNG sequence, ProRes 4444 or WebM (VP9); each file is decoded again to confirm the transparency survived. **Compose** now supports a start time, repeat, and **keyframes** (place, size, turn, opacity, each straight, eased or jumping), over a picture or a clip background, and renders an **MP4** with progress and a Stop button. On the Camera tab of a shot, **How this shot is made** can be Full scene (as before), Green screen or Transparent: the picture prompt then asks for a flat, evenly lit screen and leaves the place out. Layered scene is shown greyed because it is not built. Details and limits: `docs/VIRTUAL_PRODUCTION.md`.
- **Fix: rail tools in Agent Studio.** Layers (and the other Studio tools) did nothing when pressed in Agent Studio because that screen draws none of them. Pressing a tool there now takes you to the Manual Studio and opens it.
- **Limits, plainly:** still no segmentation or matting model, no tracking; rendering is slow in proportion to size and frames; tested on test clips made with known answers, not camera footage.

## 0.47.0 (2026-11-06)

- **Cutout studio: first slice of virtual production (free, local).** Rail > More > **Cutouts**. Bring in a plate (a subject in front of a green or blue screen) and a background; **Check the screen** says in numbers whether a key is likely to work; **Cut out** keys it (chroma key in the colour plane only, with despill, edge colour clean-up, shrink, grow, feather, hole filling) into an RGBA PNG with transparency and a mask; **Export PNG** reads the file back to confirm the transparency; **Compose** places cutouts on a background (feet-anchored, size, turn, flip, contact shadow, colour match, linear-light compositing with no halos) and renders a PNG. **Words for a clean plate** writes the text to ask an image maker for an even screen (nothing is sent). Details, limits and the plan for the rest of the brief: `docs/VIRTUAL_PRODUCTION.md`.
- **Layers panel: clearer first step.** With no layers yet, the panel now opens with four plain choices (Title or text, Picture, Video clip, Shape or icon), each with an example, instead of a numbered wall of text and a row of small buttons. It also says where the playhead is ("now 0:12.4") because that is where a new layer starts. Once there are layers, the compact buttons and a collapsed "How layers work" return.
- **Limits, plainly:** no segmentation or matting model is included, so it cannot cut a subject out of a picture with no screen; stills only (no video, sequences or keyframes yet); tested on synthetic plates with known answers, not yet on a real photograph. WorldLock and DirectorCam are not started.

## 0.46.0 (2026-11-06)

- **One menu rail on every screen of a film.** The left rail is now a single component used by the Story, Cast, Shots, Studio and Export steps, the timeline Studio and Agent Studio, so it no longer changes as you move around. Top to bottom: Home, the steps of the golden path in order (a tick on finished steps, a dot on the next one), the tools (Project, Library, Looks, Review, AI Agent, and under More: Supervisor, Acting, Continuity, Layers, Lighting, Presets, Color, Colour match, Clean up), then Settings. A tool that cannot act yet (it needs a shot plan) is greyed with the reason, never hidden. Pressing a tool on any screen takes you to the timeline Studio with that tool already open. Home is the only screen without the rail.
- **Dialogs no longer clip in a small window.** Line Studio and the other scrolling dialogs (first-film guide, costs, materials, action, pacing, shot plan, readiness) kept their sections at full height but shrank them when the window was short, cutting text off. They now scroll, and Line Studio's title and close button stay in view.

## 0.45.0 (2026-11-06)

- **Music director (free, local).** Sound & Music > Scenes > **Music director**: motifs (musical ideas tied to a character, place or theme), spotting per scene (music, music in the world, or silence on purpose, from which shot to which, with an energy arc), a free **suggest from the scene** that names the words it acted on (and proposes silence when nothing calls for music), the words to ask a music maker with (nothing is sent), a search of your library, and **records** of who approved or revoked which music, for which scenes, with a licence note and history. **Put into the film** turns approved spots that have music into ordinary music cues; music whose licence says commercial use is not allowed is never put in. A report lists scenes with no decision, unused motifs, big energy jumps and music with no recorded decision. Nothing is generated or paid for. Details and limits: `docs/MUSIC_DIRECTOR.md`.

## 0.44.0 (2026-11-06)

- **Mixer automation (free, local).** Sound & Music > Scenes > **Volume curves and groups**: a volume curve for the voices, each sound lane and the whole film (points in dB with straight, eased or step shapes, snapped to frames); a curve on a single cue that moves with it; **groups** of cues with one level and one mute; **markers** that go into the audio export's cue sheet and the timeline file; and a **crossfade** between two sounds. The curves reach the previews, the voice mix and the professional audio export (stems carry the lane curves; only the mixes carry the whole-film curve). Old films sound exactly as before. Details and limits: `docs/MIXER_AUTOMATION.md`.
- **The same left rail on every film screen.** The rail the timeline Studio has (Home on top, Settings at the bottom) now also appears on the Story, Cast, Shots, Studio and Export screens and in Agent Studio, with the steps of the golden path in order, a tick on a finished step and a dot on the next one. The timeline Studio's rail gained Story, Cast and Shots buttons to go back. Home is the only screen without it.
- Tests measure real audio through the real mixer (levels at chosen times, a crossfade by frequency, markers read back by OpenTimelineIO). Not judged by ear; the screen edits numbers, not a draggable curve.

## 0.43.1 (2026-11-06)

- **Real-speech tests, and what they found.** The new sound tools were run on real speech (two Windows text-to-speech voices, checked with Windows' offline recognizer), on one small paid ElevenLabs call (three short lines, about 136 credits estimated, 30 reported) and with the real engine's answers fed to the real screens. **The audio quality inspector reported false clicks and noise on clean real speech**: a loud low voice's sharp pulses counted as clicks and a breath counted as room noise. Fixed (a click must also beat 0.6 of the local peak and the neighbouring blocks; the noise floor is the quietest 5%, limit -45 dBFS) and covered by regression tests with two short real-speech recordings. Measured and fine: dub-fit keeps pitch and the recognizer's word error did not rise; line-up against a different voice is within 6 ms; a 48 kHz / 24-bit export changes nothing the recognizer can hear; the screens and the engine agree on every field. Nothing was judged by ear. See `docs/REAL_TESTS.md`.

## 0.43.0 (2026-11-06)

- **Professional audio export (free, local).** Sound & Music > Scenes > **Audio for a sound editor** writes one folder: a stem per lane (dialogue, foley, effects, ambience, music) and **FINAL** and **M&E** (no dialogue) mixes as Broadcast WAV (48 kHz and 24-bit by default; 44.1 or 96 kHz; 16, 24 or 32-bit float) with the start timecode, originator and loudness in the file; a cue sheet (CSV and JSON) with timecodes, levels, origin, provider, model and licence for every voice line and sound; an OpenTimelineIO timeline pointing at copies of your original sounds; and a README and report. Stems are the film's mix before the master stage; each mix is the sum of its stems times one steady gain that reaches your loudness target without any true peak passing your ceiling (no limiter: the ceiling wins and it says so). Every file is read back and checked. The mix gained a separate **Foley** lane (Foley cues from Sound design have their own stem, mute and preview). Tested with ffmpeg and the real OpenTimelineIO library; **no editor has opened an export and nobody has listened**, and positions follow the film's shot list, not a trimmed cut. See `docs/PRO_AUDIO.md`.

## 0.42.0 (2026-11-06)

- **Timing, dub-fit and ADR (free, local).** In Line Studio, **Timing and ADR** moves a line earlier or later by whole frames at the film's exact frame rate (with a timecode inside the shot; applied by the mixer when the film is made; the recording is never changed), fits a line that is a little too long to its shot with a pitch-preserving tempo change as a **new take** (up to 8% natural, up to 15% audible, more refused unless you insist), suggests how many frames to move a line to match the picture's own sound or a guide (loudness shapes, not words, with a stated confidence), and marks lines for **ADR** with a reason and adds ADR retakes from the microphone or a file as new takes beside the others, with the audio inspector's findings listed as reasons to consider one. Tested with real audio, real ffmpeg and the real mixer on synthetic recordings; nobody has listened to a fitted or ADR take. No word-level alignment, no drop-frame timecode, tempo only. See `docs/ADR_SYNC.md`.

## 0.41.0 (2026-11-06)

- **Audio quality inspector (free, local, read-only).** Sound & Music > Scenes > **Check the sound** measures your recordings, the sounds in your approved cues and, if you choose one, a finished film: peak and true peak, loudness (against your target), clipping, silences, steady noise under a voice, dropouts, clicks, DC offset and mono fold-down. Across the film it also reports a recording longer than its shot, a cue that starts or stops at full level with no fade, a line much louder or quieter than the same person's others, and more than one voice or model behind one person's lines. Findings are sorted into to fix, worth a listen and for information, each with where and why; there is **no quality score**, and the screen lists what is not measured (clarity of speech, how good it sounds, accent or voice authenticity, lip-sync, stem balance). Tested on synthetic sound with known faults; not yet run on a real film. See `docs/AUDIO_QA.md`.

## 0.40.1 (2026-11-06)

- **Scrubbing now updates the picture.** Dragging the scrub bar back and forth in the Studio did not always change what the player showed. Found and fixed: (1) once a shot was selected, the player kept showing that shot's clip wherever the playhead went, so scrubbing to another shot changed the time but not the picture; the player now always shows the shot under the playhead (a selected shot is shown only when the playhead is in no shot), and choosing a shot elsewhere puts the playhead on it; (2) a paused video ignored any scrub step smaller than 0.15 s, so the picture jumped in chunks; paused, it now follows every step (about half a frame), while a playing video is still only corrected when it drifts; (3) a newly loaded clip now goes to the playhead once it knows its length, in case the request made while it loaded was lost; (4) video layers over the player follow small scrub steps while paused; (5) moving-still previews no longer keep drifting while paused. Covered by 9 new tests of the rules and the clip; confirmed in a browser that scrubbing moves the picture from shot to shot. **Not confirmed in the installed app with a real rendered film**, and the selected-shot case was tested by unit tests only (it could not be driven in the test page).

## 0.40.0 (2026-11-06)

- **Sound design: soundscapes and Foley (free, local).** On Sound & Music > Scenes, **Sound design** describes how a place always sounds (inside or outside, weather, room, surfaces, and ambience layers each at a distance) and plans the few Foley sounds a shot's action really names. **Suggest sounds** reads the written action with plain rules (no AI) and proposes at most six per shot, most dramatic first, each with the words behind it; quiet movement that is not named gets no sound. **Find in my library** reuses a sound you already have. **Put into the film** turns the approved ones that have a sound into ordinary cues: one scene-wide ambience cue per layer (so the place sounds the same in every shot), and one cue per sound, with distance as a level and side as a stereo balance. Cues gained a `pan`; old cues stay in the centre. This is a level and a balance, not a room simulation: reverb is a note and is not applied yet. Tested with real audio through the real mixer; nobody has listened to a designed scene. See `docs/SOUND_DESIGN.md`.

## 0.39.0 (2026-11-06)

- **Vocal performance plans (free).** In Line Studio, **Direct the performance** plans one line: what the person wants, what is under the words, the feeling shown and hidden, how the feeling changes inside the line, where breaths, laughs, groans and efforts fall, pauses, stressed words, and how the body (running, lifting, injured, tired) affects the voice. The plan is compiled for the line's own model: Eleven v4/v3 get `[tags]`, capitals and pauses; other models get only pauses, and what they cannot carry is listed with the reason instead of being faked. Tags that have not been confirmed on a real run are marked "not checked". **Use as the spoken version** needs an approved plan made for the line's current words; it speaks and spends nothing, and Speak this still shows its price first. Tested without speaking anything; nobody has heard a compiled line yet. See `docs/VOCAL_PERFORMANCE.md`.

## 0.38.0 (2026-11-06)

- **Voice identity (free, local).** On Sound & Music > Voices, each character now has a **Voice identity** panel: nine more profile fields (language, pitch range, vocal weight, texture, breathiness, rhythm, articulation, vocal habits, pronunciation notes); a **lock** that records the approved voice, speech model and reference voice and says in plain words if any of them changes; **listening ratings** for accent and naturalness (the accent status is your judgement, never a measurement); a **casting comparison** of voices from your library with why they fit, a free sample, an audition cost estimate, a licence reminder and your earlier ratings; and a **cast library** to keep a character on this computer and use it in another film (a cloned voice asks for the owner's agreement again; an approved voice is replaced only after a yes). Nothing chooses, changes or pays for a voice by itself. Tested with the network switched off; no real ElevenLabs call was made. See `docs/VOICE_IDENTITY.md`.

## 0.37.0 (2026-11-06)

- **Perform it yourself: speech to speech (experimental, free, local).** In Line Studio, act a line in your own voice and have it changed into the character's voice on this computer; it becomes a new take beside the spoken ones, marked as synthetic, and is attached only when you choose it. Voice conversion is an explicit install (shows size, licence and hardware, downloads nothing until you confirm). A real person's voice as the reference needs the owner's permission, whose voice it is and what for; permission can be taken back, and a reference changed after consent is refused. Your recording is never changed, results are cached, bad output is refused. Tested with a stand-in for the model, plus one real Install and one real conversion through the engine (34 s on a processor; pitch moved toward the reference voice). **Nobody has listened to a converted take yet.** See `docs/SPEECH_TO_SPEECH.md`. Also: the cast-voice take list and `use_take` now accept WAV takes.

## Unreleased

- Local upscaling: found on a real run that Real-ESRGAN ncnn-vulkan v0.2.5.0 garbles the picture when asked for a factor other than its model's own (2x with the 4x model). The engine now always runs the model at its own factor and resizes to the 2x/3x/4x you chose.

- **Animation master, flicker check, finishing and delivery (free, local).** A cleaned or enlarged picture can be chosen as a shot's animation master: the video model is given it while your keyframe stays as approved (and is ignored if the keyframe changes). The Export sheet has **Finish and deliver**: measure a finished video for flicker (cuts, fades and motion are not counted), make a measurably calmer copy, and make a delivery copy with a finishing look (clean, film grain) in a profile (Web, Master, ProRes, H.265, Small). Originals are never changed. Thresholds were tuned on synthetic clips.

- **Local upscaling on the picture quality sheet (optional, free).** If you have installed the Real-ESRGAN ncnn-vulkan program, the sheet can make a 2x/3x/4x copy in small tiles on this computer, with the same compare slider and undo. Nothing is downloaded for you, the sheet explains how to install it, and the original is never written. Tested with a stand-in program; the real one has not been run here. Also: Agent Studio now plays video previews in a video element instead of a broken picture, and its screenshot mock and rail test match the current screens.

- **Picture quality check and Clean Enhance (free, local).** Keyframes now have **Check quality…**: a measured report (sharpness with depth of field told apart from softness, noise, JPEG blocks, clipping, exposure, contrast, with confidence, and what is not assessed), a free Clean Enhance with a split-slider comparison and 100% view, and Use / Go back to the original. The price sheet for video adds a one-line picture check that never blocks a render. The original file is never changed. Director chat fixes in the same release: provider-safe history, tool-only turns end with a summary, duplicate suggestions collapse, proposals are written under a lock, paid suggestions move to handed off. See `docs/PICTURE_FIDELITY.md`.

- **0.36.2 proof-scene departments, preview and final QA.** The first-scene proof now has a visual department board for picture, dialogue, score, SFX, motion graphics, mix and preview. **Prepare sound & graphics** saves the approved analysis prompts and provider choices into the durable run, and creates suggested title/graphic layers as disabled drafts for review—never silently in the film and never billable. Dialogue, score and SFX explicitly show whether they need media or a separate cost/rights review. Once the visual scene is complete, **Build local preview** exports only that scene, using the existing mix and overlay pipeline; later scenes stay untouched. No audio provider is called by preparation. Final full QA: 13 groups passed, 0 failed—734 UI tests, 3,135 categorized engine passes, 15 Rust tests, and all four security/dependency scans clean.

- **0.36.1 first-scene production proof.** Agent Studio now identifies the first planned scene, shows its exact shot/keyframe/video scope and route estimate, and keeps every later scene untouched. A fully local ComfyUI route can be started directly: only that scene's keyframes are queued, the renderer starts, the durable `agent-production-run.json` record survives restarts, and Agent Studio advances the batch to local video when the keyframes finish. A cloud route cannot use this shortcut; it opens Manual Studio for the existing live-price and one-use spend-token confirmation. The proof returns as a creative approval checkpoint before whole-film production.

- **0.36.0 durable Agent Studio coordination.** Agent Studio now reconciles its production state from the project after a restart without submitting provider work. A single Production inbox gathers creative approvals, failed or uncertain generation jobs, and proposed revisions. Focused change requests now get a dependency-aware impact preview first: matched scenes and shots, downstream departments, and approved assets that stay locked are shown before the request is recorded. Ambiguous requests cannot be confirmed until their scope is clearer. New engine and component tests cover targeted revisions, restart recovery, consolidated actions, and the no-spend boundary.

- **0.35.1 extreme QA and Agent Studio UX pass.** Whole-film manifests gained hostile-input, corrupt-state, atomic-recovery and department-persistence tests; the full engine, browser, native-shell and security matrices pass. Fixed empty score/SFX provider choices caused by a response-shape mismatch, corrected the filmmaker-region taxonomy, and made the sound sheet tolerant of an empty provider response. Production-model controls now fold into a compact summary, approved briefs show the chosen image/video/voice/music/SFX routes, and long AI production descriptions wrap cleanly in the review grid.

- **Whole-film production manifest and department routing.** Agent Studio now turns a script into a reviewable production-design package covering character appearance, wardrobe and voice direction; sets, locations, lighting and continuity props; scene breakdown; score prompt; sound direction; SFX/ambience plan; and titles/motion-graphics moments. Before analysis, creators can choose separate image/keyframe, video, voice, score/music and SFX models—or leave any department on Automatic. Accepted choices pin the existing image/video router and are saved with the approved creative package in `agent-production.json`; the original story remains unchanged. The production timeline now explicitly includes character/world design, score/SFX, motion graphics, and continuity/quality review.

- **Visual AI Film Guide and script-to-production flow.** A small animated aperture guide follows Manual Studio without covering the film; it expands to show the current milestone, can be minimized or hidden, and opens Agent Studio. Agent Studio analyses a script before changing anything, separates facts from optional suggestions, shows characters and scenes, offers visual-style cards, recommends an optional worldwide filmmaker craft profile, and lets the creator accept, change or ignore every recommendation. Guide me, Collaborate and Autopilot modes are available. Autopilot uses the resumable ComfyUI overnight pipeline and still stops for cloud-price confirmation. Approved work remains protected.

- **Anthropic Claude AI brain.** Claude can now be selected directly alongside OpenAI, Gemini, OpenRouter, Ollama and LM Studio. Its API key is stored in the OS credential vault, its models are discoverable, and structured analysis and Director chat use the same bounded proposal system. The chosen brain reasons and plans; image/video providers remain separate and paid generation keeps its confirmation gate.

- **UI quality-of-life pass.** Production Supervisor now uses a wider, calmer review layout: shot filters wrap as compact pills instead of forcing a long horizontal thumbnail strip, batch actions have consistent spacing, findings have readable line lengths, and shot cards adapt cleanly to narrow windows. Performance Director scene notes use two readable columns and every text area starts taller and can be dragged up to show long content. The Home preset gallery now opens up to 1320 px wide, shows roughly five or six landscape cards per row on a typical desktop, and keeps search handy while scrolling. The AI production workspace is now an always-visible **AI Agent** item in the Studio rail as well as an Agent Studio button in the top bar.

- **Agent Studio is connected to the chosen AI brain.** **Ask the director** now works with OpenAI, Google Gemini, OpenRouter, Ollama and LM Studio. It can inspect the current project, shots and keyframe status, discuss the selected worldwide filmmaker craft profile, and prepare reviewable style changes, revisions and generation requests. Its tool calls are schema-checked and bounded; it has no shell, path, delete or export access. Non-paid writes are proposals unless the user turns on immediate local changes. Paid requests are always proposals and can only continue through Manual Studio's live cost review and one-use spend confirmation. Suggestions and an append-only audit log persist in the project.

- **Agent Studio, first working slice.** A new guided workspace sits beside Manual Studio and shares the same project, jobs, versions and approved work. It collects a story, visual style, target length, aspect ratio, budget limit and check-in preference; prepares a persistent production plan; records explicit milestone approvals and focused revision requests; shows actual, committed and authorized spending separately; pauses new orchestration without pretending already-submitted provider jobs can be cancelled; restores after restart; and keeps a readable activity history. The current assets appear in its review area and every stage can hand off to Manual Studio for precise work. Agent Studio itself cannot submit paid provider work: all generation still uses FilmCrafter's existing price review and one-use spend token. This slice does not yet automatically execute the next production batch or infer revision dependencies.
- **Optional Director style.** Manual Studio now offers a searchable worldwide library of more than 60 filmmakers, including Ryan Coogler, Christopher Nolan, Denis Villeneuve, Kemi Adetiba, Jade Osiberu, Park Chan-wook, Hype Williams and filmmakers across Africa, Asia, Europe, Latin America, the Middle East, Oceania and music video. A choice adds bounded camera, lens, lighting, colour, editing, movement, design and performance traits to generated-shot prompts. The filmmaker's name stays in FilmCrafter and never reaches a provider. Choosing or clearing a style is free and cannot change the story, project look, cast, timing or approved work.

- **Four finishing touches.** (1) **A film's own picture on Home:** each film's card shows its first chosen keyframe; one with none, or whose picture cannot be shown, keeps the plain strip. (2) **A ready screen after export:** *Your film is ready*, and **Also make a vertical version for phones** makes a separate 9:16 file (free, on this computer) without touching the film just made. (3) **A season as films:** on the Series plan tab, **Make the N episode films** makes one film for each episode from the plan (an outline, the season's presets waiting in Presets, the episode's length), after asking, free, and never touching a film that exists. (4) **Find the screen colour:** a button under *Cut out a colour* finds the green or blue screen from the edges of a picture or a clip's first frame and sets it.

- **Video clips as layers (Unified Studio, milestone 5, second slice).** **+ Video clip…** in the Layers panel (or dropping an MP4, MOV, M4V, WebM or MKV on the Layers row) puts a video over the film: a picture-in-picture, a reaction, b-roll, or a subject shot on a green screen. The clip is copied into the film (the original is never touched), starts where you say inside the clip, can loop, and has width, opacity, movement and a blend mode. **Cut out a colour** keys a green or blue screen (a noisy, unevenly lit one included) with a soft edge and spill removal, drawn by FilmCrafter's own filters when the film is made; checked on real encoded video with sensor noise. Not for clips yet: the clip's own sound, glow, blur, shapes, rotation and keyframes. A project holds up to 8 clips, each up to 1 GB; a file that is not video, is audio-only or is not where it should be is refused with a plain reason.
- **Extreme QA pass.** New tests throw hostile and clumsy input at every place the screen reaches the engine (about 1,500 random layer settings, the compositing values, the preset actions, the motion graphics' words, and a randomised run of 30 engine doors) and at every harness screen at three window sizes (no script error, broken picture, unnamed control, text out of its box or sideways scroll). They found and fixed: the Guide's finished steps were faded so far that their words failed the contrast check (the Guide was never in the accessibility scan before); a layer shape or icon sent as a list crashed instead of being refused; infinite numbers were accepted by the layer checks; the engine's doors could show a Python error name on screen (they now say it in plain words, and the technical text goes to the log); Settings could show a raw script error if the local-AI status could not be read. A keyboard test checks that Tab stays inside an open sheet and that every control on Home shows where the focus is.
- **The guide has pictures of the newer screens** (Home, the preset gallery and a preset's details, setting up a film, the first-launch question, the Guide, motion graphics, Mix and effects, a video clip layer, Presets, Color Studio, the Smart Editor), made by `scripts/docshots-scenes.mjs` from the same screens the tests use; and a security review of the new code is in `docs/SECURITY_REVIEW.md`.

- **Setting a film up from a preset, and a first-launch question.** Starting a film from a preset now shows *Set up from this preset* on the New film sheet: the **length** to aim for, the **number of episodes** for a series preset, and under **Advanced** a different visual style, acting, editing or colour preset (each is added after the preset, so yours wins). The frame shape starts at the one the preset asks for, and the story type and title are the same fields as ever. All of it is remembered with the film and appears already stacked in Presets, where you preview and apply it; the length you chose is kept as a preset of your own that comes last, and the episode count fills the series plan. Nothing in the film changes, and nothing is made or charged, until you apply it. A person with no films who has not answered is asked once **What would you like to create?** (a film from my story, a short video using a preset, an animated film, open an existing project); each answer goes straight there, *Not now* closes it for good, and *Help me choose* on Home asks again. Someone who already has films is never asked.

- **New pictures for the format presets, and two new presets.** All 17 format presets (the micro-dramas, shorts, explainers, documentary, commercial and so on) now show your own pictures instead of the pack's labelled tiles, and a test checks that no two presets share a picture. Two presets are new, both data-only and built from presets that already exist: **Children's Story** (storybook look, expressive animation acting, warm colour, widescreen, about 3 minutes) and **Biblical / Historical Animation** (epic storybook look, restrained acting, intimate dialogue editing, warm colour, widescreen, about 5 minutes). There are now 37 presets.

- **A new Home screen.** *What will you create today?* offers three ways to begin: **Start from a story** (drop a screenplay anywhere on the screen, write an idea, or choose a file: all as before), **Create from a preset**, and **Continue creating**. Six featured presets are shown with their pictures (the same 35 presets and pictures the Presets sheet uses, read from the one list); **View all presets** searches and filters them by kind. A preset card opens its details (what it sets, what it stacks, and that nothing is made or charged), and **Start a film with this preset** opens the New film sheet with the preset's frame shape chosen. The choice is remembered with the film and shows up already stacked in Presets, where you preview it and apply it when the film has its shots (nothing in the film changes before that). Recent films are cards with their stage, frame shape and day, one click to continue, the latest marked; a long list shows a screenful with *Show all*; an empty list says so kindly. A missing picture falls back to a plain tile. Free; no provider is called.

- **Compositing for layers (Unified Studio, milestone 5, first slice).** The Layers panel has a new **Mix and effects** section (and a layer's glow and blur, built earlier, now have their sliders there). **Mix with the picture** gives a layer a blend mode (multiply, screen, overlay, soft light, hard light, darken, lighten, add, difference); the finished film does the arithmetic in full-range RGB with the HD matrix written out, only while the layer is up, and the rest of the film is left as it was; the player shows it too. **Show only through a shape** (oval, rounded box, rectangle, with a size and a soft edge, or turned inside out for a vignette) hides the rest of the layer. On a picture layer, **Cut out a colour** removes a screen colour even in shadow (it compares which colour it is, not how bright), with a soft edge and a slider that takes the screen's colour off the edges of what is kept. Free and local. Not built yet: keying or blending video clips (layers are still pictures, text and shapes), animated or drawn masks, and tracking.

- **Polish my film.** When every required step is done, the line under the film's header ('Everything is in place. The film is ready to export.') gains a **Polish my film** button. It opens the Studio and walks through the three finishing tools one after another: the cut suggestions, then colour, then titles. Closing a sheet moves on to the next; a small bar says what is left and has **Stop here**. Nothing is applied except what you accept in each sheet, and every one can be undone.

- **The Guide now leads to the new tools.** Besides the path from story to export, the **Guide** lists four optional, free steps: **Start from a preset** (offered before anything is made), **Tighten the cut**, **Colour**, and **Titles and lower thirds**. Each one's *Take me there* gets the film ready and opens the Studio with that sheet already up, so there is nothing to hunt for in the rail or the menus. They never hold up the path: a film with every required step done is still ready to export.

- **Motion graphics (Unified Studio, milestone 4, first slice).** A **Motion graphics** sheet (the Layers menu's *Motion graphics…*, the timeline's *+ Layer* menu, or Ctrl+K) offers eight ready-made titles: lower third, title card, chapter title, place and time, callout, quote, big number and end card. Choose one, type its words (each has one or two boxes, up to 60 characters), see a picture of it drawn by the same code that draws it in the film, and press **Add at the playhead**. It becomes a few ordinary layers in one group, so you can still change the words, colours, timing and movement in the timeline and the Layers panel, and **Take it away again** removes just that group. Layers also gained **glow** (a soft halo in a colour you choose) and **blur**, drawn into the layer's own picture, kept in saved looks and templates, and unchanged for every existing layer. Free: nothing is generated and no provider is called. Not built yet: blend modes, masks, parent and child layers, motion paths, and building motion from a written request.

- **A restyled shot now says how the people themselves are built in that look.** The characters kept coming out smooth and glossy in Low-poly (and other looks) because the reference pictures show them that way and a model follows a picture before words. 24 of the most surface-distinct looks (low-poly, voxel, clay, plasticine, paper, brick, vinyl toy, felt, pixel art, flat vector, cel-shaded, hand-drawn, watercolour, comic, woodcut, ink, pencil, stained glass, mosaic, collage, cut-out, stop-motion CGI) now carry a plain description of how faces, hair and clothes look in that look, put early in the prompt, plus what they must not look like in the negative prompt. Other looks get a general rule. Not checked with a real render: if a look still comes out too smooth, the next step is a character sheet drawn once in that look and used as the reference.
- **Presets (Unified Studio, creative preset engine, first slice).** A **Presets** button on the rail (and in Ctrl+K) opens a searchable library of 35 presets, using the thumbnails from your preset pack: the pack's 18 (Vertical Micro-Drama, TikTok Story Short, YouTube Shorts, Instagram Reels, Animated Short, Historical Storybook, Product Commercial, Documentary, four micro-dramas, five short-form kinds, Cinematic Storybook 2.5D) and the layer presets they stack (seven storybook looks, three acting styles, three editing styles, two colour grades, three delivery versions). Add one or more to a **stack**: included presets go first, a later preset wins over an earlier one, and **a choice you already made beats them all**. **Preview what this changes** lists every setting as *New*, *Already so*, *Yours, kept* (with a *Replace mine* tick) or *Not available*, and says that nothing is regenerated, no provider is called and your film keeps its own shape; **Apply** changes only settings (the film's look, its acting profile, its colour grade, its editing style, its delivery, its length to aim for, and the frame shape for pictures made from now on, which is again yours once pictures exist); **Undo the last application** puts back only what is still as it left it. Favourites, recently used, **Keep this as my own preset**, and **save as a file / add a preset file** (settings only: no paths, pictures, keys or LUT files; a bad or newer file is refused with a reason). Presets are data checked on load; a preset cannot run anything.
- **A vertical version that never touches the original, and a free micro-drama series plan.** The 9:16 export already made a separate file; now each shot can keep a chosen part of the wide picture (left, middle, right: **Presets, Vertical version**), and in a vertical version captions are kept clear of the bottom margin the delivery preset asks for (the original, its records and its exports are unchanged, proven by comparing frames). **Series plan** makes an editable plan for a season of short episodes (10 by default, 60, 90 or 120 seconds each, any number from 1 to 60) from an idea, using the people and places already in the film: for each episode a hook, an escalation, a turning point, an ending, continuity notes, a cliffhanger switch and an optional budget cap, with a shape that opens, builds, turns in the middle, hits a low point and closes. Every suggestion is marked *Suggestion* until you write or keep it (*Yours*); it is a scaffold, not a story written for you, and a cliffhanger in every episode is flagged as formula. **Check the plan** reports what is still a suggestion, who appears late, and the budgets you set; **save as a document**. Free: nothing is sent anywhere and nothing is charged.
- **The Smart Editor (Unified Studio, milestone 3, first operations).** A **Suggest…** button on the cut lane (and *Smart Editor* in Ctrl+K) opens suggestions for the cut. Each says **what** it would change, **why** it may help, **which clips** it touches and how much time it saves or adds, can be **previewed as a real before and after** (the film's own export of that part), and changes nothing until you press **Accept**; accepting is one change, one Ctrl+Z takes it back, and **Not this one** keeps it away for good (until you ask for the rejected ones back). Two rules are built, both free, local and deterministic: **tighten** (a clip with spoken lines that runs well past the time the words need: end it a little after the last word) and **give a listener more time** (a clip of someone listening straight after another person spoke, when the take has more picture or is a still). The editor **never trims a pause you asked for**: a beat you wrote that is still playing, *Hold the reaction longer*, or *More hesitant* switched on leaves the clip alone, and the sheet lists what it left alone and why (a draft that you never kept is not read). Three editing styles are built (*Restrained character drama*, *Intimate conversation*, *Rhythmic montage*); the other seven of the ten are listed as not built yet and cannot be chosen. You can also type a request ("tighten this scene", "give the audience more time on her reaction", "punchy"); it is read by keywords, says what it understood, and says plainly when it does not (continuity, transitions and camera movement are not built) instead of guessing. Nothing is sent anywhere and nothing is charged.
- **Preview copies of big clips, and a damaged edit record is never read as 'never edited' (Unified Studio, milestone 2, step d).** Under the cut lane's **More** menu, **Make preview copies of big clips** makes a small (540 lines) quick-to-scrub copy of every clip that is taller than 720 lines or larger than 60 MB, kept in the project's cache and used only by the Studio's player; the finished film (and Preview) always read the take itself, which a test proves by comparing the exported frames with and without copies. **Remove preview copies** deletes only those files. A change of take gets a new copy. Separately, a review of crash recovery found that a damaged edit record would have been read as an empty one and quietly turned the film back into its plan: now a damaged record is put back from its backup (and you are told, the damaged bytes are kept), and with no good backup everything stops with a plain message and nothing is written over it. (A separate recovery journal was not needed: every edit is already saved atomically with a backup.)
- **The cut lane in the timeline's Edit mode (Unified Studio, milestone 2, step c).** Edit mode of a film now has a **Cut** lane above the shots: every clip of the film's cut with trim handles (drag an edge; hold Alt on the end handle to roll the cut), drag a clip to move it, a marker flag, and a toolbar with **Undo, Redo, Split, Delete** and a **More** menu (ripple delete, trim to the playhead, close the gap, marker, lock the track, and the **Ripple** and **Snap** switches). Keys: **S** cuts at the playhead, **Delete** and **Shift+Delete** (ripple) take the chosen clip out, **Q** and **W** trim its start or end to the playhead, **B** puts a marker, **Ctrl+Z** and **Ctrl+Shift+Z** undo and redo the cut, a grade or a saved look (the Layers panel keeps its own when it is open), and **Alt+arrows** nudge a clip a frame (**Shift**: a second); the same things can all be done with the keyboard alone. Dragged edges snap to other cuts, markers and the playhead. The lane says plainly when a shot is not in the cut (with a *Place it* button), when a clip's shot left the plan, and when a layer now starts after the end of the cut. The Film strip view shows none of it. **The rest of the Studio follows the cut:** the shot cards, the transition handles, the voice and planned-sound lanes, the shot count, the player (it shows the right moment of a trimmed take), selecting a shot (it goes to where the shot is now) and the next/previous shot keys all use where each shot sits in the cut. A shot that is not in the cut is not shown as a card. Free layers and captions stay where they were put (the lane tells you when one now starts after the end).
- **The film's cut can be edited (Unified Studio, milestone 2, first two steps; the controls come next).** The film now has a real cut, kept in the film (`edit/edit.json`) in exact whole-number time (254,016,000,000 ticks a second, so every common frame rate is a whole number of ticks and no edit can drift by a frame). Behind the new `editing` door: cut a clip in two, trim its start or end (regular, or ripple so everything after it follows), delete (or ripple delete), move (or ripple-insert between clips), roll the cut between two clips, close a gap, place a shot that has no clip, markers, named ranges, lock/hide/mute a track, snapping to cuts and markers, and **one undo and redo that covers a cut, a grade and a saved look alike**. A film that was never edited is read from the shot plan exactly as before and nothing is written by opening it; the first edit stores the cut once. A shot added to the plan afterwards is *unplaced* and a clip whose shot was taken out is an *orphan*; the export leaves such clips out and says so, never silently. The export applies trims frame-exactly (checked against frame-numbered test footage), a shot cut in two does not dissolve into itself, and recorded voices, the shot's own sound and planned sound cues keep their place in a trimmed clip. The edit record is schema 2; a record from a newer FilmCrafter is refused, not written over. The hand-off files (EDL, XML, Premiere, Resolve) say the cut is not in them yet. There are no on-screen controls for these edits yet (milestone 2, step c).
- **Color Studio (Unified Studio, milestone 1).** A new **Color** sheet (rail, under *More*; Ctrl+K) puts a grade on the whole film, a scene or one shot: exposure, brightness, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation, vibrance, hue, lift, gamma, gain, and red, green and blue separately. It shows a before and after frame made by the same filter text the export uses, says plainly when a grade pushes the picture past white or into pure black, saves your own looks, and can undo the last save. **`.cube` LUTs** can be imported (strictly checked, copied into the film by content hash), labelled creative or technical with the colour space each expects and makes, and applied with an intensity. FilmCrafter's pictures are Rec.709, so a LUT for log, HDR or another space is kept but refused with a reason, never guessed. The grade lives in the film (`edit/edit.json`), not in the render project, so making the render project again cannot lose it; the colour match (the cast fix) still comes first, and the takes are never changed. Free and local.
- **Cinematic Storybook 2.5D, with six variations, and Style DNA.** A look can now be described as structured parts (character design, proportions, faces, line and outline, surface, palette, shadows, light, materials, backgrounds, depth, camera, animation, motion, expression, finish, and what to avoid) and the wording is made from them. The new looks (*Cinematic Storybook 2.5D*; *Storybook: historical*, *epic illustration*, *modern urban*, *folktale illustration*, *fantasy*, *educational documentary*) are written from the general visual grammar of the owner's own reference pictures, not from any picture or character, and are visual variations, not historical reconstructions. The reference pictures are not part of the product.
- **Performance Director, steps three to five.** On the **People** tab you can say what *kind* of character someone is (a person, a stylised person, an animal, a robot, a creature); only what you choose is used, and the prompt then names what can carry their feeling (ears and posture for an animal, head tilt and pauses for a robot) instead of a human face, worded for the film's look. Shots about lifting, running or pulling, and about a hug or a handshake between two people, get a short effort or contact line from the shot's own words. The **Emotional arc** section now points at places worth a look (a sudden swing, a stall, a long stretch at full strength, a drop with no step) and each can be dismissed. Behind the scenes there is an honest model label (*tested*, *documented*, *unverified*; acting quality is never called verified) and a delivery hint for a line taken from beats you wrote. All free and local.
- **Old music-video code removed.** The song-first screens that a film could never reach (three directions from a song, the Golden Path strip, the welcome tour, the song materials panel, the test-shot picker, Direct My Video, tempo and singer fields) and their engine and shell commands are gone. Films, their timing and captions are unchanged.
- **Performance Director (first two steps).** The **Acting** sheet now reads each scene and drafts what it is for, what each person wants and hides, and which spoken lines may mean more than they say. Drafts are labelled **Draft** and never reach a prompt; press **Keep this** or write your own and it becomes **Yours** (the only words that are used). **People** holds what a person is like (goal, fears, how stress shows), beside what the cast already says. On a shot, **Suggest beats (free)** gives a rule-based starting point, beats can carry eyes, head, posture and what changes, and nine one-tap directions (more restrained, less exaggerated, more vulnerable, hold longer, ...) are added to that shot only. Nothing here calls a provider or costs anything; the engine refuses to save beats or arcs that were not confirmed.
- **Prompt practice from the CINEDANCE block library.** A restyled shot now also says which rule matters most and what makes the shot wrong ("if the characters look like they belong to a different style from the background, the shot is wrong"), and tells the model to take from the reference pictures only who the people are and what the place contains, not their lighting, colour grade, depth of field, framing or rendering. "More restrained" (strong) now uses calibrated substitutions (a shout becomes a quiet exhale, shock a small recoil before any expression) and "Let the eyes tell the story" adds real gaze behaviour (micro-movements, irregular blinks, head and eyes agree, nobody looks into the lens).
- **A look for one shot now reaches the characters, and lives on the Keyframe tab.** Low-poly (or any look) had been applied to a tree but not to the girl under it: the prompt told the model to keep her skin, face, hair and clothes *identical* to the reference pictures, which are drawn in the film's look, and a model follows a picture before words. A shot or scene in a look of its own is now restyled as a whole: the people keep who they are but are drawn in the new look, the reference pictures are tagged "take what it shows, not how it is drawn", and the shot before is used fully when it is in the same look and only for layout when it is not. A shot in the film's own look is written exactly as before. New option **Keep the characters as they look in the film** (only the world changes). The control moved from the Shot tab to the Keyframe tab, where the picture is made; nothing renders when you change it and the price is still shown first. *Not yet seen with a real model.*
- **A calmer first run (a UX pass).**
  - **Connections is grouped by what the keys are for:** *Pictures and video* (you need one: Kie.ai is the easiest start; fal, Google and BytePlus the others), *Writing helper and picture checks*, *Voices*. Each row keeps the same shape whether a key is saved or not, and "Not connected" no longer wraps onto two lines; Remove is a small link next to Connected.
  - **The left rail shows the path** (Home, Project, Library, Studio, Looks, Review, Export) and keeps Supervisor, Acting, Continuity, Layers, Lighting, Colour match and Clean up behind one **More** button (remembered; Director Mode always shows them). Review and Export now come before the advanced tools.
  - **Fixed: the Studio's top-bar icons covered the inspector's title** ("Project", "Shot S01-04"). The inspector's header now leaves exactly as much room as the bar spills over it, at any window width, and Ask the Director moves into More when the bar is tight.
  - **Fixed: the Interface size dropdown in Settings had no name** for a screen reader (a critical accessibility fault the new scan found).
- **BytePlus ModelArk: Seedream direct from ByteDance.** A new picture provider (Settings > BytePlus key): Seedream 5.0 Pro (automatic), 5.0 Flash, 5.0 Lite, 4.5 and 4.0, asked for at the film's shape and the size the quality tier maps to, with references sent in the request as base64. BytePlus publishes its prices, so the price sheet is exact: Pro $0.045 (to 1.5K) or $0.09 (2K), plus $0.003 for each reference after the first; Flash $0.018, Lite $0.035, 4.5 $0.04, 4.0 $0.03. 4K is on 4.5, 5.0 Lite and 4.0 (Seedream 5.0 Pro stops at 2K everywhere). Every render still needs the confirmation and the budget check; the key goes only in the credential store and never in a message. *Not yet proved by a real picture.*
- **Fixed: a price in fractions of a cent was shown rounded down.** A 4.5-cent picture was shown (and counted by the budget) as 4 cents; sums are now rounded up to the cent and BytePlus spend is kept to a hundredth of a cent.
- **Seedream 5.0 Pro (and 4.5) at their largest size.** *High* and *Max* quality now ask a picture model for the largest size it offers, in the film's shape: Seedream 5.0 Pro 2K (Kie: `quality` high; fal: an exact 2048-pixel long edge), Seedream 4.5 4K. Draft and Standard keep the basic size. Seedream 5.0 Pro is a recommended card on fal as well as Kie, and the picker says *up to 2K* or *up to 4K* for the Seedream models (the sizes the providers publish; not yet proved by a real render here). Seedream 5.0 Pro has no 4K on either provider.
- **A bigger picture is never priced as a small one.** Kie's prices are learned from earlier renders; they are now kept per size, so a price learned at the basic size is not shown for a 4K picture (the price sheet says *Not priced yet at this size*, and the budget counts it at a high price until one is made). fal's per-megapixel price uses the real pixel count.
- **Fixed: a draft could ask for 4K.** A Kie picture model that lists 1K, 2K and 4K (Nano Banana Pro) was asked for 4K at every quality, Draft included, while the price shown was the learned price of a smaller picture. Draft and Standard now ask for the smallest, High and Max for the largest.
- **A look for one shot, or one scene.** A film has one look, but a dream or a memory can now be played in another. On the **Shot** tab, *Look for this shot* (first choice: *Same as its scene (or film)*), or the **Look** chip in the shot's header, which opens the look picker for that shot alone. A shot's own look wins over its scene's, which wins over the film's. It only changes what the *next* picture or take is made from: nothing is re-rendered, nothing is charged, and a new take still shows its price first. Projects without these choices behave exactly as before.
- **Look changed after this shot was made.** The note on a shot now compares its takes with the look the shot has *now* (its own, its scene's or the film's), so changing one shot's look flags only that shot. It never starts a render.
- **Choosing the film's look keeps the looks of scenes and shots.** Before, choosing another film look in the picker replaced the whole look setting; scenes and shots that had a look of their own would have been dropped.
- **The checks judge a shot against its own look.** The picture check and the take review no longer flag a shot that is meant to be in another look for not matching the film's.
- **Remaking the render project keeps them.** Rebuilding it from the Bible used to throw away every scene and shot look; it now keeps them. Picking, for a shot, the look it already has from its scene or the film no longer stores a pointless own look. The command refuses a folder that is not a project instead of making a project file in it.
- **Browser tests.** New dev dependencies (jsdom, Testing Library, Playwright, axe-core for Playwright): `npm run test:components` (clicked component tests), `npx playwright test` (browser tests on the screenshot harness, in the Edge Windows already has) and an accessibility scan of every harness screen (43, WCAG 2.1 A and AA, none found). The look panel now stays open after its look is cleared, and the picker for one shot returns only the chosen look. Fixed the look-changed note's warning icon (squeezed and centred against three lines) and shortened the panel tag.
- Tests: the order shot, scene, film; older projects; an unknown look; a bad shot id, scene or look refused; the look in the prompt and recorded on each job; changing a look never queues a render or touches a take.

## 0.31.1 (2026-10-29)

- **Keys work after you drag the scrub bar.** Space (play and pause), J, K and the other playback keys no longer go dead while the slider has focus; the slider keeps its own arrow, Home, End and Page keys.

## 0.31.0 (2026-10-27)

- **The hand-off is read back before you are told it is done.** After the folder is written it is opened the way an editor would: every file a timeline points at must be there, no track may play two sounds at once or run past the film, the Final Cut XML must be well-formed with every clip defined, and the EDL must have one event for each shot with a take. Anything wrong is said in a sentence under the result; a clean folder says so. (It also found a real problem on a real film: very long titles made folder paths too long for Windows, so names are now kept short.)
- **Each track as one finished file.** The hand-off folder now has `audio/stems`: one stereo WAV per track (each voice, effects, ambience, music), as long as the film, so they line up from zero in any editor. This is also the way into After Effects.
- **When each voice falls (Sound plan, second tab).** For every shot with a voice: a strip that shows the picture, the J cut before it, the L cut after it, and each person's voice where the film's mix lays it. A voice with no recording yet is hatched, with its length estimated from its words. A shot whose voices run past its end is marked and says by how much. **Play the voices** reads a shot's recordings in order, a table read.
- **The video price beside the voices.** The Sound plan now says what making the video for the shots with people speaking would cost with the model Auto would use (including the lip-sync pass where one runs), from the app's own price tables and what that model has cost before. A shot with no price is counted as not priced and the figure is called a minimum. Nothing is spent from there.
- **Engine dependency advisories fixed.** Pillow 13.0.0 and pypdf 6.21.2 replace versions with newly published advisories (the whole engine test suite passes on them).
- **Sound on tracks for your editor.** The hand-off folder's OpenTimelineIO and Final Cut XML now carry each person's voice on a track of its own (Voice Sarah, Voice John...), and the approved sound effects, ambience and music on theirs, every clip at its real frame: the same place, J and L cuts, gaps and levels the exported film is mixed with. A looping sound is laid end to end to fill its time. The sounds are copied into `audio/voice` and `audio/cues`. For Premiere Pro and DaVinci Resolve, **Send to your editor** adds a third timeline, *shots with sound by track*, with the same shots over one audio track per voice and per kind of sound; the first two timelines are unchanged. Not in the EDL (it cannot carry this much).
- **The next step, always in view.** A slim line under the film's header says the one next thing to do (a fix first, then cast pictures, voices, keyframes, video, approval, export), with a button that goes there. **All N things** opens **Is this film ready?**: everything open, in the order a film is made, each with the reason and a button. A shot that is too short for its line can be **lengthened to fit in one click**, and put back. It only reads: a paid step sends you to Make, where the price is shown first.
## 0.30.0 (2026-10-27)

- **Hide the picture sheets.** In a shot's panel, **What the model is given** and **References** each have a **Hide pictures / Show pictures** link. One choice for the whole app, remembered on this computer: the thumbnails and the enlarged picture disappear everywhere they are listed and the panel shrinks to the names. It only changes what is drawn; the model is given exactly the same pictures.
- **Sound plan** (Shots screen, **Sound plan...**). One list that says, for every shot, how its voice will be made and why: *No voice*, *Voice-over* (made silent, mixed in at export), *Needs a voice*, *Model follows the recording*, *Laid over at export*, or *Model speaks* (a scene's native dialogue). It also warns when a shot is too short for its lines or has too many speakers, counts the lines that still need a voice and what speaking them would use of your ElevenLabs plan, and says how many tries to allow for (Draft or Final). Free: it makes and buys nothing. The only thing it can change is a shot's own **On-screen speaking** setting (Automatic / Someone on screen speaks / Nobody on screen speaks), and **Mark voice-over shots as silent on screen** sets that for the voice-over shots you have not set yourself.
- **V.O. and O.S. are kept.** `SARAH (V.O.)` and `JOHN (O.S.)` in a script used to lose their mark when the script was broken into shots. They are now kept on the line, and a narrator is treated the same way. Films broken down before this are unchanged until they are broken down again.

## 0.29.0 (2026-10-26)

- **Depth of field, chosen like an aperture.** On a shot's **Camera** tab, **Depth of field** offers *Very shallow (about f/1.4: only the eyes are sharp), Shallow (about f/2.8), Medium (about f/5.6)* and *Deep (about f/11: everything sharp)*. The request says it in a cinematographer's terms. Left on **Automatic**, shots about people get a softly out-of-focus background and wide shots are left alone; a choice you make stands in place of the automatic one.
- **J and L cuts for a shot's dialogue.** On the **Voice** tab of a shot with dialogue, **The line starts before the picture** (a J cut: you hear them before you see them) and **The line carries on over the next picture** (an L cut), 0 to 2 seconds each. They are used when the film is exported: the recording is not changed and the picture stays where it is. A lead can never push a line before the start of the film.

- **Composition is now built in.** Every picture and video request for a shot about people now says where they sit in the frame, worked out from the shot size, who is in it and which way the blocking plan has them facing: one person on a third with look room in front of the face and their eyes on the upper third line; two people on opposite thirds facing in; a horizon on a third and layered depth in a wide shot; the foreground shoulder and the opposite third in an over-the-shoulder shot; the thing they look at in a point-of-view shot. It is left out when a storyboard panel already sets the framing, and one switch turns it off for the film. On a shot's **Camera** tab, a **Composition** box draws the thirds grid with the points marked and shows the sentences that go into the request. In the pictures screens, **Thirds grid** draws the rule-of-thirds lines over the pictures so you can judge where people sit.
- **Pacing report** (Shots screen, **Pacing...**). Reads the cuts as they are and reports the rhythm scene by scene (a bar for every shot, tall for long) and where it works against the story: a shot too short for its own dialogue (a fault, with the length it needs), very short or very long shots, four of the same shot size in a row, identical shot lengths, a scene that does not open wide, a long exchange with no close-ups, a long speech in one shot, a scene much faster or slower than the rest, and transition effects on most cuts. Each finding has a reason, a suggestion and a button to its shot. It only reads.

## 0.28.4 (2026-10-22)

- **Messy, changing backgrounds.** Found by reading the picture's own record: the playground was only ever called "Lincoln Middle School - Playground - Day", with no description, no layout and no picture, so the picture model invented the fence, the tables and the building again in every shot; nine references went with it (four character sheets each for two people, and the previous shot) and none for the place. Four changes:
  - **A heads-up above the pictures** when a place that shots happen in has no description, layout or picture, with **Fill in from the story (free)** (it writes the story's own words about the place, never over a description that exists) and a button to open Places in Cast & World.
  - **A soft background for shots about people** (not wide or establishing views, and not when you chose the focus yourself): the request now asks for a gently out-of-focus background, which also hides what image models smear.
  - **Fine repeating patterns kept soft** in every request (fences, mesh, brick, leaves, grass: never sharp, noisy or moire), and the same words in the negative prompt for models that take one. This is the answer to background noise in the picture; the grain and denoise options in Colour match remain for the finished film.
  - **Two character sheets each when two or more people share a shot** (four for one person), so a place and the previous shot are not crowded out and the model is not buried in sheets.

## 0.28.3 (2026-10-22)

- **Fixed: the asset edit form was cramped.** Opened inside one narrow card, it broke file names into one letter per line and pushed the "what it shows" pick-list below. The form now takes the whole row of the list, shows each picture with its name on one line (shortened with ... if long), the pick-list beside it and the Replace and Remove buttons underneath.

## 0.28.2 (2026-10-22)

- **Assets can now be edited, replaced and removed.** In the **Reference library**, **Edit** used to open its form at the top of a long list, so on a card further down nothing seemed to happen. It now opens in the card you clicked, with the name, the notes and every picture: **Replace…** a picture with another, **Remove** one (it stays in the project folder, nothing is deleted), **+ Add pictures…**, and for a plain library reference the kind too. A reference that comes from **Cast & World** (a character, place or prop with pictures) is changed in the Bible, so the change lasts: before, a library edit of such a reference was rebuilt from the Bible the next time the film was prepared.
- **In Cast & World**, each picture of a character, place or prop can now be **replaced** in place (same spot, same label and kind unless you change them) and told what it shows (master sheet, front, side, back, expression, pose, wardrobe...).

## 0.28.1 (2026-10-22)

- **Yellow tint, noise and waxy skin.** Two layers, both free. (1) **Picture care in every request:** every picture and video request now carries a plain line asking for natural, true-to-life colour with a neutral white balance (no yellow, orange, sepia or golden cast), real skin texture (never smooth, waxy or airbrushed) and a clean image (no digital noise, heavy grain or over-sharpening), and models with a negative prompt are told the same as words to avoid. A shot that is warm on purpose (golden hour, sunset, candlelight, a warm look) keeps its warmth. On by default; switch it off per film. (2) **Colour match can now take out a colour cast that runs through the whole film** (the typical shot has the cast too, so matching shots to each other never could): it measures the film against neutral, says what it found, and moves every shot back by one shared offset you control, keeping each shot's own differences. It also has **Reduce noise** and **Add fine grain** (hides a waxy look). All of it is applied only when the film is put together; takes are never changed.
- Colour match now works with a single shot, and its options can be set before the shots have been looked at.

## 0.28.0 (2026-10-21)

- **A person's sheets now go where they fit.** Their identity pictures (turnaround, front, three-quarter, side, back, at most four) go to every shot they are in; their **expression, pose and outfit pictures go only to the shots they fit**, read from the words in the picture's name and the shot's words (worried finds anxious, sitting finds seated, "red coat" is sent for a shot that names the red coat). One of each kind per shot at most, and nothing is sent unless something really matches. Before, the first six pictures went to every shot whatever they showed.
- **A visible Materials button** at the top of every film (next to Guide and Costs) opens bringing in storyboards, sheets, shot lists and notes. It used to be reachable only from the Guide.
- **Action scene (Shots screen).** Plan a fist fight, armed duel, foot chase, vehicle chase or sports moment as 4 to 14 short shots: the place, each action cut from its reaction, cuts to details, the upper hand swinging to the ending you choose, the screen-direction line and what each person is carrying (a split lip stays split). Free, local and deterministic; edit any line; it adds NEW shots after a shot you choose and never changes an existing shot. Violence is kept to impact, reaction and consequence.
- The Action scene dialog is drawn on the page itself (the Shots screen's own layout used to push dialogs off-centre).

## 0.27.1 (2026-10-21)

- **The player's volume bar** is now a slim, rounded bar filled with the design system's gold, with a round thumb (it was a square blue block: two slider rules were fighting).
- **Playback controls.** The skip buttons now go to the **previous** and **next shot** (they used to jump to the very start and end, which is far less useful in a 58-shot film); the previous button first returns to the start of the shot you are in. Scrubbing and the skip buttons also carry on from the new place while the film plays. A film with no sound file now plays on its own clock (Play used to do nothing without a soundtrack).
- **Documentation brought up to date:** the Guide, Costs, bringing your own materials, the player, hearing the whole film's sound, the spending protections, the finished-film check and the Home "Continue" card are now in `docs/GETTING_STARTED.md`.
- **Real runs recorded:** the lip-sync retest (12 ElevenLabs and 32 Kie credits) and the first music run (12 Kie credits, two pieces) are in `docs/LIPSYNC_VALIDATION.md` and `docs/CREATIVE_PRODUCTION_EXPANSION.md`.

## 0.27.0 (2026-10-21)

- **Bring your own materials.** Besides a script you can now bring a storyboard (pictures, a folder, a zip, or a PDF with one picture per page), character, place and prop sheets, a shot list (CSV) and notes (.txt or .md). Open it from the **Guide** (a new optional step). It first shows a plan of where each piece would go: storyboard panels to their shots (by file name such as `S01-03.png`, or by order when the numbers agree, otherwise you choose the shot), sheets to the cast, place or prop they belong to (views such as front, side and turnaround are recognised; new entries only when named), the shot list into the shots' framing, movement, length, dialogue and notes, notes kept and optionally added to the Bible. Nothing is added until you tick and confirm; a snapshot of the film's records is taken first; a locked storyboard is never touched; a panel already chosen, or words you wrote yourself, are replaced only if you tick them; the same picture is never added twice; originals stay where they are. Free and local: nothing is bought or sent. Panels can also become the framing reference for their shot's hero picture (free; the picture is still made, and priced, later).
- **Home: "Continue where you left off"** shows the film you worked on last with one button, and the recent films say "Today", "Yesterday" or "3 days ago" instead of a date.
- **Friendlier faults.** A fault in the program itself (a TypeError and the like) now shows one plain sentence ("Something unexpected happened on this screen. Your project is safe...") instead of the technical text, which goes to the console. The same holds when the fault arrives as text.
- **The finished film is checked.** After an export the file is read back once and compared with what was asked for: the picture's length, sound and picture in step, no sound track, silent sound, a long black stretch, a long frozen stretch (expected, and only noted, in a draft with slates). The Export sheet says in one line that all is well, or lists faults and things worth a look, with where they are. If the check cannot run the film is kept and it says so. Free and read-only (ported in spirit from Pulseframe's Export Guardian, rewritten for FilmCrafter's exports).
- **Paid batches need a one-use confirmation from the app's shell** (ported from Pulseframe, S-01). A render can only be queued with a random, single-use token that expires in two minutes and is bound to that exact project, provider, kind and set of shots; a screen that forgets to ask is refused instead of charging. The engine also refuses a single batch of more than 120 shots or about $250, whatever the budget says. Tests list the only screens allowed to queue paid work.
- **One accessible dialog for the whole app** (ported from the Pulseframe repo). Every dialog now goes through one `Sheet` component: it is announced as a modal dialog with its name, Escape and a click on the backdrop close only the top one, Tab stays inside it, and focus goes back to the control that opened it. Questions asked by the app (`ask`, `askText`) join the same stack, so Escape answers the question and not the dialog under it. 40 dialogs were moved over; a test fails if a screen builds its own sheet panel again. The Guide and Costs buttons got accessible names that contain their visible words (the accessibility checker flagged them).
- **Quality gates.** `cargo clippy -D warnings` is clean (one command allowed to keep its public argument list), the four SHA-1 uses that only make short names and tags are marked as not security uses (bandit now reports nothing at medium or high), and a manual **Security audit** workflow (JavaScript, Rust and Python packages, plus bandit) sits beside the existing manual Build workflow. Nothing runs by itself on GitHub, as before.
- **Fixed: two storyboard pictures brought in within the same second could overwrite each other** (`make.import_media` named files by the second). They now get distinct names.
- New: `docs/MARKET_AND_PRODUCT_PLAN.md` (market, pricing hypotheses, plan, and what is worth porting from the Pulseframe repo).

- **What this film has cost.** A new **Costs** button at the top of every film opens a plain summary of the film's paid work: pictures, video, lip-sync, voices, sound effects and music, by step and provider. It reads the records FilmCrafter already keeps. A figure is called *reported* only when the provider's own reply carried it; anything else is shown as an *estimate*, never blended in. Kie credits, ElevenLabs credits and fal dollars are never added together. Work whose outcome is unknown is listed apart and not counted. It only reads (a test proves it changes no file, even when a record is damaged) and the screen has no way to start or pay for anything. The writing helper's cost is not tracked and the screen says so.

## 0.26.2 (2026-10-15)

- **Hear the whole film's sound.** Sound & Music > Scenes now has "Hear the whole film" (Everything, Voices only, Effects only, Ambience only, Music only) next to the per-scene buttons. It lays every scene's recorded voices and approved sound end to end, with the music dipping under the voices, so you can judge the whole soundtrack before exporting. It is free and local (no AI call), does not change the film, and ignores the loudness target, which only the export applies. Films longer than 20 minutes are previewed a scene at a time. The saved "solo" setting still never affects the exported film (tested).

## 0.26.1 (2026-10-15)

- **"Your first film" guide.** A new **Guide** button at the top of every film (it also opens by itself once, on a brand-new film) shows the order a film is made in: story, cast, voices, shots (Pro), pictures, video, sound (optional), export. Each step shows whether it is done, what it costs in words (with the live price of one test shot where it can be worked out), and a "Take me there" button. It only reads and points: it never makes or buys anything, and every paid step still shows its own price and asks first. A test guards that the guide contains no paid-work calls.

## 0.25.4 (2026-10-15)

- **Fixed: the Direction library's "All" tab was clipped** (only a sliver of each colour band showed, the names and notes were cut off). A long list inside a fixed-height panel squashed every card; the cards now keep their full height and the list scrolls. The same fix covers the other card lists built the same way (the approve grid and the select-and-review grid).
- Checked every main screen at 1000 px and 1280 px wide for anything pushed outside the window, and with the accessibility checker (WCAG 2.1 A and AA): no findings. The screenshot sweep gained scenes for the Sound & Music areas and the Direction library's All tab.

## 0.25.3 (2026-10-14)

- **Shot, production and continuity records are now saved the safe way** (atomic, locked, a damaged record is kept and reported instead of being mistaken for a missing one, the last good copy is used when there is one). This is the same layer the film, voice, cast, Bible and audio records already use.
- **The sound-effect price learns from what your account really paid.** ElevenLabs charged about half of its published rate in the first real runs, so after two sounds the price shown is your own rate (still an estimate, with the safe upper figure beside it). A spending limit is still checked against the safe figure.
- Documentation: the handover, README, QA report and the lessons from the real runs are up to date.

## 0.25.2 (2026-10-14)

- **Edit timeline: shot cards stay readable at any zoom.** Narrow cards used to pile their number, a "No image yet" note, the voice mic and the status on top of each other. Now the card shows what fits: only the shot number when it is very narrow (and the full id as a tooltip), the number and a small mic when narrow, and the picture note and status only when there is room.
- **Fixed: small buttons looked broken in many places** (icon above its text, wrong width, e.g. "Help me write", Search). The cause was my own: the Sound & Music wrapper used the class name `.sm`, which is also the app's small-button size, so every small button in the app became a stacked flex column since 0.25.0. The wrapper is renamed and a test now forbids the collision.

## 0.25.1 (2026-10-14)

- **Fixed: library voices could not be played.** The "Hear" button on a library voice did nothing and showed a red "!" (reported). A safety check added in 0.24.0 refused audio files that the voice library labels as plain text, which is true of about half of its samples. The file's real content now decides, so all of them play again.
- **Voice dialogs, tidier.** The voice library, Design one and Clone my own: a quiet "Use this voice" / "Keep this one" instead of a loud button on every row, a calm "Hear" control with a plain "Could not play it / Try again", short model names with the description underneath (nothing clipped), and a clone dialog in three clear groups (recordings, the voice, permission) whose button says exactly what is still missing. Consent and every price question are unchanged.
- **One set of controls.** A shared rule file (`src/ui-system.css`) gives buttons one height rhythm and a few clear kinds (main action, secondary, quiet choice, text-like, destructive), one focus ring on every control, one look for disabled controls, and a note pattern for "why is this off". The big amber bar at the bottom of each film stage is now a compact amber-outline button; Settings' per-provider Save is quiet. See `docs/UI_REFINEMENT.md`.

## 0.25.0 (2026-10-14) — Creative production expansion: Sound & Music, voice direction, audio mixing

- **Sound & Music in Cast & World.** A new tab: each character's voice (the voice they have, a profile of how it should sound, an *approved* flag that nothing replaces silently), a library of sound effects and one of music (import, hear, describe, tag, link to places, props, characters and scenes, approve, take out and bring back; nothing is ever deleted), the film's sound style, and **Scene sound**: each scene's planned soundscape. Nothing in the tab costs anything.
- **Directing voices.** Keep a *spoken version* of a line apart from the screenplay; **Make another take** (a different performance of the same words, priced first, old takes kept); **Make this sound more natural** (optional alternatives from your writing AI, price first); **Suggest voices for this character** (the AI proposes what the voice should be like; matching voices from your own library are found on this computer, free); **Voice a scene** (one price, one yes, a spending cap; a failed line does not undo the others); **Table read** (hear the whole scene before any video).
- **Planned sound (audio cues)** with fades, loops, level, ducking, mute; the **sound director** (writing AI, price first) and **Quick ideas** (free) look in your library first. Cues are plans: they never change a sound file, and they say when the sound or the shot changed since.
- **Make a sound effect or music with AI** (ElevenLabs sound effects, ElevenLabs Music, Suno through Kie.ai): price first, the unknown price accepted, the rights shown (**not established for any of them**: everything is saved as "commercial use: not known" and flagged until you confirm), recorded in the ledger, never retried when unclear, and a sound made once is reused free. Not yet run for real.
- **The Edit timeline shows the planned sound** (effects, ambience, music lanes under the voices). **Export mixes it**: music and ambience dip under voices, a limiter keeps the sum from clipping, an optional loudness target (-23, -16 or -14 LUFS), mixed in blocks so long films use little memory. A film with no plan exports exactly as before.
- **Nothing silently out of date.** Each video take now remembers the exact voice it followed; a replaced, removed or added voice, a replaced sound, a resized shot, or a film exported before its sound changed is listed under *May be out of date*, with the options (each shows its price first). Approved work is never touched.
- **AI model registry.** Which models each provider offers, their prices (or that none is stated), whether they are still listed and when they were checked; kept on this computer apart from the app and from every film; refresh from Settings (free reads). ElevenLabs' own credit multipliers are used in price estimates. A model that goes away is marked, never removed; models behind approved work are reported and never swapped.
- **Before an update**: a snapshot of every recent film's records and a copy of the app's settings (never a key). The in-app updater itself waits for a public releases location, a signing certificate and an updater key (`docs/UPDATES.md`).
- Not done on purpose: no paid call was made; the real lip-sync test (`docs/LIPSYNC_VALIDATION.md`) and a first real sound or music run still wait for your authorization and a cap.

## 0.24.0 (2026-10-14) — Phase 0: stability, safety and data protection

- **No paid voice call without a yes, enforced by the engine.** Designing a voice, keeping a designed voice, cloning, speaking a line and previewing are refused by the engine unless the request is confirmed (cloning also needs a separate consent; designing also needs you to accept that ElevenLabs does not publish its cost). Every screen asks first and says the provider, the cost (or that it is unknown), and whether a voice slot is taken.
- **A record of what voice generation used**, `voice/ledger.json`, shown under the voices: what ElevenLabs *reported* and, kept apart and marked *estimated*, FilmCrafter's own count. An optional per-film limit stops a call before it would pass it.
- **No double charging.** A request that was sent and never answered is *not* sent again: FilmCrafter says it is not sure whether you were charged, and you say *charged* or *not charged* after looking at ElevenLabs' usage history. Retries only happen when the provider never took the request (a slow-down reply, or no connection at all).
- **Damaged files are never turned into empty ones.** The film's own records (film.json, voice.json, cast.json, the ledger) are read and written through one safe layer: a damaged file is kept as `…corrupt-<time>`, the last good copy (`.bak`) is used if there is one, otherwise you are told and nothing is overwritten. Writes are atomic and locked, so two things saving at once no longer lose a record.
- **Backups of the film's records** (script versions, Bible, cast, voices, notes) when a film opens and whenever they change, 30 kept, checked before a restore, restorable from the Backups sheet (never deletes anything; never rolls back the spending record).
- **Safer opening of other people's files.** A `.filmpack` is checked before anything is written (number of items, absurd expansion, links, odd names, free disk space) and a half-written folder is removed. Library voice samples must really be audio. The app's media access is narrowed from the whole home folder to the projects folder plus the film folders you open.
- **Honest update check:** it was pointed at a release list that is not public, so it could never find anything. It is now off (nothing is asked, and Settings says so) until releases are public.
- Small: one list of which voice models read `[tags]` (the engine's); the "song's vocal" wording on a shot's changes is now "voice or sung line"; a dead timeline CSS rule is gone; `.gitattributes` added.
- Fixed on the way: on Windows a lock file could be refused for an instant while another process removed it, which could fail a save (found by a six-process test, one run in eight; fixed in the new layer and in the render queue's own lock).
- Not done here, on purpose: nothing was pushed, released or installed, and no paid call was made; the installed app has not been walked through.

## 0.23.4 (2026-10-13)

- **Fixed for good: the lower voice lanes were cut off in Edit mode** (reported twice). The cause was not the mouse wheel: the timeline's own vertical scrolling had been switched off by a clash between two stylesheets (`overflow-y: hidden` beat `auto`), so anything below the timeline's height was simply clipped. The Voices area is now a proper **band**: a header row ("VOICES · 12 of 23 lines voiced · Show all 7") and a fixed three-lane area with its own scrolling, a soft fade where there is more below, and a thin gold scrollbar. **Show all** opens it to up to eight lanes (the timeline grows to fit; each film remembers the choice). The names stay in view as you scroll sideways. The timeline itself can scroll vertically again if anything else overflows.
- **Edit mode, sleeker.** The duplicate "+ Add layer" pill that sat on top of the layer bars is gone (the header's **+ Layer**, **Y**, and a right-click on the row still add one).

## 0.23.3 (2026-10-13)

- **Fixed: the lower voice lanes could not be reached in Edit mode** (reported: "can't see the lower parts"). The timeline has a fixed height, and the mouse wheel scrolled sideways everywhere, so a film with many speakers showed three or four lanes and hid the rest with no way down. The timeline now makes room for up to five voice lanes, the wheel scrolls the lanes up and down when you are over them and there are more than fit (over the shot cards it still scrolls sideways), and the timeline's scrollbars are thin and gold so you can see them. You can still drag the timeline taller in Edit mode.

## 0.23.2 (2026-10-13)

- **Edit mode, tidied** (reported: "the UI of the edit mode is ugly"). The empty Layers lane's hint was a paragraph that spilled over the shot cards; it is now one quiet line inside its lane (the long explanation is its tooltip). The transition handles, one at every cut, were a busy row of buttons; they are faint until you reach for them (set transitions stay gold). The voice lanes have an even rhythm, a soft band behind every other person, rounded name chips, and a slot too narrow for its words shows a clear **+** instead of a stray dashed box.

## 0.23.1 (2026-10-13)

- **Fixed: a short line would have been refused by Kie.ai's Seedance 2.** Kie takes reference audio of 2 seconds or more, and the app sent your recording as it was, so a 1.5-second line went out as a 1.5-second file. The clip for a shot is now as long as the shot, with quiet after the words (a lip-sync pass also wants audio the length of the take). Tested: a 1.5 s recording becomes a 4 s clip with the voice at the start.
- **Honest documentation about lip-sync.** The guide now says what is and is not promised: the request is built the right way (checked on a real film: recording sent as reference audio, the model's own sound off, "speaks along" in the prompt), but Kie's documentation for Seedance 2 does not promise that reference audio moves the mouth, so test one speaking shot first and use *Lip-sync this take…* if it drifts. Not yet seen on a real take.

## 0.23.0 (2026-10-13)

- **A calm timeline: Film strip | Edit.** The timeline could be dragged taller or shorter and zoomed until the pictures were squashed or stretched, which is powerful and easily ugly (reported). The Studio's timeline now has a switch. **Film strip** (the default for every film) has one fixed size: no resize handle, shot cards at one height (112 px) so a picture is never distorted, no layer or voice lanes. **Edit** is the full timeline exactly as before (drag the height, layers, Compact, and the voice lanes). Each film remembers its mode.
- **Voices moved to the panel, under Video.** The Video tab's top is now **Voices in this shot**: a card for each speaker (voice, voiced or not, length), and opening one puts the whole line editor (hear, record, add a file, speak with feeling, takes) inline; a shot with one speaker opens straight onto them. A name there is a drop target for audio files. The Shot tab shows a one-line summary and a link to it. The line editor is also still a sheet (from a clip in Edit mode, **Direct…** on cards and the Voiceover screen).
- The voice lanes only appear in Edit mode, so the Film strip stays clean.

## 0.22.1 (2026-10-13)

- **Fixed: library voices could not be played.** In *Give a voice… From your library*, the sample players showed 0:00 and did nothing (reported with a screenshot). The app only plays local audio, and ElevenLabs' samples are remote links. Each sample is now fetched into the film (free, nothing is made or paid for) when you press **Hear**, then played from there. Only ElevenLabs' own links are fetched (https, on elevenlabs.io or its public sample bucket), never followed to another address, at most 3 MB, and your key is sent only to elevenlabs.io. The app's security policy was **not** loosened. Checked for real: four of your library's samples fetched and decoded (4 to 40 seconds).

## 0.22.0 (2026-10-13)

- **Voice lanes on the timeline.** Under the shots, one lane for each person who speaks, with a clip in every shot where they do: filled (real waveform, to scale) when recorded, dashed amber with the words when not, marked *spoken* when ElevenLabs made it. Drop an audio file on a clip to give it to that person; click a name to choose, design or clone their voice. Hidden in the Compact timeline.
- **The line studio.** Click a clip (or **Direct…** on a card or the Voiceover screen): hear, record, add a file, or have the line spoken in the person's ElevenLabs voice with **feeling and reactions** (`[whispers]`, `[laughs]`, `[sighs]`, any feeling in plain words) on Eleven v4, with the price shown and a yes asked first. **Takes:** every spoken version is kept; hear them and switch for free. The film's written dialogue is never changed, so the direction never reaches a picture or video prompt (tested).
- **Eleven v4 and v4 Turbo** are in the model list (v4 is the default). A key that lacks a permission now says which one. Attaching the take that is already attached no longer archives anything for no reason.
- **Tried for real with ElevenLabs** (a library voice, Eleven v4, a handful of short lines, about 100 credits in all): a line spoken, a directed take (`[sighs]`), a second take, switching takes at no cost, and a voice **design** (three options came back; none was kept). **Still not tried for real:** cloning (needs consent and a plan that allows it), keeping a designed voice, the microphone recorder, and the plan line (your key needs the `user_read` permission).
- Engine: `cast_voice` gained `takes` and `use_take`; 4 new tests (29 in that file) with ElevenLabs faked.

## 0.21.1 (2026-10-13)

- **Fixed: a `.filmpack` would not open.** Choosing a film file (File, Open, or double-clicking it) said "That isn't a FilmCrafter project." The app only unpacked the older `.pulse` kind, so a `.filmpack` was treated as a folder and refused. It is now unpacked into the projects folder (under a new name if one of that name is there) and opened, from the Open dialog, from Recent and from a double-click. Reported with a real pack (SUMMIT SPROUT ... Final Version 2, 318 files, about 1 GB); the engine's unpack was run on that file and gave a complete film (21:9, every file present). A test keeps the two file kinds together.
- Known limit: a film unpacked into a folder whose path is very long can reach Windows' 260-character path limit (the longest path in that pack is about 170 characters under `Documents\FilmCrafter`, so it fits).

## 0.21.0 (2026-10-12)

A pass over the whole app for what was left of PULSEFRAME, for the voices, and for the golden path.

- **The File menu works for films.** It said "New Music Video…", "Open Project…" and most items did nothing from the film screens. Now: New Film…, Open Film…, Save (your film is saved as you work), **Save a Copy as One File (.filmpack)…**, Restore from Backup…, Export… (goes to the Export step), Show in Explorer, Close Film, and Simple/Director mode from the View menu, from any screen of a film.
- **A film in one file that really contains the film.** The one-file save used to pack only the render project (no story, cast, shots or recordings). `.filmpack` packs the whole film: story, cast, shots, your recordings, every picture and video made, and the render project, without rebuildable caches. Opening one unpacks it as a new film and never overwrites; files from earlier versions (`.pulse`) still open. Tested: a round trip, naming, never writing outside the new folder.
- **FilmCrafter's own file icon.** Saved films (`.filmcrafter`, `.filmpack`) show the FilmCrafter document icon (your design); the old waveform icon and the `.pulse` and Producer-package registrations are gone, so FilmCrafter no longer claims PULSEFRAME's files. Installer and app descriptions no longer say "music video".
- **Voices: three real bugs.**
  - A shot with a spoken line but no recording used to send the film's soundtrack (usually silence) to Seedance as "the voice" and tell it to speak along to it, with the line quoted. It now sends nothing and just says who speaks (probably why your first two videos came out mute).
  - Joining two shots lost the recording of the shot that went; deleting a shot left its recording filed under an id a new shot could be given again. Recordings now move with a joined shot and are put aside (not deleted) with a deleted one.
  - File names like `FRIEND1_S01-02.wav`, `friend_1`, `Friend 1` all find Friend #1.
- **A stale ghost in the continuity.** Scene blocking kept a character from an earlier broken breakdown ("Summit Sprout: …") and put it into the prompts; blocking now follows the shots and forgets people who left (found by the audit tool).
- **Golden path.** `docs/GOLDEN_PATH.md` states it; the app says it: at the top of Pictures and Video a gold note asks you to **test one shot** before making them all, and on Video reminds you to attach voices first. The step bar's hints say so too.
- **Sound panel** says Soundtrack (not Song), says whose recording is laid over the shot and warns when the model's own sound could add a second voice.
- **The model picker is tidy.** Recommended models are cards (name, family, marks); "All models" opens a search and a grouped list; the id box is tucked away.
- **Animation principles have pictures**, one for each of the twelve.
- **Bigger faces and pictures** in Cast & World (the list's thumbnails and the pictures of people and places).
- **Wording.** Captions, lip-sync notes, previews, insert-a-frame, directions and the shot panels say film, voice, speaking and recording instead of song, vocal and singing. The in-app mark is the F on a film strip. Unused music artwork was removed, and PULSEFRAME-era documents moved to `docs/legacy`.

## 0.20.0 (2026-10-12)

- **Drop a voice on the person.** Dragging a recording over a shot card lights up the people in it; dropping on a name gives the file to that person at once (no match table). Every quick attach shows a note with **Undo** for seven seconds (a voice it replaced is kept in `voice/_removed`).
- **Record a line in the app.** **Record** beside a name on a card, **Re-record**, or **Record the missing voices** on the Voiceover screen opens a recorder: the line in large type to read from, a level bar, Space to start and stop, silence trimmed from the ends, then **Keep this take** (Enter) or **Retake** (R). Keeping attaches it and moves to the next person or shot with no voice. The shell gained one small command (`save_voice_take`) that saves only a well-formed WAV of at most 64 MB to `~/.filmcrafter/incoming` under a name it makes itself, and clears takes there after a day. A blocked or missing microphone says what to do. **The microphone has not been tried in the installed app.**
- **Custom voices with ElevenLabs, inside the app.** Voiceover now has **Voices for your characters**: give each person a voice from your ElevenLabs library, **design** one from a description (hear a few options, keep one) or **clone** one from your own recordings (consent ticked first; needs a plan with instant cloning). A person with a voice gets **Speak it** (on the Voiceover screen and on the card): the characters and credits are shown first and a yes is asked for; a line already spoken in that voice is free. Spoken lines are attached like any recording, marked *spoken by ElevenLabs*, and your own recording replaces one any time (the spoken one is kept in `voice/_removed`). **Speak the lines with no recording** does them all, price first. New engine module `cast_voice` (the engine itself refuses to spend without `confirmed` or to clone without `consent`), one new shell command (`film_cast_voice`) that gives the engine only the ElevenLabs key, and 17 engine tests with every ElevenLabs call faked. **Not tried against the real ElevenLabs** (no ElevenLabs key was stored on this computer): every request follows ElevenLabs' published API, but the first real run is still to be done.
- **A snugger Home card.** The drop card is shorter (430 px minimum height, 52 px of padding instead of 600 and 120), so the clapperboard, the line and the buttons sit together and **Recent** shows without scrolling.
- Guide: the Home picture and text describe the clapperboard; the voice section covers dropping on a person, recording and the waveform; a new "Which picture model" section covers Nano Banana 2.1 and the 29 October retirement of the older Google model.

## 0.19.0 (2026-10-12)

- **Nano Banana 2.1** (Google's image model, released 2026-10-06). Google's own key now makes keyframes with `gemini-nano-banana-2.1` by default (up to 14 reference pictures, 1K/2K/4K, and the extreme shapes 1:4, 4:1, 1:8 and 8:1 are offered); the older `gemini-3.1-flash-image` stays in the list but is marked as retiring, because Google shuts it down on 2026-10-29. Kie lists it as `nano-banana-2-1` (10 reference pictures, 1K/2K/4K); the app already reads a model's exact id from Kie's schema, and a live fetch confirmed it. fal's `google/nano-banana-2.1` (text only) is treated as unable to see your pictures and `.../edit` as able to. **Not yet done:** fal's 2.1 is not the automatic choice (no fal key was available to check it), and 2.1's thinking level and web-search grounding are not passed on.
- **The Home screen is calm.** The busy board (cameras on an orbit, storyboard frames, a scan line, a pulsing button, a travelling dot) is replaced by one clapperboard above the heading: the arm lifts, the board eases up a little, the arm claps shut and the board settles back, then it rests. Dragging a story over the card makes it clap faster with a warmer light. Still with reduced motion.
- **A waveform on the Voiceover screen.** Each recording shows its shape beside the player, drawn when the row scrolls into view (the shell may now read your own files for this: `asset:` was added to `connect-src` only).
- **Big films draw faster.** Make cards and shot-list scenes that are scrolled out of view are skipped by the browser: on a 300-shot film relayout fell from about 115 ms to about 34 ms in the test harness.
- **Small windows.** The window's minimum height went from 700 to 660 so it fits a 1080p screen at 150% display scaling (about 690 px usable).
- Removed `blueprint.ts` and its tests (nothing used it once the board went).

## 0.18.0 (2026-10-12)

- **Fixed: a friend drawn in someone else's clothes.** The previous shot's picture was always sent as a continuity reference ("match its set, light, wardrobe and props"), so a shot of Lila and two friends, following a shot of Chloe under a tree, drew a friend in Chloe's overalls. It is now sent only when the two shots share a person, and then only for the people they share. (Reported in use, with the pictures.)
- **Fixed: "two friends in tow" had no friends.** The shot breakdown only found people named in the action. A plural ("friends") now means the scene's numbered friends (Friend #1 and Friend #2), and "Friend #2" written in the action is found. Summit Sprout's S01-03 was given its two friends; re-make its picture.
- **Fixed: a Word (.docx) screenplay was cut after 6,000 characters, silently.** Found while cleaning up (the Word reader lived in a module only meant for dance notes). A Word screenplay is now read whole.
- **The music-video engine code is gone.** After the screens and commands in 0.16.1, the engine modules behind them were removed in three batches, the full test suite after each: dance, choreography, producer packages, onboarding, shows, the show script, show finish, voices, lyrics and song analysis, plus their tests. The engine goes from 92 modules to 81 and 1,877 to 1,732 tests; the few helpers films still used moved to `captions`, `fonts`, `overlays` and `story`. Heavy audio packages (`librosa`, `scipy`, `faster-whisper`) are no longer listed; `demucs` is optional. `scripts/engine_reach.py` shows what the app can still reach.
- Kept on purpose: the shared render pipeline (the song map, the plan, the render project), and native-dialogue code in the render (the model speaks the lines), which has tests but no screen.

## 0.17.0 (2026-10-12)

- **Fixed: choosing 21:9 gave 16:9 again.** The Shape list in the Keyframe and Video panels saved the shape on the film's render project only, and the render project is rebuilt from the film (which still said 16:9) the next time anything synced, so the choice silently came back as 16:9 (reported in use; it also explains the 21:9 in a screenshot next to a 16:9 picture). A film's shape is now set on the film itself from every place it can be chosen. Tested with the same path that failed.
- **Voice at the card and on the timeline.** Each Make film card shows who speaks in that shot with a play button and length, or **Add voice…**; on the timeline each shot card has a small mic (green when every voice is recorded, amber when some are, hollow with a + when none) and a thin bar showing how much of the shot the recording fills; the Studio's shot panel has a **Your voice** section. **Drop an audio file on a card or a timeline shot** to attach it: if the file is clear it is attached at once, otherwise the Voiceover sheet opens on the match table for that shot. Clicking a timeline mic opens the sheet for that shot. The full Voiceover sheet (every shot) is still there.
- Tests: the shape save path (backslash and slash paths, films and non-films), and structure tests for the voice on cards, timeline and shot panel.

## 0.16.2 (2026-10-12)

- **The voiceover is now easy to find.** It was only on the Shots screen, which is hidden in Simple mode, so it could not be found there (reported in use). It now opens from a **Voiceover** button in the Studio's top bar and from a **Voiceover…** link under Soundtrack on the Export screen (which also says how many voices are recorded), as a sheet over whatever you are doing. The Shots screen keeps its own button and each shot's Voice tab.

## 0.16.1 (2026-10-12)

First step of removing the music-video leftovers: the ways in.

- **FilmCrafter opens films.** A project that is not a film (a PULSEFRAME music video, a show) now says plainly that it belongs in PULSEFRAME, instead of opening in the Studio or a half-finished setup. A film's own render project saved on its own, and `.pulse` one-file copies of a film, still open (a `.pulse` is now unpacked and then checked like any project).
- **Recent lists only films.** The song-wave cards and "Setup · Music" badges are gone.
- **Removed:** Autopilot (song to finished video), song analysis, the dance check, shows and their voices command, an unused dialogue screen; about 800 lines. The engine modules they used are still there and still tested; they are the next batch.
- A test now fails if any of these ways in comes back. A git tag, `before-music-removal`, marks the code as it was.

## 0.16.0 (2026-10-12)

- **Voiceover: two people in one shot.** Each person's recording has its own window in the shot's one audio clip, and the prompt now says who speaks when ("Lila from 0.0 to 2.0 s, then Chloe from 2.2 to 3.8 s") and that the others listen with their mouths closed.
- **Voiceover: drag and drop.** Drop recordings anywhere on the Voiceover screen (or a shot's Voice tab: a file with no shot in its name goes to that shot). Only audio files are taken. Each shot shows a bar of how much of its length the recordings fill.
- **Voiceover: lip-sync after the take.** *Lip-sync this take…* in the Studio now re-times the mouth to your recording (not the song) when the shot has one, with no vocal separation.
- **Props reach only the shots that show them.** A shot's props are found from its action (the cast list's prop names, whole names or plurals), listed in the shot, and written into its prompt ("Props: Letter."). A prop's picture is sent to the shots that name it; a prop no shot names is still sent everywhere, as before. The audit tool checks it.
- Checked and not changed: the engine starts in about 0.2 s per call, so a long-running engine process would not be noticeable and is not worth the risk; and 90 of the 93 engine modules are still reachable from the app, so the music-era code is not dead code to delete (see the QA notes).

## 0.15.0 (2026-10-11)

- **Voiceover: attach your own recorded voices to the people in each shot.** On Shots, **Voiceover** (all shots) and each shot's **Voice** tab. Name files for the person and shot (`CHLOE_S01-04.wav`), add them all at once, check the match table, attach. Nothing is guessed: ambiguous, unknown or out-of-shot files are asked about. A shot shorter than its recording is lengthened to hold it; originals are never changed; replaced or removed recordings are kept in `voice/_removed`.
- **Your recording speaks.** For a video model that takes reference audio (Seedance 2), the recording is sent as the audio to follow, your keyframe goes as a reference picture, and the prompt says who speaks along to it. It wins over the model speaking for itself. At export your recordings are laid on the film at their shots and are what is heard; the editor hand-off folder gets one file per person per shot (`audio/voice`, listed in `shots.csv`).
- **Checked for safety:** a film folder from elsewhere cannot make the app copy, upload or mix a file from outside the film; recordings over 20 minutes or 200 MB are refused; file names are reduced to safe names; the shell only passes four known actions.
- The audit tool (`scripts/audit_film.py --kind video`) also checks that a shot with a recording carries it and names who speaks.
- Tests: 34 engine tests for voiceover (matching, attaching, replacing, the render request, the export mix, the hand-off, safety) and 5 screen tests. Not tested: a real provider run with a recording (needs your permission and a spend cap).
- Not built yet (phases 3 and 4): separate lip-sync for two speakers in one shot, and a lip-sync pass after the take.

## 0.14.6 (2026-10-11)

- **The Shape list has all nine frame shapes.** The Studio's Shape and Aspect lists, New film and the Frame shape panel offered seven; 3:4 (tall portrait) and 9:21 (ultra-tall), which the engine and the Export formats accept, were missing. A test now compares the screens' list with the engine's.

## 0.14.5 (2026-10-11)

- **Fixed: a shot with no people could not make its picture on GPT Image 2.5 Flare.** The first shot of a scene (the place, nobody in it) has no reference picture, and GPT Image's "image-to-image" model refuses a request without one ("Needs an image for input_urls", nothing charged, found in use). The fix from 0.12.0 only covered Nano Banana. Now any "image-to-image" model falls back to its "text-to-image" twin when there is nothing to edit (GPT Image, Flux 2, Seedream and the rest), and if the twin does not exist the chosen model is kept and its own check explains. Press *Try again* on the failed job. Tested.
- The film audit tool also catches this: a picture with no reference on a model that insists on one is reported (`--model <id>` checks a model of your choice).

## 0.14.4 (2026-10-11)

A QA pass over the whole flow, from a real screenplay to every shot's prompt.

- **A film audit tool.** `python scripts/audit_film.py "<film folder>"` builds the prompt of every shot (free, nothing is sent) and checks that each person in a shot is in its prompt, has a real reference picture and is in the cast; that the setting and the look are there; that no title text, leftover template words or (for pictures) quoted speech slipped in; and that scenes and ids agree. The repaired Summit Sprout film passes: 58 shots, 0 problems.
- **More ways of typing a screenplay are understood.** Numbered scene headings (`12  INT. KITCHEN - DAY  12`, `2A`) are scenes (a place with a number in it, `EXT. HIGHWAY 61`, keeps its number); a forced `@Name` is a speaker; title pages with author and contact lines, `(V.O.)`, `(O.S.)` and `(CONT'D)` are handled and tested.
- **A pronoun shot belongs to someone.** "She wrinkles her nose", straight after a line of dialogue, now has that speaker in the shot; after an action that names one person, the pronoun means that person.
- **Layout checked at the smallest window the app allows.** All screens were opened at 1100 px wide (the minimum) and 1280 px and checked for anything pushed outside the window or the page scrolling sideways: none. `PF_OVERFLOW=1 PF_WIDTH=1100 PF_QA=1 node scripts/docshots-edge.mjs`.
- Tests: 1,832 engine tests (6 new).

## 0.14.3 (2026-10-11)

Found by checking a real screenplay (Summit Sprout) against the prompt of its first shots: the wrong people were reaching the shots. Four real bugs, all fixed:

- **A title became a character.** A title in capitals at the top of the script (`SUMMIT SPROUT: "FROM SHAME TO LIVING` / `WATER"`) was read as someone speaking, so scene 1 was the title page, shot 1 was "Summit Sprout speaks", and every scene number was off by one. A title page before the first scene heading is now never a speaker (a script with no scene headings at all still finds its speakers).
- **Action shots had no people.** Only people with a line of dialogue were put in a shot; "Chloe sits alone under an oak" had no one in it, so no character reference, no look. A shot now names the people its action names (a full name, or a last name only one person has; "Friend #1" and other crowds only when numbered), in the order they appear.
- **People with long picture names were never sent.** The pictures a film is given are copied into the render project, and their names were cut at 40 characters, through the extension (`...undefinedx`), so the app no longer recognised them as pictures and silently left them out. Lila, Ethan, Teacher Wen and others had no reference at all. Names now keep their extension (and stay distinct).
- **One person could use up every picture slot.** A picture model that takes two reference images got both from the first character. Every person (and place) now gets one picture before anyone gets a second.
- Smaller: a character's note was cut mid-word ("often "); it now ends at a sentence or word. References past the sixth were all called "the sixth".
- Tests: 9 new (`test_story_accuracy.py`), each failing on the old code. Films made before this version keep their old shots; re-import the screenplay to get a clean breakdown.

## 0.14.2 (2026-10-11)

- **Export has a format for every frame shape.** The Export format list offered only 16:9, 2.39:1, 9:16 and 1:1, so a 21:9, 4:3, 4:5, 3:4 or 9:21 film had nothing that matched (found in use). It now has all nine: YouTube 16:9, Ultra-wide 21:9 (2520x1080), Cinema 2.39:1, Classic 4:3, Square 1:1, Portrait 4:5, Tall portrait 3:4, TikTok / Reels 9:16 and Ultra-tall 9:21, plus Quick preview. The list starts on the film's own shape. A 21:9 film used to export as 2.39:1 scope; it now exports as true 21:9. The three screens that chose a format (Make film, Export, Autopilot) share one list. Tested: every shape has its own format, at its exact ratio, with even sizes, and the screen's list matches the engine's.

## 0.14.1 (2026-10-11)

- **Scenes fold in Select & review.** Each scene heading is a button (with its shot count and how many are selected) that folds or opens its tiles; *Open all scenes* and *Fold all* sit in the toolbar. A film of more than 60 shots opens with only its first scene (and any scene already holding a chosen shot) open, so a 300-shot film is one scene of tiles and a short list of headings instead of a very long scroll. Short films open as before. Tested; the accessibility scan is still clean.

## 0.14.0 (2026-10-11)

- **Select & review has bigger pictures and a larger preview.** Tiles are grouped by scene and sized Small, Medium or Large (remembered); each has an enlarge button (or press `Z`) that opens a preview with arrow keys to step, Esc to close, and the action for that step. "Without a picture (n)" selects the shots that still need one; each scene has Select scene / Clear scene. Review and video tiles are larger and can be enlarged too. Boxes are squarer.
- **Accessibility pass.** An automated WCAG 2.1 A/AA scan (axe-core) of all 41 screens found seven kinds of issue (names that did not match the visible text, a non-tab inside a tab list, unnamed selects, buttons nested in a radio or a summary); all fixed, 0 findings now. `PF_A11Y=1 node scripts/docshots-edge.mjs` re-runs it.
- **Large-film check.** 300 shots: engine operations 2.2 s or less; Select, Make and Shots draw in under 3 s. `?n=300` and `PF_PERF=1` in the screenshot harness.
- Tests: 457 screen tests (17 new for the enlarge preview, grouping and the accessibility structure).

## 0.13.0 (2026-10-11)

- **Choose the shape of the frame.** New film now asks for it: Scope 2.39:1, 21:9, 16:9, 4:3, 1:1, 4:5 or 9:16, each drawn to scale. Until now every film was silently 16:9. It can be changed later from a **Frame shape** panel in the story workspace, and from the Studio's Aspect setting (which now also changes the film, so the next sync no longer puts the old shape back). A shape outside the list is refused before anything is made. Tested across the engine, the shell and the screens.
- **The Home board is narrower and finer.** The card is about 880 wide (the height is as before). The four storyboard frames are now four different shapes (1:1, 21:9, 9:16, 16:9) with their ratios, drawn as corner ticks; the cameras glance at the nearest frame as they pass and light it up in gold; thinner lines, smaller cameras, a quieter grid.

## 0.12.0 (2026-10-10)

- **A real provider test, and what it fixed.** The same shot was made on Kie.ai in photoreal, 3D, 2D hand-drawn and two stop-motion versions (one with Ryan Coogler's approach applied), plus a 4-second video: 7 pictures and 1 video, about $0.96. The looks came out clearly distinct, the over-the-shoulder blocking held in every picture, and the video stayed on-model (same people, same set, same positions). It also found two real problems, both fixed:
  - **A film with no pictures yet could not make its first picture.** The automatic picture models are editing models that need a reference ("Needs an image for image_urls"). With no reference at all, the same family's text-to-picture model (nano-banana) now draws it from the words; nothing is sent twice and nothing was charged for the refusals.
  - **Subtitles were drawn into the pictures.** The prompt quoted the spoken lines ("They speak: Sarah: He said he would call."), and models draw quoted speech as a caption. The prompt now says who is speaking, never the words; the lines still reach video through the dialogue lane.
- **A new Home animation: the director's board.** A blueprint grid, an orbit with two cameras riding it and sweeping their cones across the room, four storyboard frames that flash as a camera takes them in, a timeline with a moving playhead, a STORY - SHOTS - FILM step line and four viewfinder corners. Drag a screenplay over it and it quickens and glows. Still with reduced motion. (It replaces the car chase.)
- **The Connections sheet speaks film.** OpenAI is "the writing helper and picture checks", OpenRouter likewise, ElevenLabs is "voices for spoken scenes"; the leftover "Director Engine", "planning, directing" and "songs from Eleven Music" wording is gone.
- Tests: the text-only model choice, the swap in a real render job, the prompt never quoting speech, the board's arithmetic.

## 0.11.1 (2026-10-10)

- **Fixed: the EDL hand-off named every clip after the original file, not the copy in the folder.** DaVinci Resolve could not match them and placed the same clip six times. The EDL now names each clip after its copy in the hand-off folder (found by importing a real hand-off into DaVinci Resolve Studio 21.1). Tested.
- **The hand-off is now verified in a professional editor.** Resolve Studio 21.1 imports the Final Cut Pro XML, the EDL and the OpenTimelineIO file with the right six clips and the right length. `scripts/resolve_check.py` does this check; it needs Resolve running with External scripting set to Local in Preferences > System > General.
- The test that reads the hand-off with the real OpenTimelineIO library works with the current library (its EDL reader is now a separate package).

## 0.11.0 (2026-10-10)

- **A new Home animation: a car chase.** The film strip is gone. Behind the drop card a gold car is chased around a night road by two pursuers while camera rigs follow it: two tripod cameras that pan with it and a drone that flies alongside, each with a viewfinder cone, a line held to the car and a REC light. Drag a screenplay over the card and it speeds up and locks on. With reduced motion it draws one still frame. The road runs around the edge of the card so the words stay clear.
- **Shots is centred** like the other screens (the whole workspace in a centred frame, the editor centred in its half).
- **Documentation with pictures.** The guide now has 20 screenshots, including Export, Check hands & faces, the Continuity check, the writing-help sheets, the Acting tab's principles, and the Studio inspector with and without Advanced. Every screenshot comes from this build.
- **Sturdier.** The shot references panel and the acting beats panel no longer fail on a reply with a part missing (found while taking the screenshots; the sample data they were drawn from was also corrected).
- `PF_QA=1 node scripts/docshots-edge.mjs` now covers 40 screens, all clean.

## 0.10.0 (2026-10-10)

- **Blocking diagrams.** A new **Blocking** tab on each shot: a top-down floor plan with people (and the way they face), the camera and its cone of view, props, the line between the first two people, and ghost markers for the other shots' cameras. Drag anything; **Suggest a layout** places people and camera from who is in the shot, its framing and the shot before; **Same floor as the shot before** carries the people over.
- **The 180-degree line.** If a shot's camera is on the other side of the line from the shot before, the line turns red with a note, and the Continuity check lists it (advice only).
- **The plan reaches the prompts.** It is turned into words as the camera sees it ("John screen-right, facing screen-left. Camera over Sarah's shoulder.") and added to the shot's continuity notes in the render project, so pictures and video are made with people where you put them. A locked storyboard fixes the plan.
- Tests: the plan's cleaning, suggestions for each framing, the words, the line, saving and clearing, locking, the render project, the check, the screen's arithmetic and its markup.

## 0.9.0 (2026-10-10)

- **The in-app guide (F1) is now the FilmCrafter guide.** It was still PULSEFRAME's 1,000-line music-video guide, and it could not show the film screenshots. The new guide covers before you start, the steps, the look and the animation principles, the Studio, the Supervisor, every keyboard shortcut and what to do when something goes wrong. The old guide is kept in `docs/legacy`.
- **Music-first screens removed.** The setup wizard, the listening screen, the production planner, shows and Producer-package import are gone, with the shell commands only they used (12 of 106) and the Producer planner engine module. A music project that was never finished now says it belongs in PULSEFRAME; a finished one still opens in the Studio.
- **Each shot shows the animation principles it will carry** (or, for a photorealistic film, its screen craft), on the Acting tab, from what happens in the shot and the film's look.
- **A new film starts with natural acting and automatic lip-sync**, so small real motion is in the prompt from the first render (these were only set for old music projects).
- **Hand-off check.** `scripts/make_handoff_sample.py` makes a small hand-off folder with real clips to try in Resolve, Premiere or Final Cut; `scripts/resolve_check.py` imports one into a running DaVinci Resolve Studio and compares it with the manifest.
- `STATUS.md` rewritten to say what is verified and what is not.
- Quieter: only the most restrained acting profile leaves out exaggeration (Natural no longer does).

## 0.8.0 (2026-10-10)

- **Looks: about 100 of them, in six kinds of film.** Photorealistic, 3D animation, 2D animation, Hybrid 2D/3D, Hands-on crafts, and Art movements & experimental, each with looks from the style library (Hyperrealism, Film noir, Painterly 3D, Clay-look 3D, Watercolour storybook, Shonen action anime, Felt and wool stop-motion, Ukiyo-e, Art Deco and many more). Pick the kind, then the look; every look explains itself.
- **Genre feel, layered on any look.** Epic fantasy, dark fantasy, solarpunk, gothic horror, magical realism, biblical epic and more are added on top of the look, never in place of it.
- **A chosen look is injected strongly.** It leads every picture and every video prompt by name, is kept in the full wording, closes with a style lock that is the last thing dropped from a long prompt, and carries its own "never look like" list. Photorealistic looks are exempt from the rewording that stops drawn looks drifting to photographs.
- **The twelve principles of animation.** In Rules & style; for each shot the few that fit what happens (anticipation before a jump, follow-through on a coat) are added to the prompt, never all twelve. Different sets for drawn, 3D, crafts and photorealistic (screen craft). A quiet acting profile leaves out exaggeration.
- **A filmmaker's approach works in any look.** Applying a direction (for example Ryan Coogler) to a stop-motion film keeps stop motion and adds the filmmaker's camera, light, movement and pace to every shot's prompt as traits, never a name.
- **Hands, bodies and faces are checked in the film's Pictures step.** *Check hands & faces* (price first), a flag on the card, and a question before locking a flagged picture or making a video from one.
- **Home drop card:** taller and sleeker, with four rolling film strips with sprocket holes, a vignette, crop marks, a slow scan line and a breathing call to action; still with reduced motion.
- **Film language in the Studio:** Acting arcs say film and scenes, the playback error says soundtrack, lip-sync says speaking shots. The Studio top bar no longer runs under the inspector.
- **Sturdier:** a progress reply with a part missing no longer blanks the film screen. New `PF_QA=1 node scripts/docshots-edge.mjs` opens every harness screen in headless Edge and reports any console error or exception.
- The Shots screen uses the same premium panel language as Cast & World.

## 0.7.0 (2026-10-10)

- **Direction library: great filmmakers.** The music-video traditions are replaced by 48 filmmakers from North America, Latin America, Europe, Asia, Africa, the Middle East and Oceania (Brad Bird, Hayao Miyazaki, Ryan Coogler, Agnes Varda, Bong Joon-ho, Ousmane Sembene, Asghar Farhadi, Taika Waititi and more). Each is a visual brief (camera, light, palette, editing, movement, design, a suggested look and acting profile) with what they are known for and a respect note: an approach to learn from, never a copy.
- **Matching follows your story**, not a song's tempo: mood, genre and energy are found in your script ("Fits your story", "Best for your story").
- **Production Supervisor, shot by shot.** Findings are grouped by shot with a large picture, a strip of the shots that need you (coloured by severity), clickable Major / Minor / Notes / Decided tiles, batch fixes with a stack of thumbnails, and Director changes below. Click a picture to review the shot.
- **Simpler shot inspector.** Compose (prompt, references, start and end frames) and Media (your own files) now sit behind an **Advanced** button; the tabs you use every day (Shot, Keyframe, Video) are what you see. It remembers your choice.
- **A calmer, more premium look.** Cast & World gets an underline tab bar, portrait tiles with a gold marker, one raised editor panel and quieter fields. The Make wall has squarer cards, bigger screens, a yellow **Make** button, a sticky bar with "n of N done", and a taller film strip. **Export** is three numbered panels with a readiness line (no strip).

## 0.6.0 (2026-10-10)

- **One Studio instead of three steps.** The steps are now **Story, Cast & World, Shots, Studio, Export**. Making the film (pictures, video, review) is one place seen two ways, **Cards | Timeline**; the separate Storyboard, Make film and Review steps are gone.
- **Panels are optional.** The cards have **Pictures** (first), **Video**, and **Panels (optional)**. A picture no longer needs a storyboard panel first; a video still needs its picture.
- **Export is its own step** (soundtrack, export, hand-off to an editor).
- The studio's top bar has **Cards | Timeline** and **‹ Film**; the separate amber Storyboard button is gone.

## 0.5.1 (2026-10-10)

- **Fixed: the Storyboard button in the studio went Home.** The path pattern that finds a film from its render folder only understood forward slashes, and Windows paths use backslashes. It is now one tested helper for both (`filmPaths.ts`), also used when a `.filmcrafter` document is opened.
- **Optional writing help, more of it.** **Write it for me** on the story ladder drafts the next step (idea to synopsis to treatment to outline to screenplay); it opens in the new-version sheet for you to read and edit before it is saved as a new version. **Help me write this shot** (Acting and Camera tabs) suggests feeling, acting beats, small motion, camera and light with reasons; you choose which parts to use. Both show what they send and the price first.
- **Studio in film language:** the rail says Looks, the inspector says Dialogue, and "Direct my video" is gone from the command list on a film.
- Tests: the next step of a story, the shot suggestion (only real camera words kept), film paths.

## 0.5.0 (2026-10-10)

- **One world, one layout.** Cast & World, Rules & style and Make film share one centred frame; Rules & style is two columns that use the width; textareas are a sensible height.
- **You always know where you are and what is next.** Each step along the top shows how far it is (locked, 11 · 7, 12/48 …) and turns green when done; **Back / Next** and a one-line hint run along the bottom of every step.
- **Optional writing help in Cast & World.** **Help me write** on a character, place or prop, and **Help me write this** for the world and visual style. It shows what it will send and the price (free on a local model), asks for a yes, then shows a suggestion next to what you have: tick what you want, edit the words, and what you already wrote is marked yours and kept unless you choose the suggestion. It never changes anything by itself.
- **Studio:** the **Storyboard** button is amber with an icon and takes you straight to the storyboard wall (it opened Cast & World before).
- Tests: the writing helper (9), progress for the badges (3), and Back/Next/badge logic.

## 0.4.2 (2026-10-10)

- **Fixed: a PDF screenplay was read one word to a line.** The real cause was the PDF reader, not the screen. PDFs are now read by printed line (the layout reader), the dash that came out as a replacement mark is repaired, and a title page is no longer taken for a scene or a speaking character. A film that was read badly shows a notice with **Read the file again**, which makes a new version and leaves the old one untouched.
- **Fixed: no way back to the storyboard from the timeline view.** The studio's top bar now has **Cards | Timeline** and a **Storyboard** button at the top left, on every window size, and Storyboard takes you straight to the storyboard wall.
- Tests: title pages, one-word-per-line detection, PDF tidying, reading the original again.

## 0.4.1 (2026-10-10)

- **Fixed: PULSEFRAME's splash screen sometimes showed on launch.** FilmCrafter had inherited its two opening designs (one of them the music app's "steps" picture, on every other launch). There is now one opening: FilmCrafter's own artwork, with a film strip rolling past and a slow sweep of light. A test keeps the music app's pictures out.
- **Fixed: an imported screenplay showed one word per line.** The script column shrank to the width of a word (an auto margin on a flex child). It is centred by padding now, and a test guards it.
- **New: a living film strip on the Home screen.** Two rows of frames roll past behind the drop card; drag a screenplay over it and they speed up and glow. Still with reduced motion.

## 0.4.0 (2026-10-10)

- **Cards | Timeline** on the same film: the story-first cards, or the full studio timeline, one click apart.
- **Film strip** in Make film: shots as blocks along time; drag an edge to change a shot's length, drag a block to reorder.
- The studio on a film no longer shows "Who sings" or the dance direction; lip-sync reads "speaking shots follow the voice".
- Hand-off checked with the real OpenTimelineIO library (OTIO and CMX 3600 EDL parse, same cut).

## 0.3.0 (2026-10-10)

- **Studio tools.** The full PULSEFRAME studio opens on a film from the film workspace: the timeline (scenes as sections, cuts as the grid, dialogue as a lane of words, the soundtrack as the waveform, shots as cards, layers on their own lanes), Supervisor, Review, Acting, Continuity, Lighting, Colour match, Clean up, Layers, Library and Export. Home returns to the film.
- Song-first parts are hidden on a film (Autopilot, Direct My Video, the song guide, tempo); labels say Timeline, Soundtrack and Scenes.
- `scripts/live_test.py`: one real picture through a real provider, price first, nothing without `--yes`.

## 0.2.0 (2026-10-10)

The first version that takes a film from a screenplay to an exported file.

- **Story:** a screenplay (or an idea, synopsis, treatment or outline) is kept exactly as given; scenes, speaking characters and places are read from it; versions; Story Lock; suggestions that never edit the script.
- **Production Bible, Cast and World:** characters, places and props with related states, wardrobe, your own pictures, place layouts, rules and a visual style; filled from the story, then yours; every change is kept in a history.
- **Shots:** the story broken down into a draft of shots, each a Shot Contract (purpose, people and states, place, action, dialogue, acting beats, camera, light, continuity); suggestions with reasons; split, join, duplicate, move, take out.
- **Making the film:** storyboard panels, hero keyframes and video through the proven render engine, with choose and lock at each stage, your own pictures and video, a soundtrack, and export. Every generation shows its price and waits for a yes.
- **Continuity Director:** advisory findings ("may have changed") with reasons; your decisions are kept.
- **Hand-off:** EDL, OpenTimelineIO, Final Cut Pro XML, shot manifest, subtitles, copied takes and soundtrack.
- **Simple and Pro** modes on the same film; **Director Command** (Ctrl+K) for plain phrases about a shot.
- New app icon from the FilmCrafter mark.
- Tests: 90 new engine tests including a whole film from screenplay to export with no provider and no spend.

## 0.1.0 (unreleased)

- **Story-first Home and creation flow.** Home is about stories: drop a screenplay, press New film, or start from an idea. New film asks how your story begins (screenplay, idea or logline, synopsis, treatment, scene outline), takes pasted text or a file (Fountain, text, Markdown, PDF, Word), shows what was found, and keeps the story exactly as given (the chosen file is copied untouched into the film). A film opens in the story workspace: scenes, the script as written, versions, Story Lock, suggestions that never edit the script, characters and places. New engine module `story.py` (film.json, script versions, analysis, lock history), a `film` shell command, a film kind in Recent.
- Removed: the music-first Home (Create from song, Make a song, New show, Producer package), the animated drop wave.
- Tests: `test_story.py` (16 engine tests), `story.test.tsx`.

- Seeded from PULSEFRAME 1.36.0 (see docs/architecture/BASELINE.md). Identifiers renamed (product, bundle id, engine package, key service). Music-specific modules are still present and are removed in Phase 0 steps listed in docs/architecture/PHASE0_PLAN.md.
