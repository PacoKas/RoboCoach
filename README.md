# RoboCoach

An AI coach for World Robot Olympiad (WRO) RoboMission teams. It uses the [PistaLibre](https://github.com/PacoKas/PistaLibre) simulator to test robot programs and explain where points were lost.

**Status: in development.** The simulator connection and the judge work. The teacher mode solves single missions; the students' mode and the screen are not built yet.

## Try the judge

Requires Node.js 20 or newer and Git.

```
npm install
npm run setup
npm run judge -- vendor/pistalibre/ejemplos/en/3_deliver_a_note.py
```

Add `--tries 5` to check whether a program is reliable, or `--mat junior` or `--mat senior` to change the mat. `npm test` runs the tests.

## AI service

The coach uses NVIDIA Build by default. Set `ROBOCOACH_LLM_KEY` to your key. Any OpenAI-compatible service works with `ROBOCOACH_LLM_URL` and `ROBOCOACH_LLM_MODEL`. Never commit a key.

## How a run is kept fair

1. The program is read before it runs. Anything a real hub does not have, such as access to the simulator's internals, is rejected.
2. The program runs in a hidden browser that can only reach this computer.
3. The score is checked against the final position of every piece. If it does not match, the run is invalid.
4. Endless loops are stopped after 8 seconds without progress.

RoboCoach downloads a fixed version of PistaLibre and does not change it.

Independent project, not affiliated with or endorsed by WRO, LEGO or Pybricks.
