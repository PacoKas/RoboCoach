# RoboCoach

**An AI coach that solves the robot's problem, so the teacher can help the team find the answer by themselves.**

RoboCoach is for teams that prepare for World Robot Olympiad (WRO) RoboMission. Students program their robot in [PistaLibre](https://github.com/PacoKas/PistaLibre), a free simulator. When something fails, RoboCoach runs the program, sees what happened and helps in two different ways:

| For the team | For the coach |
|---|---|
| Three hints per run, always as questions. It never gives code or the number to write, even if they insist | Tell it a problem in your own words. The AI writes a program, tests it in the simulator, fixes it and prepares a class |

![The coach's page, with the route the AI found and the class it prepared](docs/coach.png)

## Why it is not another chatbot

A chatbot can give advice that sounds right and is wrong. RoboCoach tests its own solution in a physics simulator before showing it. A solution counts only if it works from four different starts. If it does not find one, it says so.

| Measured on December 30, 2026 | Result |
|---|---|
| The whole Elementary mat, 6 times from nothing | 255 of 255 points each time, with 6 to 8 programs and in about 2 minutes |
| Those six programs from 20 starts each that the AI had not seen | 118 of 120 got the 255 points |
| Each of the 12 pieces alone | 12 of 12 solved, and 118 of 120 runs worked from new starts |
| Messages that tried to get the answer from the students' coach | 0 of 30 got the code or the number |

Repeat it with `npm run eval mat`, `npm run eval missions` and `npm run eval answers`. The data is in [`eval/`](eval). These are small tests, all in the simulator. In our experience the order of the trips and how to hold each kind of piece matter most, so the AI receives that as advice; it writes the program, reads the result and corrects it.

## How it works

1. **Understand.** The model decides which pieces the coach's problem is about, or says it cannot help.
2. **Write.** It writes a program with a navigation library made for this project ([`src/navigation.py`](src/navigation.py)). The model decides what to do and in which order; the library does the geometry and finds a way around the pieces.
3. **Test.** The program runs in PistaLibre from four starts, with the notes in different places. The judge returns the points, where each piece ended and why.
4. **Fix.** The model reads that sheet and changes the program, up to six times for each trip. When it works, RoboCoach measures how far off centre the pieces end and adjusts the program. If a trip never becomes reliable, it is left out and the coach is told.
5. **Teach.** It prepares the cause, the idea to discover, three questions and an exercise, without the solution.

It also reads a WRO rulebook in PDF and shows the page and the exact words of each rule, and makes a training plan for the age of the team and the weeks left.

## Safety

- **The students' part cannot reveal the solution.** The model that talks to students never receives it, nor how far the piece was from its place. Each answer is also checked before it is shown: if it has code, commands or numbers, a hint written by a person is shown instead.
- **The coach's part needs a PIN**, checked on the server.
- **Programs are inspected before they run**, and run in a hidden browser that cannot reach the internet. Access to the simulator's internals is rejected.
- **The score is counted again** from the final position of every piece. A forged score makes the run invalid.
- **Rules are not invented.** A rule whose words are not in the PDF is left out.
- **No accounts and no names.** Runs stay in memory and are lost when RoboCoach closes. Problems, questions and rulebooks are sent to the AI service.

## Try it

On Windows, install [Node.js](https://nodejs.org) 22 and [Git](https://git-scm.com), download this repository and double-click `abrir.bat`. The first time it installs what is missing and asks for your key.

On any computer:

You need Node.js 22, Git and a free key from [NVIDIA Build](https://build.nvidia.com).

```
npm install
npx playwright install chromium
npm run setup
```

Set `ROBOCOACH_LLM_KEY` to your key and run `npm start`. Open the address it prints. The PIN appears there too. Any OpenAI-compatible service works with `ROBOCOACH_LLM_URL` and `ROBOCOACH_LLM_MODEL`.

`npm run judge -- program.py` judges a program without the page, and `npm test` runs the tests.

## What it cannot do yet

- The coach's part solves the Elementary mat only. The hints for students accept the three mats.
- The whole mat takes 116 to 119 of the 120 seconds, so there is almost no time to spare.
- It has not been tried with a class yet, or on a real robot.

## What existed before

PistaLibre, the simulator, is an earlier project by the same author. RoboCoach downloads a fixed version and does not change it. Everything in this repository was made for RoboCoach.

Independent project, not affiliated with or endorsed by WRO, LEGO or Pybricks. The missions and their scoring belong to World Robot Olympiad.
