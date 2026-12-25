# Connect any agent

Claude Code and Codex are picked up on their own. For anything else, write a small JSON file into
`~/.wallfolk/agents/` (on Windows, `C:\Users\<you>\.wallfolk\agents\`) and it gets a desk.

One file is one agent. The file name is its identity, so keep it the same between updates.

```json
{
  "project": "my-project",
  "name": "Release bot",
  "status": "working",
  "task": "Building the installer",
  "kind": "running",
  "pid": 12345
}
```

| Field | Needed | Meaning |
| --- | --- | --- |
| `project` | yes | A project name, or the full path of its folder. With a path, the agent sits with other agents working in that repository. |
| `name` | no | The job as a whole. Defaults to the file name. |
| `status` | no | `working` (default), `waiting` (raises a hand: it needs you) or `done` (goes home). |
| `task` | no | What it is doing right now, shown in the speech bubble. |
| `kind` | no | The bubble's icon: `typing`, `reading`, `running`, `browsing`, `talking` or `thinking`. |
| `pid` | no | The agent's process. While it runs, the agent stays; when it ends, the agent leaves. |

Without a `pid`, touch the file at least every 10 minutes, or the agent is assumed gone.
Deleting the file sends the agent home too.

## Teach Wallfolk a new tool

If a tool already keeps its sessions on disk, a detector is better than asking everyone to write files.
Look at [`src/detect/codex.js`](../src/detect/codex.js), the shortest complete example: it is a function that
gets `{ home, now }` and returns a list of agents. Register it in [`src/detect/index.js`](../src/detect/index.js) and add a
test with a made-up session to [`test/detect.test.js`](../test/detect.test.js).

Two rules for detectors: only ever read, and never put raw command lines on screen, since they can contain secrets.
